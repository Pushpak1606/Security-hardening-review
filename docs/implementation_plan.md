# HotelShield — Implementation Plan

**Assignment:** Security Hardening Review — Hospitality (Stage 4 — Capstone & Delivery)
**Client:** Royal Heritage Hotels (fictional heritage hotel group)
**Deadline:** 29 January 2027
**Plan Created:** 1 January 2027
**Workspace Status:** Empty workspace initialized as a greenfield secure demonstration application

> [!NOTE]
> Because the workspace was initially empty, **HotelShield** is built as a **greenfield demonstration application** with secure defaults from day one. No vulnerabilities are intentionally introduced to manufacture findings. Preventive controls, genuine dependency audit results, and verified security remediations (where applicable) are strictly distinguished throughout all reports.

---

## 1. Environment Findings

Inspected on Windows 11 (PowerShell 5.1):

| Tool | Status | Version |
| --- | --- | --- |
| Python (system default) | Available | 3.14.6 |
| Python 3.12 (Astral/uv) | Available | 3.12.14 (selected for backend `.venv`) |
| `uv` | Available | 0.12.5 |
| Node.js | Available | v26.5.0 |
| npm | Available | 11.17.0 |
| Docker CLI / Compose | Installed (daemon currently stopped) | 29.10.2 / v5.8.1 |
| Git | Available (workspace not yet initialized) | 2.55.0 |
| `psql` CLI | Not installed locally | Use Docker Compose PostgreSQL service |

---

## 2. Architecture Overview

Clean monorepo structure:

```text
hotelshield/ (workspace root)
├── backend/                # FastAPI, SQLAlchemy 2.x, Alembic, Pydantic v2, Argon2id
│   ├── app/
│   │   ├── api/            # Versioned REST routers (/api/v1/*) + /health/*
│   │   ├── core/           # Settings, security (Argon2id, sessions, CSRF), logging, exceptions, i18n, rate limiter
│   │   ├── database/       # Engine, session factory, Base, development seed script
│   │   ├── locales/        # en.json, hi.json, gu.json
│   │   ├── middleware/     # Request ID, security headers, access logging & metrics
│   │   ├── models/         # SQLAlchemy ORM models
│   │   ├── repositories/   # Data access helpers
│   │   ├── schemas/        # Strict Pydantic request/response schemas
│   │   ├── services/       # Business logic (auth, hotels, rooms, bookings, admin, audit)
│   │   └── main.py         # Application factory
│   ├── migrations/         # Alembic migration scripts
│   ├── tests/              # Pytest automated security, booking, API, and i18n tests
│   ├── requirements.txt    # Runtime dependencies
│   ├── requirements-dev.txt# Test, lint, and audit dependencies
│   ├── Dockerfile          # Production non-root container
│   └── .dockerignore
├── frontend/               # React, TypeScript, Vite, Tailwind CSS, TanStack Query, RHF, Zod, i18next, Recharts
│   ├── public/images/      # Local high-resolution generated heritage hotel photography
│   ├── src/
│   │   ├── components/     # UI primitives, layout chrome, booking widgets, charts, dialogs
│   │   ├── layouts/        # Public layout & Admin sidebar layout
│   │   ├── locales/        # en.json, hi.json, gu.json
│   │   ├── pages/          # Home, Listings, Room Details, Auth, Customer Dashboard, Admin Dashboard
│   │   ├── services/       # Typed API client with credentials & CSRF handling
│   │   ├── hooks/          # Auth, query, toast, and locale hooks
│   │   ├── types/          # Shared TypeScript interfaces
│   │   ├── utils/          # INR currency, IST dates, validation helpers
│   │   └── __tests__/      # Vitest + React Testing Library tests
│   ├── Dockerfile          # Multi-stage build with unprivileged nginx
│   └── nginx.conf          # SPA routing, security headers, API proxy config
├── docs/                   # Architecture, DB, security, API, i18n, deploy, monitoring, rollback, demo, retro, learning
├── reports/                # Security findings, testing report, and before/after dependency audits
├── scripts/                # PowerShell helper scripts for setup, tests, audits, and local verification
├── .github/workflows/      # GitHub Actions CI pipeline
├── docker-compose.yml      # Local full-stack orchestration (PostgreSQL 16 + backend + frontend)
├── docker-compose.prod.yml # Production configuration example
├── .env.example            # Safe environment variable template (no real secrets)
├── .gitignore
└── README.md
```

---

## 3. Key Technical Decisions

1. **Authentication & Session Management**: Opaque cryptographically random session tokens (`secrets.token_urlsafe(32)`) stored **only as SHA-256 hashes** in the `user_sessions` table, delivered via `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies. No long-lived credentials in `localStorage`.
2. **CSRF Protection**: Double-submit CSRF pattern using a readable cookie paired with a server-side hash check and mandatory `X-CSRF-Token` header on all state-changing cookie-authenticated requests.
3. **Password Hashing**: `argon2-cffi` (Argon2id) with OWASP-recommended parameters. Minimum password strength policy validated on both frontend (Zod) and backend (Pydantic).
4. **Authorization**: Centralized FastAPI dependencies (`get_current_user`, `require_roles`) enforcing server-side RBAC and strict resource ownership checks on every protected route.
5. **Double-Booking Prevention**: Transactional overlap verification inside database transactions using `SELECT ... FOR UPDATE` on PostgreSQL (plus a PostgreSQL `EXCLUDE USING gist` constraint in Alembic migrations) and serialized transaction locking on SQLite during automated local tests.
6. **Monetary Integrity**: `Numeric(12, 2)` columns and Python `Decimal` arithmetic exclusively; totals are always computed server-side from authoritative room rates and date spans.
7. **Database Strategy**: SQLAlchemy 2.x + Alembic supporting PostgreSQL 16 (`psycopg[binary]`) for production and Docker Compose, and isolated SQLite databases for local Pytest runs when a PostgreSQL server is unavailable.
8. **Localization (EN / HI / GU)**: Day-one centralized JSON catalogs in both `backend/app/locales/` and `frontend/src/locales/` with English fallback, Unicode Devanagari/Gujarati font stacks, INR currency formatting, and `Asia/Kolkata` date display. Automated tests verify 100% key parity across all three languages.
9. **Observability**: Correlation ID middleware (`X-Request-ID`), JSON structured logging with sensitive-field redaction, `/health/live`, `/health/ready`, and admin-only process-local metrics endpoint (`/api/v1/admin/metrics`).
10. **Honest Reporting**: Because no pre-existing vulnerable codebase was provided, we distinguish preventive security controls from verified remediations and record genuine dependency audit outputs (`pip-audit` and `npm audit`) before and after any updates.

---

## 4. Implementation Phases

| Phase | Scope | Verification |
| --- | --- | --- |
| 1 | Workspace inspection and implementation plan | Tool version check, `docs/implementation_plan.md` |
| 2 | Project scaffold, `.env.example`, `.gitignore`, DB models, Alembic, locales (`en`/`hi`/`gu`) | Migration check, locale JSON validity |
| 3 | Backend core (config, Argon2id, sessions, CSRF, rate limit, logging, errors) & Auth APIs | Auth unit tests |
| 4 | Hotel, Room, Availability, Booking, Admin, Audit, and Health APIs + seed script | Smoke test & booking concurrency check |
| 5 | Frontend design system, local photography, public pages (Home, Listings, Room Details, Auth) | Vite build & TypeScript check |
| 6 | Customer Dashboard & Admin Dashboard (Recharts analytics, CRUD, audit logs, health summary) | End-to-end UI flow check |
| 7 | Security hardening review, dependency audits (`before`), targeted remediations, dependency audits (`after`) | Saved raw JSON reports |
| 8 | Complete Pytest & Vitest suites + test report | Actual pass/fail/skip counts recorded |
| 9 | Dockerfiles, Compose files, `.github/workflows/ci.yml`, production config example | Compose syntax/config validation |
| 10 | Monitoring guide, rollback plan, deployment guide | Documentation cross-check |
| 11 | All remaining docs (`README.md`, `docs/*`, `reports/*`, demo script, retrospective, learning guide) | Sync check against actual code |
| 12 | Final acceptance checklist, PowerShell runbook, daily internship report | Verified evidence per item |

---

## 5. Assignment Requirements Traceability

| Requirement | Approach | Notes |
| --- | --- | --- |
| OWASP Top 10 alignment | Controls mapped across A01–A10 | Documented in `docs/security_controls.md` |
| Security findings report | `reports/security_findings_report.md` | Real audit advisories + honest distinction of preventive controls |
| 5+ genuine documented issues with tests | Dependent on real advisories / baseline app | Shortfall honestly noted if no pre-existing vulnerable baseline exists |
| Dependency scans before/after | `pip-audit` & `npm audit` JSON reports | Saved in `reports/dependencies/` |
| CI pipeline | `.github/workflows/ci.yml` | Prepared & documented; live run requires GitHub push |
| Secure config & secrets | Pydantic Settings + fail-fast prod checks + `.env.example` | No real secrets committed |
| Production deployment prep | `docker-compose.prod.yml`, `docs/deployment_guide.md` | No live URL fabricated |
| Monitoring | `/health/live`, `/health/ready`, admin metrics, JSON logs | Process-local metrics documented |
| Rollback plan | `docs/rollback_plan.md` | App rollback vs. DB restore separated |
| 5-minute demo script | `docs/demo_script.md` | Strictly reflects implemented features |
| Project retrospective | `docs/retrospective.md` | Grounded in actual build |
| EN/HI/GU localization | Day-one frontend + backend JSON catalogs | Zero hard-coded UI strings |
