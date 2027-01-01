"""Authentication and current-user profile endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import (
    enforce_auth_rate_limit,
    get_client_ip,
    get_current_session_and_user,
    get_current_user,
)
from app.core.config import Settings, get_settings
from app.core.i18n import resolve_request_locale, translate
from app.database.session import get_db
from app.models.entities import User, UserSession
from app.schemas.schemas import (
    AuthSessionResponse,
    ChangePasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    UpdateProfileRequest,
    UserResponse,
)
from app.services import auth_service

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])


def _set_auth_cookies(
    response: Response,
    *,
    raw_session: str,
    raw_csrf: str,
    settings: Settings,
) -> None:
    max_age = settings.session_expire_minutes * 60
    # HttpOnly session cookie (never readable by JavaScript)
    response.set_cookie(
        key=settings.session_cookie_name,
        value=raw_session,
        max_age=max_age,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        domain=settings.cookie_domain,
        path="/",
    )
    # Readable CSRF token cookie paired with X-CSRF-Token header check on mutations
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=raw_csrf,
        max_age=max_age,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        domain=settings.cookie_domain,
        path="/",
    )


def _clear_auth_cookies(response: Response, settings: Settings) -> None:
    for cookie_name in (settings.session_cookie_name, settings.csrf_cookie_name):
        response.delete_cookie(
            key=cookie_name,
            domain=settings.cookie_domain,
            path="/",
            secure=settings.cookie_secure,
            samesite=settings.cookie_samesite,
        )


@router.post(
    "/register",
    response_model=AuthSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new customer account",
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Create a CUSTOMER account (role cannot be chosen by client) and open a secure session."""
    locale = resolve_request_locale(request)
    user = auth_service.register_customer(db, payload)
    raw_session, raw_csrf, db_session = auth_service.create_session(
        db,
        user=user,
        settings=settings,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    _set_auth_cookies(response, raw_session=raw_session, raw_csrf=raw_csrf, settings=settings)
    return AuthSessionResponse(
        message=translate("auth.registered", locale),
        user=UserResponse.model_validate(user),
        csrf_token=raw_csrf,
        expires_at=db_session.expires_at,
    )


@router.post(
    "/login",
    response_model=AuthSessionResponse,
    summary="Sign in with email and password",
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Verify credentials using Argon2id and issue an HttpOnly opaque session cookie."""
    locale = resolve_request_locale(request)
    user = auth_service.authenticate_user(db, payload)
    raw_session, raw_csrf, db_session = auth_service.create_session(
        db,
        user=user,
        settings=settings,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    _set_auth_cookies(response, raw_session=raw_session, raw_csrf=raw_csrf, settings=settings)
    return AuthSessionResponse(
        message=translate("auth.logged_in", locale),
        user=UserResponse.model_validate(user),
        csrf_token=raw_csrf,
        expires_at=db_session.expires_at,
    )


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Sign out and revoke current session",
)
def logout(
    request: Request,
    response: Response,
    session_and_user: tuple[UserSession, User] = Depends(get_current_session_and_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> MessageResponse:
    locale = resolve_request_locale(request)
    db_session, user = session_and_user
    auth_service.revoke_session(db, db_session, actor_id=user.id)
    _clear_auth_cookies(response, settings)
    return MessageResponse(message=translate("auth.logged_out", locale))


@router.get("/me", response_model=UserResponse, summary="Get authenticated user profile")
def get_me(user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse.model_validate(user)


@router.patch("/me", response_model=UserResponse, summary="Update personal profile")
def update_me(
    payload: UpdateProfileRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    updated = auth_service.update_profile(db, user, payload)
    return UserResponse.model_validate(updated)


@router.post(
    "/change-password",
    response_model=MessageResponse,
    summary="Change password and revoke other active sessions",
    dependencies=[Depends(enforce_auth_rate_limit)],
)
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    session_and_user: tuple[UserSession, User] = Depends(get_current_session_and_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    locale = resolve_request_locale(request)
    db_session, user = session_and_user
    auth_service.change_password(db, user, db_session, payload)
    return MessageResponse(message=translate("auth.password_changed", locale))
