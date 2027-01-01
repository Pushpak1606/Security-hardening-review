"""Administrator-only management, audit log, and operational metrics endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.config import Settings, get_settings
from app.core.rate_limit import metrics
from app.core.security import utc_now
from app.database.session import get_db
from app.models.entities import AuditLog, BookingStatus, User, UserRole
from app.schemas.schemas import (
    AdminStatsResponse,
    AuditLogResponse,
    BookingResponse,
    BookingStatusUpdateRequest,
    HotelCreateRequest,
    HotelSummaryResponse,
    HotelUpdateRequest,
    RoomCreateRequest,
    RoomResponse,
    RoomUpdateRequest,
)
from app.services import booking_service, hotel_service

router = APIRouter(
    prefix="/api/v1/admin",
    tags=["Administration"],
    dependencies=[Depends(require_roles(UserRole.ADMIN))],
)


@router.get("/stats", response_model=AdminStatsResponse, summary="Dashboard summary statistics")
def admin_stats(db: Session = Depends(get_db)) -> AdminStatsResponse:
    return booking_service.get_admin_stats(db)


@router.get("/hotels", response_model=list[HotelSummaryResponse], summary="List all hotels (incl. inactive)")
def admin_list_hotels(db: Session = Depends(get_db)) -> list[HotelSummaryResponse]:
    return hotel_service.list_hotels(db, include_inactive=True)


@router.post(
    "/hotels",
    response_model=HotelSummaryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a hotel",
)
def admin_create_hotel(
    payload: HotelCreateRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> HotelSummaryResponse:
    return hotel_service.create_hotel(db, payload, actor_id=admin.id)


@router.patch("/hotels/{hotel_id}", response_model=HotelSummaryResponse, summary="Update a hotel")
def admin_update_hotel(
    hotel_id: int,
    payload: HotelUpdateRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> HotelSummaryResponse:
    return hotel_service.update_hotel(db, hotel_id, payload, actor_id=admin.id)


@router.get("/rooms", response_model=list[RoomResponse], summary="List all rooms (incl. inactive)")
def admin_list_rooms(
    hotel_id: int | None = Query(default=None, gt=0),
    db: Session = Depends(get_db),
) -> list[RoomResponse]:
    return hotel_service.list_rooms(db, hotel_id=hotel_id, include_inactive=True)


@router.post(
    "/rooms",
    response_model=RoomResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a room",
)
def admin_create_room(
    payload: RoomCreateRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> RoomResponse:
    return hotel_service.create_room(db, payload, actor_id=admin.id)


@router.patch("/rooms/{room_id}", response_model=RoomResponse, summary="Update room price, details, or availability")
def admin_update_room(
    room_id: int,
    payload: RoomUpdateRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> RoomResponse:
    return hotel_service.update_room(db, room_id, payload, actor_id=admin.id)


@router.get("/bookings", response_model=list[BookingResponse], summary="List all reservations")
def admin_list_bookings(
    booking_status: BookingStatus | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=250),
    db: Session = Depends(get_db),
) -> list[BookingResponse]:
    return booking_service.list_all_bookings(
        db,
        booking_status=booking_status.value if booking_status else None,
        limit=limit,
    )


@router.patch(
    "/bookings/{booking_id}/status",
    response_model=BookingResponse,
    summary="Update booking status",
)
def admin_update_booking_status(
    booking_id: int,
    payload: BookingStatusUpdateRequest,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> BookingResponse:
    return booking_service.update_booking_status(db, booking_id, payload, actor_id=admin.id)


@router.get("/audit-logs", response_model=list[AuditLogResponse], summary="View recent audit logs")
def admin_audit_logs(
    limit: int = Query(default=100, ge=1, le=250),
    action: str | None = Query(default=None, max_length=80),
    db: Session = Depends(get_db),
) -> list[AuditLogResponse]:
    stmt = select(AuditLog).order_by(AuditLog.event_timestamp.desc(), AuditLog.id.desc()).limit(limit)
    if action:
        stmt = stmt.where(AuditLog.action.contains(action.strip()))
    return [AuditLogResponse.model_validate(entry) for entry in db.scalars(stmt).all()]


@router.get("/metrics", summary="Protected operational metrics and health summary")
def admin_metrics(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> dict[str, object]:
    db_status = "healthy"
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_status = "unhealthy"
    return {
        "timestamp": utc_now().isoformat(),
        "version": settings.app_version,
        "environment": settings.environment,
        "database_status": db_status,
        "metrics": metrics.snapshot(),
    }
