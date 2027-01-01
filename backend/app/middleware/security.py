"""Request correlation ID, security headers, access logging, and metrics middleware."""

from __future__ import annotations

import re
import time
import uuid
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import Settings
from app.core.logging import get_logger, request_id_ctx
from app.core.rate_limit import metrics

logger = get_logger("hotelshield.http")

_SAFE_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._-]{8,64}$")


class SecurityAndObservabilityMiddleware(BaseHTTPMiddleware):
    """Attach correlation IDs, security headers, structured logs, and metrics."""

    def __init__(self, app: object, settings: Settings) -> None:
        super().__init__(app)  # type: ignore[arg-type]
        self.settings = settings

    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        incoming_id = request.headers.get("x-request-id", "")
        request_id = incoming_id if _SAFE_REQUEST_ID_RE.match(incoming_id) else uuid.uuid4().hex
        token = request_id_ctx.set(request_id)
        start = time.perf_counter()

        try:
            response = await call_next(request)
        finally:
            duration_ms = round((time.perf_counter() - start) * 1000, 2)
            request_id_ctx.reset(token)

        # Record metrics (exclude health probe noise from inflating API error rates if preferred)
        metrics.record(response.status_code, duration_ms)

        # Correlation & defensive HTTP security headers
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"

        # Relax CSP only on interactive Swagger UI routes when docs are enabled
        is_docs_route = request.url.path in ("/docs", "/redoc", "/openapi.json")
        if not is_docs_route:
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"

        if self.settings.is_production or self.settings.cookie_secure:
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        # Prevent caching of authenticated / sensitive API responses
        if request.url.path.startswith("/api/v1/auth") or request.url.path.startswith("/api/v1/bookings") or request.url.path.startswith("/api/v1/admin"):
            response.headers["Cache-Control"] = "no-store"

        # Structured access log (never logs headers, cookies, or bodies)
        if not request.url.path.startswith("/health/"):
            logger.info(
                "HTTP request completed",
                extra={
                    "extra_data": {
                        "method": request.method,
                        "path": request.url.path,
                        "status_code": response.status_code,
                        "duration_ms": duration_ms,
                    }
                },
            )
        return response
