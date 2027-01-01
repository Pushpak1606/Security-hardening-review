# HotelShield — Royal Heritage Hotels

Secure, multilingual (English, Hindi, Gujarati) hotel reservation and management platform built for the **Stage 4 — Security Hardening Review (Hospitality)** internship capstone.

> **Disclaimer:** **Royal Heritage Hotels** is a fictional heritage hotel group and **HotelShield** is a greenfield demonstration application built with secure defaults from day one. No real payments are processed (bookings use Pay-at-Hotel or Demo Paid status only).

---

## Key Features

- **Customer Experience:** Browse 6 heritage residences across Udaipur, Jaipur, Jodhpur, Ahmedabad, Mumbai, and Pune; filter rooms by city, category, capacity, max INR price, and dates; check live availability & GST breakdown; reserve rooms (Pay-at-Hotel demo); manage & cancel bookings; edit profile & change password.
- **Administrator Console:** Separate sidebar layout backed by live database KPIs, Recharts booking status chart, Hotel & Room CRUD, availability/price updates, reservation status management, searchable security audit logs, and protected operational health metrics.
- **Security Controls (OWASP Top 10 Aligned):** Argon2id password hashing, opaque SHA-256-hashed server sessions in `HttpOnly` cookies, double-submit CSRF protection, server-side RBAC & ownership checks, auth rate limiting, strict Pydantic/Zod validation, server-side `Decimal` pricing, transactional double-booking prevention, redacted JSON logging with `X-Request-ID`, defensive HTTP headers, and fail-fast production config validation.
- **Multilingual Localization (EN / HI / GU):** Complete frontend (`react-i18next`) and backend (`Accept-Language`) catalogs with English fallback, Indian INR currency formatting, `Asia/Kolkata` date/time display, and automated 100% key-parity tests.
- **DevOps & Monitoring:** Multi-stage non-root Dockerfiles, Docker Compose (`db` + `backend` + `frontend`), GitHub Actions CI pipeline, Dependabot config, `/health/live`, `/health/ready`, and non-destructive rollback plan.

---

## Technology Stack

- **Backend:** Python 3.12, FastAPI `0.170.9`, Starlette `1.11.2`, SQLAlchemy `2.0.40`, Alembic `1.15.2`, Pydantic v2, `argon2-cffi`, `psycopg[binary]`, Pytest, HTTPX, Ruff, `pip-audit`
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS, Lucide React, React Router 7, TanStack Query 5, React Hook Form, Zod 4, `react-i18next`, Recharts, Vitest, React Testing Library
- **Infrastructure:** PostgreSQL 16, Docker & Docker Compose, nginx (unprivileged), GitHub Actions

---

## Project Structure

```text
hotelshield/
├── backend/
│   ├── app/
│   │   ├── api/            # auth, catalog, bookings, admin, health, deps
│   │   ├── core/           # config, security, i18n, logging, exceptions, rate_limit
│   │   ├── database/       # session, Base, dev-only seed script
│   │   ├── locales/        # en.json, hi.json, gu.json
│   │   ├── middleware/     # request ID, headers, structured access logs, metrics
│   │   ├── models/         # SQLAlchemy ORM models & constraints
│   │   ├── schemas/        # Strict Pydantic v2 schemas
│   │   ├── services/       # auth, hotel, booking, audit business logic
│   │   └── main.py
│   ├── migrations/         # Alembic migrations (incl. PG btree_gist exclusion guard)
│   ├── tests/              # 22 Pytest automated tests
│   ├── requirements.txt
│   ├── requirements-dev.txt
│   ├── requirements.lock
│   └── Dockerfile
├── frontend/
│   ├── public/images/      # 9 local generated heritage hotel photographs
│   ├── src/
│   │   ├── components/     # UI primitives & LanguageSelector
│   │   ├── hooks/          # AuthContext & ToastContext
│   │   ├── layouts/        # PublicLayout & AdminLayout
│   │   ├── locales/        # en.json, hi.json, gu.json
│   │   ├── pages/          # Home, Listings, RoomDetail, Auth, Dashboard, Admin/*
│   │   ├── services/       # Typed API client (cookies + CSRF + Accept-Language)
│   │   ├── types/
│   │   ├── utils/          # INR currency & IST date formatters
│   │   └── __tests__/      # 6 Vitest tests
│   ├── nginx.conf
│   └── Dockerfile
├── docs/                   # 13 architecture, security, ops, demo & learning docs
├── reports/                # Security findings, testing report, before/after audits
├── scripts/                # setup.ps1, run_tests.ps1, run_audits.ps1
├── .github/                # CI workflow & Dependabot config
├── docker-compose.yml
├── docker-compose.prod.yml
└── .env.example
```

---

## Quick Start (Windows PowerShell)

### 1. Environment Setup

```powershell
Copy-Item .env.example .env
# Edit .env with local passwords and a strong SECRET_KEY
```

### 2. Backend (Python 3.12)

```powershell
uv venv --python 3.12 backend\.venv
uv pip install --python backend\.venv\Scripts\python.exe -r backend\requirements-dev.txt

# Run locally with SQLite for quick dev without PostgreSQL:
Push-Location backend
$env:DATABASE_URL="sqlite:///./hotelshield_dev.db"
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.database.seed
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
Pop-Location
```

*(The seed script refuses to run when `ENVIRONMENT=production` and prints generated dev credentials if none are set in `.env`.)*

### 3. Frontend (React + Vite)

```powershell
Push-Location frontend
npm ci
npm run dev
Pop-Location
```

Open `http://localhost:5173`. Swagger UI (dev only): `http://localhost:8000/docs`.

### 4. Full Stack with Docker Compose (PostgreSQL 16)

```powershell
# Start Docker Desktop first, ensure POSTGRES_PASSWORD and SECRET_KEY are set in .env
docker compose up --build
```

Open `http://localhost:8080`.

### 5. Automated Tests, Lint & Production Build

```powershell
.\scripts\run_tests.ps1
```

Or individually:

```powershell
# Backend
Push-Location backend
.\.venv\Scripts\ruff.exe check app tests
.\.venv\Scripts\pytest.exe -v
Pop-Location

# Frontend
Push-Location frontend
npm run typecheck
npm run lint
npm test
npm run build
Pop-Location
```

### 6. Dependency Audits

```powershell
.\scripts\run_audits.ps1 -Stage after
```

---

## Documentation Index

- **Reports:** [Security Findings](reports/security_findings_report.md) · [Testing Report](reports/testing_report.md) · [Dependency Comparison](reports/dependencies/dependency_comparison.md)
- **Design & Security:** [Implementation Plan](docs/implementation_plan.md) · [Architecture](docs/architecture.md) · [Database Design](docs/database_design.md) · [Security Controls](docs/security_controls.md) · [API Documentation](docs/api_documentation.md) · [Localization Guide](docs/localization.md)
- **Operations:** [Deployment Guide](docs/deployment_guide.md) · [Monitoring Guide](docs/monitoring_guide.md) · [Rollback Plan](docs/rollback_plan.md)
- **Capstone Delivery:** [Demo Script](docs/demo_script.md) · [Retrospective](docs/retrospective.md) · [Submission Checklist](docs/submission_checklist.md) · [Learning Guide & 25 Viva Q&As](docs/learning_guide.md)

---

## Known Limitations

- Payment status is strictly demonstration-only (`PAY_AT_HOTEL` / `DEMO_PAID`).
- Rate limiting and operational metrics are process-local in memory (use Redis/Prometheus in multi-replica production).
- Live PostgreSQL 16 container and Docker image builds could not be executed locally because the Docker Desktop daemon was stopped; CI is configured to validate both against PostgreSQL 16.
- No external cloud deployment or GitHub push has been performed.
