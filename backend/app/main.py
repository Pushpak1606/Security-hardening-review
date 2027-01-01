"""HotelShield — FastAPI application factory."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, auth, bookings, catalog, health
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, get_logger
from app.database.session import Base, engine
from app.middleware.security import SecurityAndObservabilityMiddleware

logger = get_logger("hotelshield.app")


def create_app(settings_override: Settings | None = None) -> FastAPI:
    settings = settings_override or get_settings()
    configure_logging(settings.log_level)

    docs_enabled = settings.enable_api_docs and not settings.is_production

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        logger.info(
            "Starting HotelShield API",
            extra={
                "extra_data": {
                    "environment": settings.environment,
                    "version": settings.app_version,
                    "docs_enabled": docs_enabled,
                }
            },
        )
        # In development/testing with SQLite, ensure tables exist automatically.
        # Production uses explicit Alembic migrations (`alembic upgrade head`).
        if settings.environment != "production" and settings.is_sqlite:
            Base.metadata.create_all(bind=engine)
        yield
        logger.info("Shutting down HotelShield API")

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Secure hotel reservation and management API for **Royal Heritage Hotels** "
            "(demonstration capstone application built with OWASP Top 10 defensive controls, "
            "Argon2id hashing, opaque HttpOnly sessions, double-submit CSRF protection, "
            "transactional booking integrity, and EN/HI/GU localization)."
        ),
        docs_url="/docs" if docs_enabled else None,
        redoc_url="/redoc" if docs_enabled else None,
        openapi_url="/openapi.json" if docs_enabled else None,
        lifespan=lifespan,
    )

    app.state.settings = settings

    # Explicit CORS allow-list (never wildcard with credentials)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept-Language", "X-CSRF-Token", "X-Request-ID"],
        expose_headers=["X-Request-ID", "Retry-After"],
    )
    app.add_middleware(SecurityAndObservabilityMiddleware, settings=settings)

    register_exception_handlers(app)

    app.include_router(health.router)
    app.include_router(auth.router)
    app.include_router(catalog.router)
    app.include_router(bookings.router)
    app.include_router(admin.router)

    @app.get("/", tags=["Health"], summary="API root metadata")
    def root() -> dict[str, str]:
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "status": "ok",
        }

    return app


app = create_app()
