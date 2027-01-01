"""Centralized application exceptions and FastAPI error handlers."""

from __future__ import annotations

from typing import Any

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.i18n import resolve_request_locale, translate
from app.core.logging import get_logger, request_id_ctx

logger = get_logger("hotelshield.errors")


class AppError(Exception):
    """Domain-level exception carrying a localization key and safe metadata."""

    def __init__(
        self,
        message_key: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        error_code: str = "bad_request",
        params: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message_key)
        self.message_key = message_key
        self.status_code = status_code
        self.error_code = error_code
        self.params = params or {}
        self.headers = headers or {}


def _error_payload(
    *,
    error_code: str,
    message: str,
    request_id: str,
    details: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    body: dict[str, Any] = {
        "error": {
            "code": error_code,
            "message": message,
            "request_id": request_id,
        }
    }
    if details:
        body["error"]["details"] = details
    return body


def register_exception_handlers(app: FastAPI) -> None:
    """Attach safe, localized exception handlers that never leak internals."""

    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        locale = resolve_request_locale(request)
        req_id = request_id_ctx.get()
        message = translate(exc.message_key, locale, **exc.params)
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(error_code=exc.error_code, message=message, request_id=req_id),
            headers=exc.headers,
        )

    @app.exception_handler(HTTPException)
    async def handle_http_error(request: Request, exc: HTTPException) -> JSONResponse:
        locale = resolve_request_locale(request)
        req_id = request_id_ctx.get()
        key_map = {
            401: "error.unauthorized",
            403: "error.forbidden",
            404: "error.not_found",
            409: "error.conflict",
            429: "error.rate_limited",
        }
        message = translate(key_map.get(exc.status_code, "error.bad_request"), locale)
        return JSONResponse(
            status_code=exc.status_code,
            content=_error_payload(
                error_code=f"http_{exc.status_code}",
                message=message,
                request_id=req_id,
            ),
            headers=exc.headers if isinstance(exc.headers, dict) else None,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        locale = resolve_request_locale(request)
        req_id = request_id_ctx.get()
        safe_details: list[dict[str, str]] = []
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", []) if part != "body")
            # Do not echo raw user input values back in validation errors
            safe_details.append({"field": loc or "request", "message": str(err.get("msg", "Invalid value"))})
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=_error_payload(
                error_code="validation_error",
                message=translate("error.validation", locale),
                request_id=req_id,
                details=safe_details,
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        locale = resolve_request_locale(request)
        req_id = request_id_ctx.get()
        logger.error(
            "Unhandled server exception",
            exc_info=exc,
            extra={"extra_data": {"path": request.url.path, "method": request.method}},
        )
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_error_payload(
                error_code="internal_error",
                message=translate("error.internal", locale, request_id=req_id),
                request_id=req_id,
            ),
        )
