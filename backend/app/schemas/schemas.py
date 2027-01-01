"""Strict Pydantic v2 request and response schemas for HotelShield."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.core.security import is_strong_password
from app.models.entities import BookingStatus, PaymentStatus, RoomType, UserRole

LocaleCode = Literal["en", "hi", "gu"]


# ---------------------------------------------------------------------------
# Generic wrappers
# ---------------------------------------------------------------------------
class MessageResponse(BaseModel):
    message: str


# ---------------------------------------------------------------------------
# Auth & User schemas
# ---------------------------------------------------------------------------
class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=12, max_length=128)
    preferred_language: LocaleCode = "en"

    @field_validator("full_name")
    @classmethod
    def _clean_name(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Full name must contain at least 2 characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def _normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("password")
    @classmethod
    def _check_password(cls, v: str) -> str:
        if not is_strong_password(v):
            raise ValueError(
                "Password must be 12-128 characters with uppercase, lowercase, a digit, and a special character."
            )
        return v


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()


class UserResponse(BaseModel):
    """Explicit response schema — never exposes password_hash."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: UserRole
    preferred_language: LocaleCode
    is_active: bool
    created_at: datetime
    updated_at: datetime


class AuthSessionResponse(BaseModel):
    message: str
    user: UserResponse
    csrf_token: str
    expires_at: datetime


class UpdateProfileRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=2, max_length=120)
    preferred_language: LocaleCode

    @field_validator("full_name")
    @classmethod
    def _clean_name(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Full name must contain at least 2 characters.")
        return cleaned


class ChangePasswordRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _check_password(cls, v: str) -> str:
        if not is_strong_password(v):
            raise ValueError(
                "Password must be 12-128 characters with uppercase, lowercase, a digit, and a special character."
            )
        return v


# ---------------------------------------------------------------------------
# Hotel schemas
# ---------------------------------------------------------------------------
class HotelBase(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    city: str = Field(min_length=2, max_length=80)
    state: str = Field(default="", max_length=80)
    address: str = Field(min_length=5, max_length=300)
    description: str = Field(min_length=10, max_length=2000)
    image_url: str = Field(min_length=1, max_length=300)
    amenities: list[str] = Field(default_factory=list, max_length=25)

    @field_validator("image_url")
    @classmethod
    def _validate_image_url(cls, v: str) -> str:
        url = v.strip()
        if not (url.startswith("/") or url.startswith("https://")):
            raise ValueError("image_url must be a relative path or an https:// URL.")
        return url


class HotelCreateRequest(HotelBase):
    model_config = ConfigDict(extra="forbid")
    slug: str = Field(min_length=2, max_length=120, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


class HotelUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=2, max_length=150)
    city: str | None = Field(default=None, min_length=2, max_length=80)
    state: str | None = Field(default=None, max_length=80)
    address: str | None = Field(default=None, min_length=5, max_length=300)
    description: str | None = Field(default=None, min_length=10, max_length=2000)
    image_url: str | None = Field(default=None, min_length=1, max_length=300)
    amenities: list[str] | None = Field(default=None, max_length=25)
    is_active: bool | None = None

    @field_validator("image_url")
    @classmethod
    def _validate_image_url(cls, v: str | None) -> str | None:
        if v is None:
            return None
        url = v.strip()
        if not (url.startswith("/") or url.startswith("https://")):
            raise ValueError("image_url must be a relative path or an https:// URL.")
        return url


class HotelSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str
    city: str
    state: str
    address: str
    description: str
    image_url: str
    amenities: list[str]
    is_active: bool
    room_count: int = 0
    starting_price: Decimal | None = None


# ---------------------------------------------------------------------------
# Room schemas
# ---------------------------------------------------------------------------
class RoomCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    hotel_id: int = Field(gt=0)
    room_number: str = Field(min_length=1, max_length=20)
    room_name: str = Field(min_length=2, max_length=120)
    room_type: RoomType
    capacity: int = Field(ge=1, le=10)
    price_per_night: Decimal = Field(ge=Decimal("0.00"), le=Decimal("999999.99"), decimal_places=2)
    description: str = Field(min_length=10, max_length=2000)
    image_url: str = Field(min_length=1, max_length=300)
    amenities: list[str] = Field(default_factory=list, max_length=25)

    @field_validator("image_url")
    @classmethod
    def _validate_image_url(cls, v: str) -> str:
        url = v.strip()
        if not (url.startswith("/") or url.startswith("https://")):
            raise ValueError("image_url must be a relative path or an https:// URL.")
        return url


class RoomUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    room_name: str | None = Field(default=None, min_length=2, max_length=120)
    room_type: RoomType | None = None
    capacity: int | None = Field(default=None, ge=1, le=10)
    price_per_night: Decimal | None = Field(
        default=None, ge=Decimal("0.00"), le=Decimal("999999.99"), decimal_places=2
    )
    description: str | None = Field(default=None, min_length=10, max_length=2000)
    image_url: str | None = Field(default=None, min_length=1, max_length=300)
    amenities: list[str] | None = Field(default=None, max_length=25)
    is_active: bool | None = None

    @field_validator("image_url")
    @classmethod
    def _validate_image_url(cls, v: str | None) -> str | None:
        if v is None:
            return None
        url = v.strip()
        if not (url.startswith("/") or url.startswith("https://")):
            raise ValueError("image_url must be a relative path or an https:// URL.")
        return url


class HotelBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    name: str
    city: str
    state: str
    address: str
    image_url: str


class RoomResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    hotel_id: int
    room_number: str
    room_name: str
    room_type: RoomType
    capacity: int
    price_per_night: Decimal
    description: str
    image_url: str
    amenities: list[str]
    is_active: bool
    hotel: HotelBrief
    available_for_dates: bool | None = None


class AvailabilityResponse(BaseModel):
    room_id: int
    check_in: date
    check_out: date
    guests: int
    nights: int
    available: bool
    nightly_rate: Decimal
    subtotal: Decimal
    taxes_and_fees: Decimal
    total_amount: Decimal
    currency: str = "INR"
    reason_key: str | None = None


# ---------------------------------------------------------------------------
# Booking schemas
# ---------------------------------------------------------------------------
class BookingCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    room_id: int = Field(gt=0)
    check_in: date
    check_out: date
    number_of_guests: int = Field(ge=1, le=10)
    payment_method: Literal["PAY_AT_HOTEL", "DEMO_PAID"] = "PAY_AT_HOTEL"
    special_requests: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def _check_dates(self) -> BookingCreateRequest:
        if self.check_out <= self.check_in:
            raise ValueError("check_out must be after check_in.")
        return self


class BookingStatusUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    booking_status: BookingStatus
    payment_status: PaymentStatus | None = None


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    booking_reference: str
    user_id: int
    room_id: int
    check_in: date
    check_out: date
    nights: int
    number_of_guests: int
    nightly_rate: Decimal
    total_amount: Decimal
    booking_status: BookingStatus
    payment_status: PaymentStatus
    special_requests: str | None
    created_at: datetime
    updated_at: datetime
    room_name: str
    room_number: str
    room_type: RoomType
    room_image_url: str
    hotel_id: int
    hotel_name: str
    hotel_city: str
    guest_name: str | None = None
    guest_email: str | None = None


# ---------------------------------------------------------------------------
# Admin & Monitoring schemas
# ---------------------------------------------------------------------------
class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_id: int | None
    action: str
    resource_type: str
    resource_id: str | None
    event_timestamp: datetime
    outcome: str
    request_id: str
    details: dict[str, object] | None = None


class AdminStatsResponse(BaseModel):
    total_hotels: int
    total_rooms: int
    active_rooms: int
    available_rooms_today: int
    occupied_rooms_today: int
    total_bookings: int
    total_customers: int
    confirmed_revenue_inr: Decimal
    booking_status_counts: dict[str, int]
    recent_bookings: list[BookingResponse]


class HealthResponse(BaseModel):
    status: str
    message: str
    timestamp: datetime
    version: str
    database: str | None = None
