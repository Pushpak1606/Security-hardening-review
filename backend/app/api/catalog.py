"""Public hotel, room, and availability endpoints."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.i18n import get_catalog, normalize_locale
from app.database.session import get_db
from app.models.entities import RoomType
from app.schemas.schemas import (
    AvailabilityResponse,
    HotelSummaryResponse,
    RoomResponse,
)
from app.services import booking_service, hotel_service

router = APIRouter(prefix="/api/v1", tags=["Hotels & Rooms"])


@router.get("/locales/{lang}", summary="Fetch backend localization catalog")
def fetch_locale_catalog(lang: str) -> dict[str, object]:
    normalized = normalize_locale(lang)
    return {"locale": normalized, "messages": get_catalog(normalized)}


@router.get("/cities", response_model=list[str], summary="List active heritage hotel cities")
def get_cities(db: Session = Depends(get_db)) -> list[str]:
    return hotel_service.list_cities(db)


@router.get("/hotels", response_model=list[HotelSummaryResponse], summary="Browse active heritage hotels")
def get_hotels(
    city: str | None = Query(default=None, max_length=80),
    db: Session = Depends(get_db),
) -> list[HotelSummaryResponse]:
    return hotel_service.list_hotels(db, city=city, include_inactive=False)


@router.get("/rooms", response_model=list[RoomResponse], summary="Search and filter heritage rooms")
def get_rooms(
    city: str | None = Query(default=None, max_length=80),
    hotel_id: int | None = Query(default=None, gt=0),
    room_type: RoomType | None = Query(default=None),
    guests: int | None = Query(default=None, ge=1, le=10),
    max_price: Decimal | None = Query(default=None, ge=0),
    check_in: date | None = Query(default=None),
    check_out: date | None = Query(default=None),
    sort_by: str = Query(default="price_asc", pattern="^(price_asc|price_desc|capacity_desc|name_asc)$"),
    db: Session = Depends(get_db),
) -> list[RoomResponse]:
    return hotel_service.list_rooms(
        db,
        city=city,
        hotel_id=hotel_id,
        room_type=room_type.value if room_type else None,
        guests=guests,
        max_price=max_price,
        check_in=check_in,
        check_out=check_out,
        sort_by=sort_by,
        include_inactive=False,
    )


@router.get("/rooms/{room_id}", response_model=RoomResponse, summary="Get room details")
def get_room(room_id: int, db: Session = Depends(get_db)) -> RoomResponse:
    return hotel_service.get_room_detail(db, room_id, include_inactive=False)


@router.get(
    "/rooms/{room_id}/availability",
    response_model=AvailabilityResponse,
    summary="Check room availability and authoritative INR price breakdown",
)
def get_room_availability(
    room_id: int,
    check_in: date = Query(...),
    check_out: date = Query(...),
    guests: int = Query(default=1, ge=1, le=10),
    db: Session = Depends(get_db),
) -> AvailabilityResponse:
    return booking_service.check_availability(
        db, room_id=room_id, check_in=check_in, check_out=check_out, guests=guests
    )
