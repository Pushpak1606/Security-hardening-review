"""Public lightweight liveness and readiness probes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.i18n import resolve_request_locale, translate
from app.core.logging import get_logger
from app.core.security import utc_now
from app.database.session import get_db
from app.schemas.schemas import HealthResponse

router = APIRouter(prefix="/health", tags=["Health"])
logger = get_logger("hotelshield.health")


@router.get("/live", response_model=HealthResponse, summary="Liveness probe")
def health_live(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    """Confirm the application process is running (no internal infra details exposed)."""
    locale = resolve_request_locale(request)
    return HealthResponse(
        status="ok",
        message=translate("health.live", locale),
        timestamp=utc_now(),
        version=settings.app_version,
    )


@router.get("/ready", response_model=HealthResponse, summary="Readiness probe")
def health_ready(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> JSONResponse:
    """Confirm database connectivity before accepting traffic."""
    locale = resolve_request_locale(request)
    try:
        db.execute(text("SELECT 1"))
        payload = HealthResponse(
            status="ready",
            message=translate("health.ready", locale),
            timestamp=utc_now(),
            version=settings.app_version,
            database="connected",
        )
        return JSONResponse(status_code=status.HTTP_200_OK, content=payload.model_dump(mode="json"))
    except Exception:
        logger.error("Readiness database check failed")
        payload = HealthResponse(
            status="not_ready",
            message=translate("health.not_ready", locale),
            timestamp=utc_now(),
            version=settings.app_version,
            database="unavailable",
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload.model_dump(mode="json"),
        )
