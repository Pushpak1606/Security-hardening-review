# HotelShield — Assignment Submission & Acceptance Checklist

Status legend:
- **PASSED** — Implemented and directly verified with evidence in this session.
- **UNVERIFIED** — Implemented / configured, awaiting external runtime (e.g., Docker Desktop, GitHub push, cloud host).
- **INCOMPLETE** — Partially satisfied due to missing baseline input or scope limitation.
- **FAILED** — Attempted and currently failing.

| # | Requirement | Status | Supporting Evidence / Notes |
| --- | --- | --- | --- |
| 1 | Application starts & backend routes load | **PASSED** | FastAPI imports cleanly with 34 routes; Vite dev & prod build succeed |
| 2 | Frontend connects to backend | **PASSED** | Typed API client (`frontend/src/services/api.ts`) with Vite/nginx proxy rules & `credentials: 'include'` |
| 3 | PostgreSQL integration & migration | **UNVERIFIED** | ORM models, Alembic `0001_initial_schema.py` (incl. `btree_gist` exclusion guard), and `docker-compose.yml` complete; SQLite migration verified locally; live PostgreSQL 16 run awaits Docker Desktop / CI |
| 4 | Registration & login work | **PASSED** | Verified in `tests/test_auth_and_security.py` & frontend `HotelShield.test.tsx` |
| 5 | Customer permissions & ownership enforced | **PASSED** | Verified in `tests/test_authorization.py` (`403` on cross-customer booking read/cancel) |
| 6 | Administrator permissions enforced | **PASSED** | Verified in `tests/test_authorization.py` & `AdminLayout` test |
| 7 | Room search & filters work | **PASSED** | `/api/v1/rooms` & `ListingsPage` tested with filters & sort |
| 8 | Room booking & server-side pricing work | **PASSED** | Verified in `tests/test_bookings.py` (`Decimal` pricing, rejects client `total_amount`) |
| 9 | Double booking is prevented | **PASSED** | 5-thread concurrent stress test passed: 1× `201`, 4× `409` |
| 10 | Booking cancellation frees availability | **PASSED** | Verified in `tests/test_bookings.py::test_overlapping_booking_prevented_and_cancellation_frees_room` |
| 11 | English localization works | **PASSED** | Frontend & backend `en.json` catalogs verified |
| 12 | Hindi localization works | **PASSED** | Frontend & backend `hi.json` catalogs + live switch test passed |
| 13 | Gujarati localization works | **PASSED** | Frontend & backend `gu.json` catalogs + live switch test passed |
| 14 | Sensitive configuration protected | **PASSED** | `.env.example`, `.gitignore`, fail-fast prod checks tested in `test_production_settings_reject_insecure_defaults` |
| 15 | OWASP Top 10 defensive controls | **PASSED** | Mapped in `docs/security_controls.md` and covered by automated tests |
| 16 | Genuine security findings documented | **PASSED** | Real `pip-audit` & `npm audit` findings documented in `reports/security_findings_report.md` |
| 17 | Five verified app fixes w/ tests | **INCOMPLETE** | No pre-existing vulnerable baseline app was supplied (workspace was empty). Remediated genuine dependency advisories + documented preventive controls honestly without fabricating bugs |
| 18 | Dependency audit before remediation | **PASSED** | `reports/dependencies/backend_before.json` & `frontend_before.json` saved unmodified |
| 19 | Dependency audit after remediation | **PASSED** | `reports/dependencies/backend_after.json` (0 vulns) & `frontend_after.json` saved |
| 20 | Automated tests executed | **PASSED** | 22/22 backend Pytest + 6/6 frontend Vitest passed (see `reports/testing_report.md`) |
| 21 | Docker configuration prepared | **UNVERIFIED** | Multi-stage non-root Dockerfiles, `nginx.conf`, Compose files written; daemon stopped locally |
| 22 | CI pipeline prepared | **UNVERIFIED** | `.github/workflows/ci.yml` & `.github/dependabot.yml` ready; no GitHub push executed |
| 23 | Monitoring implemented | **PASSED** | `/health/live`, `/health/ready`, admin `/api/v1/admin/metrics`, JSON logs with `X-Request-ID` & redaction |
| 24 | Rollback plan documented | **PASSED** | `docs/rollback_plan.md` separates app rollback from DB restoration |
| 25 | Deployment readiness documented | **PASSED** | `docs/deployment_guide.md` complete (no live URL fabricated) |
| 26 | README complete | **PASSED** | `README.md` with setup, PowerShell commands, architecture, security, testing |
| 27 | Demo script prepared | **PASSED** | `docs/demo_script.md` (5-minute timeline; video not recorded) |
| 28 | Retrospective prepared | **PASSED** | `docs/retrospective.md` grounded in actual session work |
| 29 | Submission checklist complete | **PASSED** | This document |
