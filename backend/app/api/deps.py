"""Centralized FastAPI dependencies for authentication, CSRF, RBAC, and rate limiting."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.exceptions import AppError
from app.core.rate_limit import rate_limiter
from app.core.security import constant_time_equals, hash_token
from app.database.session import get_db
from app.models.entities import User, UserRole, UserSession
from app.services.audit_service import record_audit_event
from app.services.auth_service import resolve_active_session

_SAFE_HTTP_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})


def get_client_ip(request: Request) -> str:
    """Return client IP (safe default; configure trusted proxy headers in reverse proxy)."""
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def enforce_auth_rate_limit(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> None:
    """Apply sliding-window throttling to sensitive authentication endpoints."""
    if not settings.rate_limit_enabled:
        return
    key = f"{get_client_ip(request)}:{request.url.path}"
    allowed, retry_after = rate_limiter.check(
        key,
        max_attempts=settings.auth_rate_limit_max_attempts,
        window_seconds=settings.auth_rate_limit_window_seconds,
    )
    if not allowed:
        raise AppError(
            "error.rate_limited",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            error_code="rate_limited",
            headers={"Retry-After": str(retry_after)},
        )


def get_current_session_and_user(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> tuple[UserSession, User]:
    """Authenticate request via HttpOnly opaque session cookie and verify CSRF on mutations."""
    raw_token = request.cookies.get(settings.session_cookie_name)
    if not raw_token:
        raise AppError(
            "error.unauthorized",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="unauthorized",
        )

    resolved = resolve_active_session(db, raw_token)
    if resolved is None:
        raise AppError(
            "auth.session_expired",
            status_code=status.HTTP_401_UNAUTHORIZED,
            error_code="session_expired",
        )
    db_session, user = resolved

    # Enforce double-submit CSRF protection on all state-changing cookie-authenticated requests
    if request.method not in _SAFE_HTTP_METHODS:
        csrf_header = request.headers.get("x-csrf-token", "")
        csrf_cookie = request.cookies.get(settings.csrf_cookie_name, "")
        if (
            not csrf_header
            or not csrf_cookie
            or not constant_time_equals(csrf_header, csrf_cookie)
            or not constant_time_equals(hash_token(csrf_header), db_session.csrf_token_hash)
        ):
            record_audit_event(
                db,
                action="security.csrf_rejected",
                resource_type="session",
                resource_id=db_session.id,
                actor_id=user.id,
                outcome="DENIED",
                details={"path": request.url.path, "method": request.method},
            )
            raise AppError(
                "error.csrf_invalid",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="csrf_invalid",
            )

    return db_session, user


def get_current_user(
    session_and_user: tuple[UserSession, User] = Depends(get_current_session_and_user),
) -> User:
    return session_and_user[1]


def require_roles(*allowed_roles: UserRole) -> Callable[..., User]:
    """Centralized server-side RBAC dependency factory."""
    allowed_values = {role.value for role in allowed_roles}

    def _checker(
        request: Request,
        db: Session = Depends(get_db),
        user: User = Depends(get_current_user),
    ) -> User:
        if user.role not in allowed_values:
            record_audit_event(
                db,
                action="authz.role_denied",
                resource_type="endpoint",
                resource_id=request.url.path,
                actor_id=user.id,
                outcome="DENIED",
                details={"role": user.role, "method": request.method},
            )
            raise AppError(
                "error.forbidden",
                status_code=status.HTTP_403_FORBIDDEN,
                error_code="forbidden",
            )
        return user

    return _checker
