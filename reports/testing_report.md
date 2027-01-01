# HotelShield — Automated Testing & Verification Report

**Test Date:** 1 January 2027 (IST)
**Environment:** Windows 11, PowerShell 5.1, Python 3.12.14, Node.js v26.5.0

---

## 1. Summary Results (Post-Remediation)

| Suite | Tool | Passed | Failed | Skipped | Warnings | Exit Code |
| --- | --- | --- | --- | --- | --- | --- |
| Backend API, Security & Concurrency | `pytest 8.3.5` | **22** | **0** | **0** | 4 deprecation warnings | `0` |
| Backend Lint | `ruff 0.11.6` | **All checks passed** | **0** | — | — | `0` |
| Frontend Unit, UI & i18n | `vitest 5.1.2` | **6** | **0** | **0** | 0 | `0` |
| Frontend Type Check | `tsc --noEmit` | **Passed** | **0** | — | — | `0` |
| Frontend Lint | `eslint` | **Passed** | **0** | — | 2 fast-refresh warnings | `0` |
| Frontend Production Build | `vite build` | **Passed** | **0** | — | 2 benign Zod annotation warnings + chunk size notice | `0` |

*Note: Code coverage percentages were not measured and are intentionally omitted rather than fabricated.*

---

## 2. Backend Pytest Suite (22 Tests)

Database isolation: Each test fixture creates a fresh temporary SQLite WAL database with foreign keys enabled and seeds fictional Royal Heritage Hotels properties and test accounts.

### `tests/test_auth_and_security.py` (10 passed)
- `test_register_customer_hashes_password_and_hides_hash`
- `test_register_rejects_client_role_escalation`
- `test_register_duplicate_email_returns_conflict`
- `test_invalid_login_returns_safe_message`
- `test_logout_revokes_session_server_side`
- `test_expired_session_is_rejected`
- `test_csrf_required_for_state_changing_authenticated_requests`
- `test_auth_rate_limit_triggers_429`
- `test_security_headers_present_and_secrets_redacted`
- `test_production_settings_reject_insecure_defaults`

### `tests/test_authorization.py` (4 passed)
- `test_unauthenticated_requests_are_rejected`
- `test_customer_cannot_access_admin_endpoints`
- `test_customer_cannot_view_or_cancel_another_customers_booking`
- `test_admin_can_manage_hotels_rooms_and_view_metrics`

### `tests/test_bookings.py` (5 passed)
- `test_valid_booking_and_server_side_price_calculation`
- `test_client_cannot_tamper_with_booking_price`
- `test_invalid_dates_and_capacity_are_rejected`
- `test_overlapping_booking_prevented_and_cancellation_frees_room`
- `test_concurrent_bookings_prevent_double_booking` *(5 parallel threads: verified exactly 1× `201`, 4× `409`)*

### `tests/test_localization_and_health.py` (3 passed)
- `test_backend_locales_have_full_key_parity`
- `test_localized_error_responses_via_accept_language`
- `test_health_probes_and_locale_endpoint`

---

## 3. Frontend Vitest Suite (6 Tests)

File: `frontend/src/__tests__/HotelShield.test.tsx`
- Translation key parity across `en.json`, `hi.json`, `gu.json`
- Login form renders & validates required email
- Registration validates password complexity policy
- Room listings load and display API data
- Non-admin customer blocked from `AdminLayout`
- Live language switcher updates UI across EN, HI, and GU

---

## 4. Historical Failure Fixed During Verification

Initial Pytest run produced **5 failed, 17 passed** due to raw SQLite `ROLLBACK` / `BEGIN IMMEDIATE` inside SQLAlchemy's implicit transaction handling (`F-05`). Fixed in `backend/app/services/booking_service.py` and re-verified to **22 passed, 0 failed**.

---

## 5. Unverified Runtime Checks

- Live PostgreSQL 16 migration & `btree_gist` exclusion constraint test (requires Docker Desktop daemon or GitHub Actions CI service container).
- Docker container image builds (`backend/Dockerfile`, `frontend/Dockerfile`) — daemon was stopped locally during verification.
- End-to-end live browser automation (Playwright not yet configured).
