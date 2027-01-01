"""Transactional booking service with server-side pricing and overlap prevention."""

from __future__ import annotations

import threading
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppError
from app.core.security import generate_booking_reference
from app.models.entities import (
    ACTIVE_BOOKING_STATUSES,
    Booking,
    BookingStatus,
    Hotel,
    PaymentStatus,
    Room,
    User,
    UserRole,
)
from app.schemas.schemas import (
    AdminStatsResponse,
    AvailabilityResponse,
    BookingCreateRequest,
    BookingResponse,
    BookingStatusUpdateRequest,
)
from app.services.audit_service import record_audit_event

IST = ZoneInfo("Asia/Kolkata")
MAX_STAY_NIGHTS = 30
# Indian GST for heritage luxury hospitality stays (illustrative 12% slab)
TAX_RATE = Decimal("0.12")
_SQLITE_BOOKING_LOCK = threading.Lock()

ALLOWED_STATUS_TRANSITIONS: dict[str, set[str]] = {
    BookingStatus.PENDING.value: {BookingStatus.CONFIRMED.value, BookingStatus.CANCELLED.value},
    BookingStatus.CONFIRMED.value: {BookingStatus.CHECKED_IN.value, BookingStatus.CANCELLED.value},
    BookingStatus.CHECKED_IN.value: {BookingStatus.COMPLETED.value},
    BookingStatus.COMPLETED.value: set(),
    BookingStatus.CANCELLED.value: set(),
}


def today_ist() -> date:
    return datetime.now(IST).date()


def calculate_price_breakdown(price_per_night: Decimal, nights: int) -> tuple[Decimal, Decimal, Decimal]:
    """Compute subtotal, GST/fees, and total using exact Decimal arithmetic."""
    nightly = Decimal(str(price_per_night)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    subtotal = (nightly * Decimal(nights)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    taxes = (subtotal * TAX_RATE).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    total = (subtotal + taxes).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return subtotal, taxes, total


def _serialize_booking(booking: Booking, *, include_guest: bool = False) -> BookingResponse:
    nights = (booking.check_out - booking.check_in).days
    return BookingResponse(
        id=booking.id,
        booking_reference=booking.booking_reference,
        user_id=booking.user_id,
        room_id=booking.room_id,
        check_in=booking.check_in,
        check_out=booking.check_out,
        nights=nights,
        number_of_guests=booking.number_of_guests,
        nightly_rate=Decimal(str(booking.nightly_rate)).quantize(Decimal("0.01")),
        total_amount=Decimal(str(booking.total_amount)).quantize(Decimal("0.01")),
        booking_status=booking.booking_status,  # type: ignore[arg-type]
        payment_status=booking.payment_status,  # type: ignore[arg-type]
        special_requests=booking.special_requests,
        created_at=booking.created_at,
        updated_at=booking.updated_at,
        room_name=booking.room.room_name,
        room_number=booking.room.room_number,
        room_type=booking.room.room_type,  # type: ignore[arg-type]
        room_image_url=booking.room.image_url,
        hotel_id=booking.room.hotel.id,
        hotel_name=booking.room.hotel.name,
        hotel_city=booking.room.hotel.city,
        guest_name=booking.user.full_name if include_guest and booking.user else None,
        guest_email=booking.user.email if include_guest and booking.user else None,
    )


def _validate_stay_dates(check_in: date, check_out: date) -> int:
    if check_out <= check_in:
        raise AppError(
            "booking.invalid_dates",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="invalid_dates",
        )
    if check_in < today_ist():
        raise AppError(
            "booking.past_checkin",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="past_checkin",
        )
    nights = (check_out - check_in).days
    if nights > MAX_STAY_NIGHTS:
        raise AppError(
            "booking.max_stay",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="max_stay_exceeded",
        )
    return nights


def _has_overlap(db: Session, room_id: int, check_in: date, check_out: date, exclude_id: int | None = None) -> bool:
    stmt = select(Booking.id).where(
        Booking.room_id == room_id,
        Booking.booking_status.in_(ACTIVE_BOOKING_STATUSES),
        Booking.check_in < check_out,
        Booking.check_out > check_in,
    )
    if exclude_id is not None:
        stmt = stmt.where(Booking.id != exclude_id)
    return db.scalar(stmt.limit(1)) is not None


def check_availability(
    db: Session,
    *,
    room_id: int,
    check_in: date,
    check_out: date,
    guests: int = 1,
) -> AvailabilityResponse:
    nights = _validate_stay_dates(check_in, check_out)
    room = db.scalars(
        select(Room).options(joinedload(Room.hotel)).where(Room.id == room_id)
    ).unique().first()
    if room is None:
        raise AppError("room.not_found", status_code=status.HTTP_404_NOT_FOUND, error_code="room_not_found")

    subtotal, taxes, total = calculate_price_breakdown(room.price_per_night, nights)
    nightly = Decimal(str(room.price_per_night)).quantize(Decimal("0.01"))

    if not room.is_active or not room.hotel.is_active:
        return AvailabilityResponse(
            room_id=room.id,
            check_in=check_in,
            check_out=check_out,
            guests=guests,
            nights=nights,
            available=False,
            nightly_rate=nightly,
            subtotal=subtotal,
            taxes_and_fees=taxes,
            total_amount=total,
            reason_key="room.inactive",
        )
    if guests > room.capacity:
        return AvailabilityResponse(
            room_id=room.id,
            check_in=check_in,
            check_out=check_out,
            guests=guests,
            nights=nights,
            available=False,
            nightly_rate=nightly,
            subtotal=subtotal,
            taxes_and_fees=taxes,
            total_amount=total,
            reason_key="booking.capacity_exceeded",
        )
    available = not _has_overlap(db, room.id, check_in, check_out)
    return AvailabilityResponse(
        room_id=room.id,
        check_in=check_in,
        check_out=check_out,
        guests=guests,
        nights=nights,
        available=available,
        nightly_rate=nightly,
        subtotal=subtotal,
        taxes_and_fees=taxes,
        total_amount=total,
        reason_key=None if available else "booking.unavailable",
    )


def create_booking(db: Session, user: User, payload: BookingCreateRequest) -> BookingResponse:
    """Create a booking atomically, preventing double bookings and price tampering."""
    nights = _validate_stay_dates(payload.check_in, payload.check_out)
    dialect_name = db.bind.dialect.name if db.bind is not None else ""

    if dialect_name == "sqlite":
        # SQLite lacks row-level SELECT ... FOR UPDATE; serialize booking creation in-process.
        with _SQLITE_BOOKING_LOCK:
            return _execute_create_booking(db, user, payload, nights, dialect_name)
    return _execute_create_booking(db, user, payload, nights, dialect_name)


def _execute_create_booking(
    db: Session,
    user: User,
    payload: BookingCreateRequest,
    nights: int,
    dialect_name: str,
) -> BookingResponse:
    try:
        room_stmt = select(Room).options(joinedload(Room.hotel)).where(Room.id == payload.room_id)
        if dialect_name == "postgresql":
            room_stmt = room_stmt.with_for_update()

        room = db.scalars(room_stmt).unique().first()
        if room is None:
            raise AppError("room.not_found", status_code=status.HTTP_404_NOT_FOUND, error_code="room_not_found")
        if not room.is_active or not room.hotel.is_active:
            raise AppError("room.inactive", status_code=status.HTTP_409_CONFLICT, error_code="room_inactive")
        if payload.number_of_guests > room.capacity:
            raise AppError(
                "booking.capacity_exceeded",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="capacity_exceeded",
                params={"capacity": room.capacity},
            )
        if _has_overlap(db, room.id, payload.check_in, payload.check_out):
            raise AppError(
                "booking.unavailable",
                status_code=status.HTTP_409_CONFLICT,
                error_code="room_unavailable",
            )

        _subtotal, _taxes, total = calculate_price_breakdown(room.price_per_night, nights)
        nightly = Decimal(str(room.price_per_night)).quantize(Decimal("0.01"))
        payment_status = (
            PaymentStatus.DEMO_PAID.value
            if payload.payment_method == "DEMO_PAID"
            else PaymentStatus.PAY_AT_HOTEL.value
        )

        # Ensure unique booking reference
        reference = generate_booking_reference()
        while db.scalar(select(Booking.id).where(Booking.booking_reference == reference)) is not None:
            reference = generate_booking_reference()

        booking = Booking(
            booking_reference=reference,
            user_id=user.id,
            room_id=room.id,
            check_in=payload.check_in,
            check_out=payload.check_out,
            number_of_guests=payload.number_of_guests,
            nightly_rate=nightly,
            total_amount=total,
            booking_status=BookingStatus.CONFIRMED.value,
            payment_status=payment_status,
            special_requests=payload.special_requests.strip() if payload.special_requests else None,
        )
        db.add(booking)
        db.flush()
        record_audit_event(
            db,
            action="booking.create",
            resource_type="booking",
            resource_id=booking.booking_reference,
            actor_id=user.id,
            outcome="SUCCESS",
            details={
                "room_id": room.id,
                "nights": nights,
                "total_amount": str(total),
                "payment_status": payment_status,
            },
            commit=False,
        )
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        # Translates PostgreSQL EXCLUDE constraint violations (23P01) into clean 409
        raise AppError(
            "booking.unavailable",
            status_code=status.HTTP_409_CONFLICT,
            error_code="room_unavailable",
        ) from exc
    except Exception:
        db.rollback()
        raise

    loaded = _load_booking(db, booking.id)
    return _serialize_booking(loaded, include_guest=True)


def _load_booking(db: Session, booking_id: int) -> Booking:
    stmt = (
        select(Booking)
        .options(joinedload(Booking.room).joinedload(Room.hotel), joinedload(Booking.user))
        .where(Booking.id == booking_id)
    )
    booking = db.scalars(stmt).unique().first()
    if booking is None:
        raise AppError("booking.not_found", status_code=status.HTTP_404_NOT_FOUND, error_code="booking_not_found")
    return booking


def list_user_bookings(db: Session, user_id: int) -> list[BookingResponse]:
    stmt = (
        select(Booking)
        .options(joinedload(Booking.room).joinedload(Room.hotel), joinedload(Booking.user))
        .where(Booking.user_id == user_id)
        .order_by(Booking.created_at.desc(), Booking.id.desc())
    )
    return [_serialize_booking(b) for b in db.scalars(stmt).unique().all()]


def get_booking_for_actor(db: Session, booking_id: int, actor: User) -> BookingResponse:
    booking = _load_booking(db, booking_id)
    if actor.role != UserRole.ADMIN.value and booking.user_id != actor.id:
        record_audit_event(
            db,
            action="authz.booking_read_denied",
            resource_type="booking",
            resource_id=booking_id,
            actor_id=actor.id,
            outcome="DENIED",
        )
        raise AppError("error.forbidden", status_code=status.HTTP_403_FORBIDDEN, error_code="forbidden")
    return _serialize_booking(booking, include_guest=(actor.role == UserRole.ADMIN.value))


def cancel_booking(db: Session, booking_id: int, actor: User) -> BookingResponse:
    booking = _load_booking(db, booking_id)
    if actor.role != UserRole.ADMIN.value and booking.user_id != actor.id:
        record_audit_event(
            db,
            action="authz.booking_cancel_denied",
            resource_type="booking",
            resource_id=booking_id,
            actor_id=actor.id,
            outcome="DENIED",
        )
        raise AppError("error.forbidden", status_code=status.HTTP_403_FORBIDDEN, error_code="forbidden")

    if booking.booking_status not in (BookingStatus.PENDING.value, BookingStatus.CONFIRMED.value):
        raise AppError(
            "booking.cannot_cancel",
            status_code=status.HTTP_409_CONFLICT,
            error_code="booking_cannot_cancel",
        )

    booking.booking_status = BookingStatus.CANCELLED.value
    booking.payment_status = (
        PaymentStatus.REFUND_PENDING.value
        if booking.payment_status == PaymentStatus.DEMO_PAID.value
        else PaymentStatus.VOID.value
    )
    db.commit()
    record_audit_event(
        db,
        action="booking.cancel",
        resource_type="booking",
        resource_id=booking.booking_reference,
        actor_id=actor.id,
        outcome="SUCCESS",
    )
    return _serialize_booking(_load_booking(db, booking.id), include_guest=(actor.role == UserRole.ADMIN.value))


def list_all_bookings(
    db: Session,
    *,
    booking_status: str | None = None,
    limit: int = 100,
) -> list[BookingResponse]:
    stmt = (
        select(Booking)
        .options(joinedload(Booking.room).joinedload(Room.hotel), joinedload(Booking.user))
        .order_by(Booking.created_at.desc(), Booking.id.desc())
        .limit(min(max(limit, 1), 250))
    )
    if booking_status:
        stmt = stmt.where(Booking.booking_status == booking_status)
    return [_serialize_booking(b, include_guest=True) for b in db.scalars(stmt).unique().all()]


def update_booking_status(
    db: Session,
    booking_id: int,
    payload: BookingStatusUpdateRequest,
    *,
    actor_id: int,
) -> BookingResponse:
    booking = _load_booking(db, booking_id)
    new_status = payload.booking_status.value
    if new_status != booking.booking_status:
        allowed = ALLOWED_STATUS_TRANSITIONS.get(booking.booking_status, set())
        if new_status not in allowed:
            raise AppError(
                "booking.invalid_status",
                status_code=status.HTTP_409_CONFLICT,
                error_code="invalid_status_transition",
            )
        booking.booking_status = new_status
    if payload.payment_status is not None:
        booking.payment_status = payload.payment_status.value
    db.commit()
    record_audit_event(
        db,
        action="admin.booking_status_update",
        resource_type="booking",
        resource_id=booking.booking_reference,
        actor_id=actor_id,
        outcome="SUCCESS",
        details={
            "booking_status": booking.booking_status,
            "payment_status": booking.payment_status,
        },
    )
    return _serialize_booking(_load_booking(db, booking.id), include_guest=True)


def get_admin_stats(db: Session) -> AdminStatsResponse:
    today = today_ist()
    total_hotels = int(db.scalar(select(func.count(Hotel.id)).where(Hotel.is_active.is_(True))) or 0)
    total_rooms = int(db.scalar(select(func.count(Room.id))) or 0)
    active_rooms = int(db.scalar(select(func.count(Room.id)).where(Room.is_active.is_(True))) or 0)
    occupied_today = int(
        db.scalar(
            select(func.count(func.distinct(Booking.room_id))).where(
                Booking.booking_status.in_(ACTIVE_BOOKING_STATUSES),
                Booking.check_in <= today,
                Booking.check_out > today,
            )
        )
        or 0
    )
    total_bookings = int(db.scalar(select(func.count(Booking.id))) or 0)
    total_customers = int(
        db.scalar(select(func.count(User.id)).where(User.role == UserRole.CUSTOMER.value)) or 0
    )
    revenue_raw = db.scalar(
        select(func.coalesce(func.sum(Booking.total_amount), 0)).where(
            Booking.booking_status.in_(
                (
                    BookingStatus.CONFIRMED.value,
                    BookingStatus.CHECKED_IN.value,
                    BookingStatus.COMPLETED.value,
                )
            )
        )
    )
    revenue = Decimal(str(revenue_raw or 0)).quantize(Decimal("0.01"))

    counts: dict[str, int] = {s.value: 0 for s in BookingStatus}
    rows = db.execute(
        select(Booking.booking_status, func.count(Booking.id)).group_by(Booking.booking_status)
    ).all()
    for st, cnt in rows:
        counts[str(st)] = int(cnt)

    recent = list_all_bookings(db, limit=8)

    return AdminStatsResponse(
        total_hotels=total_hotels,
        total_rooms=total_rooms,
        active_rooms=active_rooms,
        available_rooms_today=max(0, active_rooms - occupied_today),
        occupied_rooms_today=occupied_today,
        total_bookings=total_bookings,
        total_customers=total_customers,
        confirmed_revenue_inr=revenue,
        booking_status_counts=counts,
        recent_bookings=recent,
    )
