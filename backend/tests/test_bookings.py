"""Booking validation, server-side pricing, overlap prevention, and concurrency tests."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.database.session import get_db
from app.main import create_app
from app.models.entities import Room
from app.services.booking_service import calculate_price_breakdown, today_ist
from tests.conftest import (
    TEST_CUSTOMER_EMAIL,
    TEST_CUSTOMER_PASSWORD,
    login_client,
)


def test_valid_booking_and_server_side_price_calculation(
    client: TestClient, db_session: Session, sample_room_id: int
) -> None:
    room = db_session.get(Room, sample_room_id)
    assert room is not None

    csrf = login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    check_in = today_ist() + timedelta(days=15)
    check_out = check_in + timedelta(days=3)
    _sub, _tax, expected_total = calculate_price_breakdown(room.price_per_night, 3)

    resp = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf},
        json={
            "room_id": sample_room_id,
            "check_in": check_in.isoformat(),
            "check_out": check_out.isoformat(),
            "number_of_guests": 2,
            "payment_method": "PAY_AT_HOTEL",
        },
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    assert data["nights"] == 3
    assert Decimal(data["total_amount"]) == expected_total
    assert data["booking_status"] == "CONFIRMED"
    assert data["payment_status"] == "PAY_AT_HOTEL"


def test_client_cannot_tamper_with_booking_price(client: TestClient, sample_room_id: int) -> None:
    csrf = login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    check_in = today_ist() + timedelta(days=20)
    check_out = check_in + timedelta(days=2)
    resp = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf},
        json={
            "room_id": sample_room_id,
            "check_in": check_in.isoformat(),
            "check_out": check_out.isoformat(),
            "number_of_guests": 1,
            "total_amount": 1.00,  # Tampering attempt rejected by extra='forbid'
        },
    )
    assert resp.status_code == 422


def test_invalid_dates_and_capacity_are_rejected(client: TestClient, sample_room_id: int) -> None:
    csrf = login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    today = today_ist()

    # Check-out before check-in
    r1 = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf},
        json={
            "room_id": sample_room_id,
            "check_in": (today + timedelta(days=5)).isoformat(),
            "check_out": (today + timedelta(days=3)).isoformat(),
            "number_of_guests": 1,
        },
    )
    assert r1.status_code == 422

    # Past check-in
    r2 = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf},
        json={
            "room_id": sample_room_id,
            "check_in": (today - timedelta(days=2)).isoformat(),
            "check_out": (today + timedelta(days=1)).isoformat(),
            "number_of_guests": 1,
        },
    )
    assert r2.status_code == 400

    # Exceeds room capacity
    r3 = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf},
        json={
            "room_id": sample_room_id,
            "check_in": (today + timedelta(days=5)).isoformat(),
            "check_out": (today + timedelta(days=7)).isoformat(),
            "number_of_guests": 10,
        },
    )
    assert r3.status_code == 400


def test_overlapping_booking_prevented_and_cancellation_frees_room(
    client: TestClient, sample_room_id: int
) -> None:
    csrf = login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    start = today_ist() + timedelta(days=30)
    end = start + timedelta(days=4)

    first = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf},
        json={
            "room_id": sample_room_id,
            "check_in": start.isoformat(),
            "check_out": end.isoformat(),
            "number_of_guests": 2,
        },
    )
    assert first.status_code == 201
    booking_id = first.json()["id"]

    # Overlapping partial range must fail with 409
    overlap = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf},
        json={
            "room_id": sample_room_id,
            "check_in": (start + timedelta(days=2)).isoformat(),
            "check_out": (end + timedelta(days=2)).isoformat(),
            "number_of_guests": 2,
        },
    )
    assert overlap.status_code == 409

    # Cancel original booking
    cancel = client.post(f"/api/v1/bookings/{booking_id}/cancel", headers={"X-CSRF-Token": csrf})
    assert cancel.status_code == 200
    assert cancel.json()["booking_status"] == "CANCELLED"

    # Rebooking the same dates must now succeed
    rebook = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf},
        json={
            "room_id": sample_room_id,
            "check_in": start.isoformat(),
            "check_out": end.isoformat(),
            "number_of_guests": 2,
        },
    )
    assert rebook.status_code == 201


def test_concurrent_bookings_prevent_double_booking(
    test_settings: Settings,
    db_session_factory: sessionmaker[Session],
    db_session: Session,  # noqa: ARG001
    sample_room_id: int,
) -> None:
    app = create_app(settings_override=test_settings)

    def _override_get_db() -> Any:
        with db_session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_settings] = lambda: test_settings

    start = (today_ist() + timedelta(days=45)).isoformat()
    end = (today_ist() + timedelta(days=48)).isoformat()

    def _attempt_booking() -> int:
        with TestClient(app) as c:
            csrf = login_client(c, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
            resp = c.post(
                "/api/v1/bookings",
                headers={"X-CSRF-Token": csrf},
                json={
                    "room_id": sample_room_id,
                    "check_in": start,
                    "check_out": end,
                    "number_of_guests": 2,
                },
            )
            return resp.status_code

    with ThreadPoolExecutor(max_workers=5) as pool:
        statuses = list(pool.map(lambda _: _attempt_booking(), range(5)))

    assert statuses.count(201) == 1, f"Expected exactly 1 success, got {statuses}"
    assert statuses.count(409) == 4, f"Expected 4 conflicts, got {statuses}"
