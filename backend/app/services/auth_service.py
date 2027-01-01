"""Authentication, session lifecycle, and user profile service."""

from __future__ import annotations

from datetime import UTC, datetime

from fastapi import status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import AppError
from app.core.security import (
    generate_opaque_token,
    hash_password,
    hash_token,
    needs_rehash,
    session_expiry,
    utc_now,
    verify_dummy_password,
    verify_password,
)
from app.models.entities import User, UserRole, UserSession
from app.schemas.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    UpdateProfileRequest,
)
from app.services.audit_service import record_audit_event


def _as_utc(dt: datetime) -> datetime:
    """Normalize naive datetimes (e.g., returned by SQLite) to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def register_customer(db: Session, payload: RegisterRequest) -> User:
    """Register a new customer account (role is always forced to CUSTOMER)."""
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing is not None:
        record_audit_event(
            db,
            action="auth.register",
            resource_type="user",
            outcome="DENIED",
            details={"reason": "email_exists"},
        )
        raise AppError(
            "auth.email_exists",
            status_code=status.HTTP_409_CONFLICT,
            error_code="email_exists",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=UserRole.CUSTOMER.value,  # Server-enforced; ignores any client role attempt
        preferred_language=payload.preferred_language,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    record_audit_event(
        db,
        action="auth.register",
        resource_type="user",
        resource_id=user.id,
        actor_id=user.id,
        outcome="SUCCESS",
    )
    return user


def create_session(
    db: Session,
    *,
    user: User,
    settings: Settings,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[str, str, UserSession]:
    """Create a server-side session storing only SHA-256 hashes of tokens."""
    raw_session_token = generate_opaque_token(32)
    raw_csrf_token = generate_opaque_token(24)
    expires_at = session_expiry(settings.session_expire_minutes)

    db_session = UserSession(
        user_id=user.id,
        token_hash=hash_token(raw_session_token),
        csrf_token_hash=hash_token(raw_csrf_token),
        expires_at=expires_at,
        ip_address=(ip_address or "")[:64] or None,
        user_agent=(user_agent or "")[:255] or None,
    )
    db.add(db_session)
    db.commit()
    db.refresh(db_session)
    return raw_session_token, raw_csrf_token, db_session


def authenticate_user(
    db: Session,
    payload: LoginRequest,
) -> User:
    """Verify credentials safely without revealing whether an email exists."""
    user = db.scalar(select(User).where(User.email == payload.email))
    if user is None:
        verify_dummy_password(payload.password)
        record_audit_event(
            db,
            action="auth.login",
            resource_type="user",
            outcome="FAILURE",
            details={"reason": "invalid_credentials"},
        )
        raise AppError(
            "auth.invalid_credentials",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="invalid_credentials",
        )

    if not verify_password(payload.password, user.password_hash):
        record_audit_event(
            db,
            action="auth.login",
            resource_type="user",
            resource_id=user.id,
            actor_id=user.id,
            outcome="FAILURE",
            details={"reason": "invalid_credentials"},
        )
        raise AppError(
            "auth.invalid_credentials",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="invalid_credentials",
        )

    if not user.is_active:
        record_audit_event(
            db,
            action="auth.login",
            resource_type="user",
            resource_id=user.id,
            actor_id=user.id,
            outcome="DENIED",
            details={"reason": "account_inactive"},
        )
        raise AppError(
            "auth.account_inactive",
            status_code=status.HTTP_403_FORBIDDEN,
            error_code="account_inactive",
        )

    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(payload.password)
        db.commit()

    record_audit_event(
        db,
        action="auth.login",
        resource_type="user",
        resource_id=user.id,
        actor_id=user.id,
        outcome="SUCCESS",
    )
    return user


def resolve_active_session(db: Session, raw_token: str) -> tuple[UserSession, User] | None:
    """Validate an opaque session token against active, unexpired DB sessions."""
    token_hash = hash_token(raw_token)
    db_session = db.scalar(select(UserSession).where(UserSession.token_hash == token_hash))
    if db_session is None or db_session.revoked_at is not None:
        return None
    if _as_utc(db_session.expires_at) <= utc_now():
        return None
    user = db.get(User, db_session.user_id)
    if user is None or not user.is_active:
        return None
    return db_session, user


def revoke_session(db: Session, db_session: UserSession, actor_id: int) -> None:
    """Revoke a single active session (logout)."""
    db_session.revoked_at = utc_now()
    db.commit()
    record_audit_event(
        db,
        action="auth.logout",
        resource_type="session",
        resource_id=db_session.id,
        actor_id=actor_id,
        outcome="SUCCESS",
    )


def update_profile(db: Session, user: User, payload: UpdateProfileRequest) -> User:
    user.full_name = payload.full_name
    user.preferred_language = payload.preferred_language
    db.commit()
    db.refresh(user)
    record_audit_event(
        db,
        action="user.profile_update",
        resource_type="user",
        resource_id=user.id,
        actor_id=user.id,
        outcome="SUCCESS",
        details={"preferred_language": user.preferred_language},
    )
    return user


def change_password(
    db: Session,
    user: User,
    current_session: UserSession,
    payload: ChangePasswordRequest,
) -> None:
    """Change user password and revoke all other active sessions."""
    if not verify_password(payload.current_password, user.password_hash):
        record_audit_event(
            db,
            action="auth.password_change",
            resource_type="user",
            resource_id=user.id,
            actor_id=user.id,
            outcome="FAILURE",
            details={"reason": "current_password_invalid"},
        )
        raise AppError(
            "auth.current_password_invalid",
            status_code=status.HTTP_400_BAD_REQUEST,
            error_code="current_password_invalid",
        )

    user.password_hash = hash_password(payload.new_password)
    # Revoke all other sessions belonging to this user
    now = utc_now()
    db.execute(
        update(UserSession)
        .where(
            UserSession.user_id == user.id,
            UserSession.id != current_session.id,
            UserSession.revoked_at.is_(None),
        )
        .values(revoked_at=now)
    )
    db.commit()
    record_audit_event(
        db,
        action="auth.password_change",
        resource_type="user",
        resource_id=user.id,
        actor_id=user.id,
        outcome="SUCCESS",
    )
