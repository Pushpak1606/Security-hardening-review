"""Hotel and room catalog service with availability search and admin CRUD."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import AppError
from app.models.entities import ACTIVE_BOOKING_STATUSES, Booking, Hotel, Room
from app.schemas.schemas import (
    HotelCreateRequest,
    HotelSummaryResponse,
    HotelUpdateRequest,
    RoomCreateRequest,
    RoomResponse,
    RoomUpdateRequest,
)
from app.services.audit_service import record_audit_event


def _serialize_room(room: Room, available: bool | None = None) -> RoomResponse:
    return RoomResponse(
        id=room.id,
        hotel_id=room.hotel_id,
        room_number=room.room_number,
        room_name=room.room_name,
        room_type=room.room_type,  # type: ignore[arg-type]
        capacity=room.capacity,
        price_per_night=Decimal(str(room.price_per_night)).quantize(Decimal("0.01")),
        description=room.description,
        image_url=room.image_url,
        amenities=list(room.amenities or []),
        is_active=room.is_active,
        hotel={
            "id": room.hotel.id,
            "slug": room.hotel.slug,
            "name": room.hotel.name,
            "city": room.hotel.city,
            "state": room.hotel.state,
            "address": room.hotel.address,
            "image_url": room.hotel.image_url,
        },
        available_for_dates=available,
    )


def list_hotels(db: Session, *, city: str | None = None, include_inactive: bool = False) -> list[HotelSummaryResponse]:
    stmt = select(Hotel).order_by(Hotel.name.asc())
    if not include_inactive:
        stmt = stmt.where(Hotel.is_active.is_(True))
    if city:
        stmt = stmt.where(func.lower(Hotel.city) == city.strip().lower())
    hotels = db.scalars(stmt).all()

    results: list[HotelSummaryResponse] = []
    for hotel in hotels:
        room_stats = db.execute(
            select(func.count(Room.id), func.min(Room.price_per_night)).where(
                Room.hotel_id == hotel.id,
                Room.is_active.is_(True),
            )
        ).one()
        count, min_price = room_stats
        results.append(
            HotelSummaryResponse(
                id=hotel.id,
                slug=hotel.slug,
                name=hotel.name,
                city=hotel.city,
                state=hotel.state,
                address=hotel.address,
                description=hotel.description,
                image_url=hotel.image_url,
                amenities=list(hotel.amenities or []),
                is_active=hotel.is_active,
                room_count=int(count or 0),
                starting_price=(
                    Decimal(str(min_price)).quantize(Decimal("0.01"))
                    if min_price is not None
                    else None
                ),
            )
        )
    return results


def list_cities(db: Session) -> list[str]:
    stmt = (
        select(Hotel.city)
        .where(Hotel.is_active.is_(True))
        .distinct()
        .order_by(Hotel.city.asc())
    )
    return list(db.scalars(stmt).all())


def get_hotel(db: Session, hotel_id: int, *, include_inactive: bool = False) -> Hotel:
    hotel = db.get(Hotel, hotel_id)
    if hotel is None or (not include_inactive and not hotel.is_active):
        raise AppError("hotel.not_found", status_code=status.HTTP_404_NOT_FOUND, error_code="hotel_not_found")
    return hotel


def create_hotel(db: Session, payload: HotelCreateRequest, *, actor_id: int) -> HotelSummaryResponse:
    exists = db.scalar(select(Hotel).where(Hotel.slug == payload.slug))
    if exists is not None:
        raise AppError("hotel.slug_exists", status_code=status.HTTP_409_CONFLICT, error_code="hotel_slug_exists")
    hotel = Hotel(**payload.model_dump())
    db.add(hotel)
    db.commit()
    db.refresh(hotel)
    record_audit_event(
        db,
        action="admin.hotel_create",
        resource_type="hotel",
        resource_id=hotel.id,
        actor_id=actor_id,
        outcome="SUCCESS",
        details={"slug": hotel.slug, "city": hotel.city},
    )
    return HotelSummaryResponse(
        id=hotel.id,
        slug=hotel.slug,
        name=hotel.name,
        city=hotel.city,
        state=hotel.state,
        address=hotel.address,
        description=hotel.description,
        image_url=hotel.image_url,
        amenities=list(hotel.amenities or []),
        is_active=hotel.is_active,
        room_count=0,
        starting_price=None,
    )


def update_hotel(db: Session, hotel_id: int, payload: HotelUpdateRequest, *, actor_id: int) -> HotelSummaryResponse:
    hotel = get_hotel(db, hotel_id, include_inactive=True)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(hotel, field, value)
    db.commit()
    db.refresh(hotel)
    record_audit_event(
        db,
        action="admin.hotel_update",
        resource_type="hotel",
        resource_id=hotel.id,
        actor_id=actor_id,
        outcome="SUCCESS",
        details={"updated_fields": sorted(updates.keys())},
    )
    stats = db.execute(
        select(func.count(Room.id), func.min(Room.price_per_night)).where(
            Room.hotel_id == hotel.id, Room.is_active.is_(True)
        )
    ).one()
    return HotelSummaryResponse(
        id=hotel.id,
        slug=hotel.slug,
        name=hotel.name,
        city=hotel.city,
        state=hotel.state,
        address=hotel.address,
        description=hotel.description,
        image_url=hotel.image_url,
        amenities=list(hotel.amenities or []),
        is_active=hotel.is_active,
        room_count=int(stats[0] or 0),
        starting_price=(
            Decimal(str(stats[1])).quantize(Decimal("0.01")) if stats[1] is not None else None
        ),
    )


def list_rooms(
    db: Session,
    *,
    city: str | None = None,
    hotel_id: int | None = None,
    room_type: str | None = None,
    guests: int | None = None,
    max_price: Decimal | None = None,
    check_in: date | None = None,
    check_out: date | None = None,
    sort_by: str = "price_asc",
    include_inactive: bool = False,
) -> list[RoomResponse]:
    stmt = select(Room).join(Hotel).options(joinedload(Room.hotel))
    if not include_inactive:
        stmt = stmt.where(Room.is_active.is_(True), Hotel.is_active.is_(True))
    if city:
        stmt = stmt.where(func.lower(Hotel.city) == city.strip().lower())
    if hotel_id is not None:
        stmt = stmt.where(Room.hotel_id == hotel_id)
    if room_type:
        stmt = stmt.where(Room.room_type == room_type)
    if guests is not None:
        stmt = stmt.where(Room.capacity >= guests)
    if max_price is not None:
        stmt = stmt.where(Room.price_per_night <= max_price)

    order_map = {
        "price_asc": Room.price_per_night.asc(),
        "price_desc": Room.price_per_night.desc(),
        "capacity_desc": Room.capacity.desc(),
        "name_asc": Room.room_name.asc(),
    }
    stmt = stmt.order_by(order_map.get(sort_by, Room.price_per_night.asc()), Room.id.asc())
    rooms = db.scalars(stmt).unique().all()

    unavailable_ids: set[int] = set()
    if check_in and check_out:
        if check_out <= check_in:
            raise AppError(
                "booking.invalid_dates",
                status_code=status.HTTP_400_BAD_REQUEST,
                error_code="invalid_dates",
            )
        overlap_stmt = select(Booking.room_id).where(
            Booking.booking_status.in_(ACTIVE_BOOKING_STATUSES),
            Booking.check_in < check_out,
            Booking.check_out > check_in,
        )
        unavailable_ids = set(db.scalars(overlap_stmt).all())

    return [
        _serialize_room(
            room,
            available=(room.id not in unavailable_ids) if (check_in and check_out) else None,
        )
        for room in rooms
    ]


def get_room_detail(db: Session, room_id: int, *, include_inactive: bool = False) -> RoomResponse:
    stmt = select(Room).options(joinedload(Room.hotel)).where(Room.id == room_id)
    room = db.scalars(stmt).unique().first()
    if room is None or (not include_inactive and (not room.is_active or not room.hotel.is_active)):
        raise AppError("room.not_found", status_code=status.HTTP_404_NOT_FOUND, error_code="room_not_found")
    return _serialize_room(room)


def create_room(db: Session, payload: RoomCreateRequest, *, actor_id: int) -> RoomResponse:
    hotel = get_hotel(db, payload.hotel_id, include_inactive=True)
    duplicate = db.scalar(
        select(Room).where(Room.hotel_id == hotel.id, Room.room_number == payload.room_number.strip())
    )
    if duplicate is not None:
        raise AppError(
            "room.number_exists",
            status_code=status.HTTP_409_CONFLICT,
            error_code="room_number_exists",
        )
    room = Room(
        hotel_id=hotel.id,
        room_number=payload.room_number.strip(),
        room_name=payload.room_name.strip(),
        room_type=payload.room_type.value,
        capacity=payload.capacity,
        price_per_night=payload.price_per_night,
        description=payload.description.strip(),
        image_url=payload.image_url,
        amenities=payload.amenities,
        is_active=True,
    )
    db.add(room)
    db.commit()
    record_audit_event(
        db,
        action="admin.room_create",
        resource_type="room",
        resource_id=room.id,
        actor_id=actor_id,
        outcome="SUCCESS",
        details={"hotel_id": hotel.id, "room_number": room.room_number},
    )
    return get_room_detail(db, room.id, include_inactive=True)


def update_room(db: Session, room_id: int, payload: RoomUpdateRequest, *, actor_id: int) -> RoomResponse:
    room = db.get(Room, room_id)
    if room is None:
        raise AppError("room.not_found", status_code=status.HTTP_404_NOT_FOUND, error_code="room_not_found")
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        if field == "room_type" and value is not None:
            setattr(room, field, value.value)
        else:
            setattr(room, field, value)
    db.commit()
    record_audit_event(
        db,
        action="admin.room_update",
        resource_type="room",
        resource_id=room.id,
        actor_id=actor_id,
        outcome="SUCCESS",
        details={"updated_fields": sorted(updates.keys())},
    )
    return get_room_detail(db, room.id, include_inactive=True)
