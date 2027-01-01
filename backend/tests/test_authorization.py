"""Role-based access control and ownership authorization tests."""

from __future__ import annotations

from datetime import timedelta

from fastapi.testclient import TestClient

from app.services.booking_service import today_ist
from tests.conftest import (
    TEST_ADMIN_EMAIL,
    TEST_ADMIN_PASSWORD,
    TEST_CUSTOMER2_EMAIL,
    TEST_CUSTOMER2_PASSWORD,
    TEST_CUSTOMER_EMAIL,
    TEST_CUSTOMER_PASSWORD,
    login_client,
)


def test_unauthenticated_requests_are_rejected(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/bookings").status_code == 401
    assert client.get("/api/v1/admin/stats").status_code == 401
    assert client.get("/api/v1/admin/audit-logs").status_code == 401
    assert client.get("/api/v1/admin/metrics").status_code == 401


def test_customer_cannot_access_admin_endpoints(client: TestClient) -> None:
    csrf = login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    assert client.get("/api/v1/admin/stats").status_code == 403
    assert client.get("/api/v1/admin/audit-logs").status_code == 403
    assert client.get("/api/v1/admin/metrics").status_code == 403
    assert (
        client.post(
            "/api/v1/admin/hotels",
            headers={"X-CSRF-Token": csrf},
            json={
                "slug": "unauth-hotel",
                "name": "Unauthorized Palace",
                "city": "Udaipur",
                "state": "Rajasthan",
                "address": "1 Forbidden Lane, Udaipur",
                "description": "Should never be created by a customer role.",
                "image_url": "/images/hotel-udaipur.jpg",
                "amenities": [],
            },
        ).status_code
        == 403
    )


def test_customer_cannot_view_or_cancel_another_customers_booking(
    client: TestClient, sample_room_id: int
) -> None:
    # Guest 1 creates a booking
    csrf1 = login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    start = today_ist() + timedelta(days=10)
    end = start + timedelta(days=2)
    create_resp = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": csrf1},
        json={
            "room_id": sample_room_id,
            "check_in": start.isoformat(),
            "check_out": end.isoformat(),
            "number_of_guests": 2,
        },
    )
    assert create_resp.status_code == 201
    booking_id = create_resp.json()["id"]

    # Owner can view it
    assert client.get(f"/api/v1/bookings/{booking_id}").status_code == 200

    # Logout and login as Guest 2
    client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf1})
    csrf2 = login_client(client, TEST_CUSTOMER2_EMAIL, TEST_CUSTOMER2_PASSWORD)

    assert client.get(f"/api/v1/bookings/{booking_id}").status_code == 403
    assert (
        client.post(
            f"/api/v1/bookings/{booking_id}/cancel",
            headers={"X-CSRF-Token": csrf2},
        ).status_code
        == 403
    )
    # Guest 2's list excludes Guest 1's booking
    assert client.get("/api/v1/bookings").json() == []


def test_admin_can_manage_hotels_rooms_and_view_metrics(client: TestClient) -> None:
    csrf = login_client(client, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD)

    stats = client.get("/api/v1/admin/stats")
    assert stats.status_code == 200
    assert stats.json()["total_hotels"] >= 6

    metrics_resp = client.get("/api/v1/admin/metrics")
    assert metrics_resp.status_code == 200
    assert metrics_resp.json()["database_status"] == "healthy"
    assert metrics_resp.json()["metrics"]["scope"] == "process_local"

    create_hotel = client.post(
        "/api/v1/admin/hotels",
        headers={"X-CSRF-Token": csrf},
        json={
            "slug": "bikaner-heritage-fort",
            "name": "Bikaner Heritage Fort",
            "city": "Bikaner",
            "state": "Rajasthan",
            "address": "12 Junagarh Road, Bikaner, Rajasthan 334001",
            "description": "Red sandstone heritage mansion added during automated RBAC test.",
            "image_url": "/images/hotel-jodhpur.jpg",
            "amenities": ["Courtyard", "Dining"],
        },
    )
    assert create_hotel.status_code == 201
    hotel_id = create_hotel.json()["id"]

    create_room = client.post(
        "/api/v1/admin/rooms",
        headers={"X-CSRF-Token": csrf},
        json={
            "hotel_id": hotel_id,
            "room_number": "901",
            "room_name": "Junagarh Test Suite",
            "room_type": "ROYAL_SUITE",
            "capacity": 3,
            "price_per_night": 14000,
            "description": "Test suite created by authorized administrator.",
            "image_url": "/images/room-royal-suite.jpg",
            "amenities": ["Wi-Fi"],
        },
    )
    assert create_room.status_code == 201

    logs = client.get("/api/v1/admin/audit-logs")
    assert logs.status_code == 200
    actions = {entry["action"] for entry in logs.json()}
    assert "admin.hotel_create" in actions
    assert "admin.room_create" in actions
