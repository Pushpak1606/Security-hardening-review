# HotelShield — Monitoring & Incident Response Guide

## 1. Health & Operational Endpoints

| Endpoint | Access | Purpose | Exposes Internals? |
| --- | --- | --- | --- |
| `GET /health/live` | Public | Container/orchestrator liveness check | No (`status`, `version`, `timestamp`) |
| `GET /health/ready` | Public | Runs `SELECT 1` to confirm DB readiness (`200` or `503`) | No connection strings or stack traces |
| `GET /api/v1/admin/metrics` | `ADMIN` only | Uptime, request count, error rate, average latency, HTTP status buckets, DB health | Protected behind RBAC |
| `GET /api/v1/admin/audit-logs` | `ADMIN` only | Recent persisted security & business audit events | Sanitized details only |

> [!NOTE]
> Metrics returned by `/api/v1/admin/metrics` are **process-local** (stored in memory per Uvicorn worker process). In multi-worker or multi-replica deployments, export metrics to Prometheus / OpenTelemetry or your cloud provider's metrics backend.

## 2. Structured Logging & Correlation

Every log line written to `stdout` is single-line JSON:

```json
{
  "timestamp": "2027-01-01T07:32:10.123456+00:00",
  "level": "INFO",
  "logger": "hotelshield.http",
  "message": "HTTP request completed",
  "request_id": "a41c92f8b0d347b19e84c52a1b34c567",
  "method": "POST",
  "path": "/api/v1/bookings",
  "status_code": 201,
  "duration_ms": 18.42
}
```

- Every HTTP response includes `X-Request-ID` matching the server log entries.
- Sensitive fields (`password`, `password_hash`, `token`, `session_token`, `csrf_token`, `authorization`, `cookie`, `secret_key`, `database_url`, `x-csrf-token`) are automatically redacted to `[REDACTED]`.

## 3. Recommended Alerts

- `/health/ready` returns non-200 for ≥ 2 consecutive checks.
- 5xx error rate exceeds 2% over 5 minutes.
- Spike in `auth.login` `FAILURE` or `security.csrf_rejected` / `authz.*_denied` audit events.
- Average API latency rises above 500 ms sustained.

## 4. Basic Incident-Response Playbook

1. **Triage:** Check `/health/ready` and Admin Console → System Health.
2. **Correlate:** Obtain `request_id` from user error banner or response header `X-Request-ID`, then filter JSON logs by that ID.
3. **Contain:** Revoke suspicious sessions (or rotate `SECRET_KEY` and truncate `user_sessions` if credential compromise is suspected), disable affected accounts (`is_active=false`), or roll back per `docs/rollback_plan.md`.
4. **Recover & Document:** Restore normal operation, verify bookings consistency, and record root cause, timeline, and preventive action.
