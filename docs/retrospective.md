# HotelShield — Project Retrospective

## 1. Project Objective

Deliver a secure, demonstrable, multilingual (English, Hindi, Gujarati) hotel reservation and management platform (**HotelShield** for the fictional brand **Royal Heritage Hotels**) fulfilling the Stage 4 Security Hardening Review — Hospitality capstone requirements.

## 2. What Went Well

- **Security-by-Default Architecture:** Building a greenfield app allowed clean separation of concerns: Argon2id password hashing, opaque SHA-256-hashed server sessions in `HttpOnly` cookies, double-submit CSRF tokens, server-side RBAC, structured JSON logging with secret redaction, and fail-fast production config validation.
- **Genuine Dependency Remediation:** Running `pip-audit` and `npm audit` against real pinned versions surfaced real advisories in `python-dotenv`, `starlette`, `zod`, `i18next`, `jsdom`, and `vitest` — allowing authentic before-and-after remediation backed by automated regression tests.
- **Day-One Localization:** Maintaining parallel JSON catalogs (`en`, `hi`, `gu`) on both frontend and backend with automated key-parity tests prevented hard-coded strings and ensured Devanagari and Gujarati Unicode rendered cleanly alongside INR formatting and IST timestamps.
- **Cohesive Heritage UI:** Custom local architectural photography paired with deep emerald (`#123C32`), antique gold (`#B28A46`), and warm ivory (`#FAF8F3`) produced a refined hospitality experience without relying on fragile external image CDNs.

## 3. Challenges Encountered & How They Were Solved

1. **SQLite Transaction Rollback Error During Concurrent Booking Tests:** Initial `booking_service.py` issued a raw `ROLLBACK` / `BEGIN IMMEDIATE` on SQLite connections, triggering `sqlite3.OperationalError: cannot rollback - no transaction is active` inside SQLAlchemy's implicit transaction handling. Replaced with a clean dialect-aware strategy: a process-local `threading.Lock` on SQLite (making the 5-thread double-booking test pass with 1× `201` and 4× `409`) while retaining `SELECT ... FOR UPDATE` and the `btree_gist` exclusion constraint on PostgreSQL.
2. **PowerShell UTF-16LE Output Redirection for JSON Audit Files:** Using `>` in Windows PowerShell 5.1 wrote `frontend_before.json` with a UTF-16LE BOM that broke Node's `JSON.parse`. Switched to explicit UTF-8 (no BOM) writing via `[System.IO.File]::WriteAllText` in both `scripts/run_audits.ps1` and verification commands.
3. **Docker Desktop Daemon Unavailable Locally:** Docker CLI and Compose v5 are installed, but the Docker Desktop Linux engine was stopped during verification, preventing a live PostgreSQL container run or local container image build. Docker Compose files, Dockerfiles, and CI workflows are authored and ready, and live verification is transparently flagged as unverified.

## 4. Technical Decisions

- Opaque DB-backed sessions instead of stateless JWTs in `localStorage` so logout and password changes can revoke sessions immediately.
- `Decimal` arithmetic (`NUMERIC(12, 2)`) exclusively for INR monetary totals computed server-side.
- Separate `AdminLayout` sidebar console powered by real database aggregates and Recharts.
- In-process rate limiting and metrics documented transparently as process-local (Redis/Prometheus recommended for multi-replica production).

## 5. Remaining Limitations

- **Original Vulnerable Baseline Not Provided:** The workspace started empty, so 5+ pre-existing application vulnerabilities from an older codebase were not present; genuine dependency audit advisories were remediated and documented instead.
- **No Live External Deployment / No GitHub Actions Execution:** No cloud deployment or repository push was performed without authorization.
- **Live PostgreSQL & Docker Runtime Unverified:** Awaiting Docker Desktop startup locally or CI execution in GitHub Actions.
- **Demo Payment Only:** No real payment gateway is integrated.

## 6. Future Enhancements

- Integrate Redis for distributed rate limiting and session caching in multi-replica deployments.
- Add end-to-end Playwright tests covering live browser booking flows against PostgreSQL 16.
- Add automated email confirmation notifications (sandboxed SMTP / Resend) and PDF invoice generation.
- Export Prometheus / OpenTelemetry metrics and trace spans.
- Add password reset via time-limited single-use hashed tokens.

## 7. Key Learning Outcomes

- Practical implementation of OWASP Top 10 defenses across both FastAPI and React.
- Handling concurrency safely in reservation systems (row locking + exclusion constraints).
- Running, interpreting, remediating, and verifying real `pip-audit` and `npm audit` reports.
- Designing accessible multilingual interfaces with Devanagari and Gujarati Unicode support.
- Honesty and precision in security reporting: separating verified findings from preventive controls.
