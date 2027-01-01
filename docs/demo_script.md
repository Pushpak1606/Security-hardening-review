# HotelShield — Five-Minute Demonstration Script

> [!NOTE]
> This is a **prepared presentation script** based exclusively on implemented features. No video has been recorded yet.

## Pre-Demo Preparation Checklist

- [ ] Start backend (`uvicorn app.main:app --reload`) and frontend (`npm run dev`).
- [ ] Ensure database is migrated and seeded with fictional Royal Heritage Hotels properties.
- [ ] Prepare two browser windows (or profiles): one normal (guest) and one incognito (admin).
- [ ] Open VS Code / terminal tabs showing:
  - `reports/security_findings_report.md`
  - `reports/dependencies/dependency_comparison.md`
  - `reports/testing_report.md`
  - `.github/workflows/ci.yml`
- [ ] Test language switcher (`EN` → `हिन्दी` → `ગુજરાતી`) once before recording.

---

## Timeline & Script

### 00:00–00:30 · Introduction & Business Problem
- **On screen:** Home page hero (`http://localhost:5173`) showing *Royal Heritage Hotels — HotelShield*.
- **Say:** "Hello! I'm presenting **HotelShield**, my Stage 4 Security Hardening Review capstone for a fictional heritage hotel group called **Royal Heritage Hotels**, spanning six Indian cities — Udaipur, Jaipur, Jodhpur, Ahmedabad, Mumbai, and Pune. My goal was to demonstrate secure full-stack engineering aligned with the OWASP Top 10, automated testing, dependency auditing, monitoring, CI/CD, and English/Hindi/Gujarati localization from day one."

### 00:30–01:15 · Hotel Browsing, Availability & Booking
- **On screen:** Select destination (Udaipur), check-in/out dates, 2 guests → click **Search Availability** → open **Aravalli Lakeview Suite** → show INR breakdown (12% GST) → confirm Pay-at-Hotel booking.
- **Say:** "Guests can browse heritage properties, filter by city, room category, capacity, price, and date availability. Prices are calculated strictly on the server using Python `Decimal` arithmetic — clients can never tamper with the total. Booking creation runs inside a transaction with row-level locking on PostgreSQL and a `btree_gist` exclusion constraint so double bookings are prevented even under concurrent requests."

### 01:15–02:00 · Customer & Administrator Dashboards
- **On screen:** Open `/dashboard` (show upcoming booking with `RHH-*` reference, detail modal, profile & password tabs). Switch to admin browser → `/admin` (show live KPI cards, Recharts status bar chart, Rooms/Hotels management, and Audit Logs).
- **Say:** "Customers see only their own reservations, can cancel eligible stays to release inventory immediately, and update their profile or password — which revokes other active sessions. Administrators use a separate sidebar console backed by live database statistics, a Recharts status distribution chart, hotel and room CRUD, reservation status controls, and a sanitized security audit trail."

### 02:00–03:00 · Security Controls & Verified Remediations
- **On screen:** Show `reports/security_findings_report.md` and `backend/app/api/deps.py` + `backend/app/core/security.py`.
- **Say:** "Let me highlight how we stayed strictly honest about findings. Because the workspace began empty, we built preventive OWASP Top 10 controls from day one instead of planting fake bugs: Argon2id password hashing, opaque HttpOnly sessions storing only SHA-256 hashes, double-submit CSRF tokens, server-side RBAC, auth rate limiting, fail-fast production config validation, security headers, and redacted structured JSON logging. On top of that, our real dependency scans uncovered genuine CVEs in `python-dotenv`, `starlette`, `zod`, `i18next`, `jsdom`, and `vitest` — and we remediated them."

### 03:00–03:45 · Automated Tests & Dependency Audit Comparison
- **On screen:** Show `reports/testing_report.md` and `reports/dependencies/dependency_comparison.md`.
- **Say:** "We ran both Pytest and Vitest — covering authentication, role authorization, CSRF rejection, rate limiting, server-side pricing, concurrent double-booking prevention, log redaction, and EN/HI/GU key parity. Here are the real `pip-audit` and `npm audit` comparisons before and after remediation, preserving the exact original JSON reports."

### 03:45–04:20 · English, Hindi & Gujarati Localization
- **On screen:** Switch language selector live on Home / Listings / Login page: `EN` → `हिन्दी` → `ગુજરાતી`.
- **Say:** "Localization is mandatory in this assignment and built from day one using centralized JSON catalogs on both frontend (`react-i18next`) and backend (`Accept-Language`). Every UI label, status badge, validation message, and API error translates cleanly with Indian INR currency grouping and IST dates. Automated tests guarantee 100% key parity across all three languages."

### 04:20–04:45 · CI Pipeline, Monitoring & Deployment Prep
- **On screen:** Briefly display `.github/workflows/ci.yml`, `/admin/health` page, and `docs/rollback_plan.md`.
- **Say:** "For operations, we prepared a GitHub Actions CI pipeline covering Ruff, ESLint, TypeScript, dependency audits, PostgreSQL 16 migrations, Pytest, Vitest, production builds, and Docker image builds. We implemented `/health/live`, `/health/ready`, and protected process-local metrics alongside multi-stage non-root Dockerfiles and a non-destructive rollback plan separating application rollback from database restore."

### 04:45–05:00 · Conclusion & Key Learnings
- **On screen:** Return to Home page / `README.md`.
- **Say:** "Building HotelShield showed how security, correctness, and usability reinforce each other when treated as design defaults rather than afterthoughts. All source code, real audit outputs, tests, and documentation are ready for review. Thank you!"
