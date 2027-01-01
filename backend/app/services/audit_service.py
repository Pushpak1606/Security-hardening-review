"""Security audit logging service."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.core.logging import get_logger, request_id_ctx, sanitize_log_data
from app.models.entities import AuditLog

logger = get_logger("hotelshield.audit")


def record_audit_event(
    db: Session,
    *,
    action: str,
    resource_type: str,
    outcome: str,
    actor_id: int | None = None,
    resource_id: str | int | None = None,
    details: dict[str, Any] | None = None,
    commit: bool = True,
) -> AuditLog:
    """Persist a sanitized security audit log entry and emit a structured log line."""
    req_id = request_id_ctx.get()
    safe_details = sanitize_log_data(details) if details else None

    entry = AuditLog(
        actor_id=actor_id,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id is not None else None,
        outcome=outcome,
        request_id=req_id,
        details=safe_details,
    )
    db.add(entry)
    if commit:
        db.commit()
        db.refresh(entry)
    else:
        db.flush()

    logger.info(
        f"AUDIT {action} ({outcome})",
        extra={
            "extra_data": {
                "audit_action": action,
                "resource_type": resource_type,
                "resource_id": entry.resource_id,
                "actor_id": actor_id,
                "outcome": outcome,
            }
        },
    )
    return entry
