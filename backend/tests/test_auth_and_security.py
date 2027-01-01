"""Authentication, session lifecycle, CSRF, rate limiting, and data protection tests."""

from __future__ import annotations

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.logging import sanitize_log_data
from app.core.rate_limit import rate_limiter
from app.core.security import hash_token, utc_now
from app.models.entities import User, UserSession
from tests.conftest import (
    TEST_CUSTOMER_EMAIL,
    TEST_CUSTOMER_PASSWORD,
    login_client,
)


def test_register_customer_hashes_password_and_hides_hash(
    client: TestClient, db_session: Session
) -> None:
    raw_password = "NewGuest!Password2027"
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Meera Shah",
            "email": "meera@example.com",
            "password": raw_password,
            "preferred_language": "gu",
        },
    )
    assert resp.status_code == 201, resp.text
    body = resp.json()
    assert body["user"]["email"] == "meera@example.com"
    assert body["user"]["role"] == "CUSTOMER"
    assert "password_hash" not in body["user"]
    assert "password" not in body["user"]

    db_session.expire_all()
    user = db_session.query(User).filter(User.email == "meera@example.com").one()
    assert user.password_hash.startswith("$argon2id$")
    assert user.password_hash != raw_password


def test_register_rejects_client_role_escalation(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Attacker User",
            "email": "attacker@example.com",
            "password": "Strong!Password2027",
            "role": "ADMIN",
        },
    )
    # Pydantic extra='forbid' rejects unexpected role field outright
    assert resp.status_code == 422


def test_register_duplicate_email_returns_conflict(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Duplicate Guest",
            "email": TEST_CUSTOMER_EMAIL,
            "password": "Strong!Password2027",
        },
    )
    assert resp.status_code == 409
    assert "error" in resp.json()


def test_invalid_login_returns_safe_message(client: TestClient) -> None:
    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": TEST_CUSTOMER_EMAIL, "password": "WrongPassword!123"},
    )
    bad_email = client.post(
        "/api/v1/auth/login",
        json={"email": "nonexistent@example.com", "password": "WrongPassword!123"},
    )
    assert bad_pw.status_code == 401
    assert bad_email.status_code == 401
    # Identical generic message prevents user enumeration
    assert bad_pw.json()["error"]["message"] == bad_email.json()["error"]["message"]


def test_logout_revokes_session_server_side(client: TestClient, db_session: Session) -> None:
    csrf = login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    raw_cookie = client.cookies.get("hotelshield_session")
    assert raw_cookie is not None

    me_before = client.get("/api/v1/auth/me")
    assert me_before.status_code == 200

    logout_resp = client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf})
    assert logout_resp.status_code == 200

    db_session.expire_all()
    sess = db_session.query(UserSession).filter(UserSession.token_hash == hash_token(raw_cookie)).one()
    assert sess.revoked_at is not None

    # Replaying the revoked cookie must fail with 401
    client.cookies.set("hotelshield_session", raw_cookie)
    assert client.get("/api/v1/auth/me").status_code == 401


def test_expired_session_is_rejected(client: TestClient, db_session: Session) -> None:
    login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    raw_cookie = client.cookies.get("hotelshield_session")
    assert raw_cookie is not None

    sess = db_session.query(UserSession).filter(UserSession.token_hash == hash_token(raw_cookie)).one()
    sess.expires_at = utc_now() - timedelta(minutes=5)
    db_session.commit()

    resp = client.get("/api/v1/auth/me")
    assert resp.status_code == 401


def test_csrf_required_for_state_changing_authenticated_requests(
    client: TestClient, sample_room_id: int
) -> None:
    login_client(client, TEST_CUSTOMER_EMAIL, TEST_CUSTOMER_PASSWORD)
    # Missing X-CSRF-Token header must be rejected
    resp = client.patch(
        "/api/v1/auth/me",
        json={"full_name": "Updated Name", "preferred_language": "en"},
    )
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "csrf_invalid"

    # Wrong CSRF token must also be rejected
    resp_wrong = client.post(
        "/api/v1/bookings",
        headers={"X-CSRF-Token": "invalid-csrf-token"},
        json={
            "room_id": sample_room_id,
            "check_in": "2027-02-10",
            "check_out": "2027-02-12",
            "number_of_guests": 1,
        },
    )
    assert resp_wrong.status_code == 403


def test_auth_rate_limit_triggers_429(client: TestClient, test_settings: Settings) -> None:
    rate_limiter.reset()
    test_settings.auth_rate_limit_max_attempts = 3
    for _ in range(3):
        resp = client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@example.com", "password": "BadPassword!123"},
        )
        assert resp.status_code == 401

    limited = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "BadPassword!123"},
    )
    assert limited.status_code == 429
    assert "Retry-After" in limited.headers


def test_security_headers_present_and_secrets_redacted(client: TestClient) -> None:
    resp = client.get("/health/live")
    assert resp.status_code == 200
    assert resp.headers["X-Content-Type-Options"] == "nosniff"
    assert resp.headers["X-Frame-Options"] == "DENY"
    assert resp.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert "X-Request-ID" in resp.headers

    sanitized = sanitize_log_data(
        {
            "email": "guest@example.com",
            "password": "secret-password",
            "nested": {"token": "abc", "authorization": "Bearer xyz"},
        }
    )
    assert sanitized["password"] == "[REDACTED]"
    assert sanitized["nested"]["token"] == "[REDACTED]"
    assert sanitized["nested"]["authorization"] == "[REDACTED]"
    assert sanitized["email"] == "guest@example.com"


def test_production_settings_reject_insecure_defaults() -> None:
    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            debug=False,
            cookie_secure=False,
            secret_key="replace-with-something-strong-and-long-enough",
            allowed_origins="https://royalheritage.example",
            database_url="postgresql+psycopg://u:p@db:5432/hotelshield",
        )

    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            debug=False,
            cookie_secure=True,
            secret_key="A9f!k2Lp#7Qx@4Rm$8Tz&1Vn%6Yb^3Wc",
            allowed_origins="*",
            database_url="postgresql+psycopg://u:p@db:5432/hotelshield",
        )

    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            debug=False,
            cookie_secure=True,
            secret_key="A9f!k2Lp#7Qx@4Rm$8Tz&1Vn%6Yb^3Wc",
            allowed_origins="https://royalheritage.example",
            database_url="sqlite:///./prod.db",
        )
