"""Isolated Pytest fixtures for HotelShield backend tests."""

from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path
from typing import Any

# Set safe testing env vars BEFORE importing app modules
os.environ.setdefault("ENVIRONMENT", "testing")
os.environ.setdefault("COOKIE_SECURE", "false")
os.environ.setdefault("RATE_LIMIT_ENABLED", "true")
os.environ.setdefault("AUTH_RATE_LIMIT_MAX_ATTEMPTS", "50")
os.environ.setdefault("AUTH_RATE_LIMIT_WINDOW_SECONDS", "60")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limiter
from app.core.security import hash_password
from app.database.seed import seed_database
from app.database.session import Base, get_db
from app.main import create_app
from app.models.entities import Room, User, UserRole

TEST_ADMIN_EMAIL = "test-admin@royalheritage.example"
TEST_ADMIN_PASSWORD = "AdminTest!Password2027"
TEST_CUSTOMER_EMAIL = "test-guest1@royalheritage.example"
TEST_CUSTOMER_PASSWORD = "GuestOne!Password2027"
TEST_CUSTOMER2_EMAIL = "test-guest2@royalheritage.example"
TEST_CUSTOMER2_PASSWORD = "GuestTwo!Password2027"


@pytest.fixture()
def test_db_path(tmp_path: Path) -> Path:
    return tmp_path / "hotelshield_test.db"


@pytest.fixture()
def test_settings(test_db_path: Path) -> Settings:
    return Settings(
        environment="testing",
        debug=False,
        enable_api_docs=True,
        secret_key="test-secret-key-with-sufficient-entropy-for-pytest-only",
        database_url=f"sqlite:///{test_db_path.as_posix()}",
        cookie_secure=False,
        cookie_samesite="lax",
        allowed_origins="http://localhost:5173",
        rate_limit_enabled=True,
        auth_rate_limit_max_attempts=50,
        auth_rate_limit_window_seconds=60,
        seed_demo_data=False,
    )


@pytest.fixture()
def test_engine(test_settings: Settings) -> Generator[Any, None, None]:
    engine = create_engine(
        test_settings.database_url,
        connect_args={"check_same_thread": False, "timeout": 30},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_conn: object, _record: object) -> None:
        cur = dbapi_conn.cursor()  # type: ignore[attr-defined]
        cur.execute("PRAGMA foreign_keys=ON;")
        cur.execute("PRAGMA journal_mode=WAL;")
        cur.execute("PRAGMA busy_timeout=30000;")
        cur.close()

    Base.metadata.create_all(bind=engine)
    yield engine
    engine.dispose()


@pytest.fixture()
def db_session_factory(test_engine: Any) -> sessionmaker[Session]:
    return sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)


@pytest.fixture()
def db_session(db_session_factory: sessionmaker[Session]) -> Generator[Session, None, None]:
    with db_session_factory() as db:
        seed_database(db, allow_demo_users=False)
        db.add_all(
            [
                User(
                    full_name="Test Admin",
                    email=TEST_ADMIN_EMAIL,
                    password_hash=hash_password(TEST_ADMIN_PASSWORD),
                    role=UserRole.ADMIN.value,
                    preferred_language="en",
                    is_active=True,
                ),
                User(
                    full_name="Test Guest One",
                    email=TEST_CUSTOMER_EMAIL,
                    password_hash=hash_password(TEST_CUSTOMER_PASSWORD),
                    role=UserRole.CUSTOMER.value,
                    preferred_language="en",
                    is_active=True,
                ),
                User(
                    full_name="Test Guest Two",
                    email=TEST_CUSTOMER2_EMAIL,
                    password_hash=hash_password(TEST_CUSTOMER2_PASSWORD),
                    role=UserRole.CUSTOMER.value,
                    preferred_language="hi",
                    is_active=True,
                ),
            ]
        )
        db.commit()
        yield db


@pytest.fixture()
def client(
    test_settings: Settings,
    db_session_factory: sessionmaker[Session],
    db_session: Session,  # noqa: ARG001  # Ensures seed runs before client requests
) -> Generator[TestClient, None, None]:
    rate_limiter.reset()
    app = create_app(settings_override=test_settings)

    def _override_get_db() -> Generator[Session, None, None]:
        with db_session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_settings] = lambda: test_settings

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def sample_room_id(db_session: Session) -> int:
    room = db_session.query(Room).order_by(Room.id.asc()).first()
    assert room is not None
    return room.id


def login_client(client: TestClient, email: str, password: str) -> str:
    """Log in via API and return CSRF token for state-changing requests."""
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["csrf_token"]
