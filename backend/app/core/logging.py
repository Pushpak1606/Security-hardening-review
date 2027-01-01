"""Structured JSON logging with sensitive-field redaction and request correlation IDs."""

from __future__ import annotations

import contextvars
import json
import logging
import sys
from datetime import UTC, datetime
from typing import Any

request_id_ctx: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

_REDACTED_KEYS = frozenset(
    {
        "password",
        "password_hash",
        "current_password",
        "new_password",
        "confirm_password",
        "token",
        "session_token",
        "csrf_token",
        "authorization",
        "cookie",
        "set-cookie",
        "secret",
        "secret_key",
        "database_url",
        "api_key",
        "x-csrf-token",
    }
)


def sanitize_log_data(data: Any) -> Any:
    """Recursively redact sensitive keys from dictionaries and lists."""
    if isinstance(data, dict):
        sanitized: dict[str, Any] = {}
        for key, value in data.items():
            if str(key).lower() in _REDACTED_KEYS:
                sanitized[key] = "[REDACTED]"
            else:
                sanitized[key] = sanitize_log_data(value)
        return sanitized
    if isinstance(data, list):
        return [sanitize_log_data(item) for item in data]
    return data


class JsonFormatter(logging.Formatter):
    """Compact structured JSON log formatter safe for log aggregation."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": request_id_ctx.get(),
        }
        extra = getattr(record, "extra_data", None)
        if isinstance(extra, dict):
            payload.update(sanitize_log_data(extra))
        if record.exc_info:
            payload["exception_type"] = record.exc_info[0].__name__ if record.exc_info[0] else "Error"
        return json.dumps(payload, ensure_ascii=False, default=str)


def configure_logging(level: str = "INFO") -> None:
    """Configure root and application loggers to emit structured JSON logs."""
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())

    root = logging.getLogger()
    root.handlers.clear()
    root.addHandler(handler)
    root.setLevel(getattr(logging, level.upper(), logging.INFO))

    for noisy in ("uvicorn.access", "sqlalchemy.engine"):
        logging.getLogger(noisy).setLevel(logging.WARNING)


def get_logger(name: str = "hotelshield") -> logging.Logger:
    return logging.getLogger(name)
