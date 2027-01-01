# HotelShield — System Architecture

**Brand:** Royal Heritage Hotels (fictional Indian heritage hospitality group)
**Application Type:** Full-stack greenfield demonstration capstone application

## 1. High-Level System Architecture

```mermaid
flowchart LR
    Browser["Guest / Admin Browser (React + TypeScript)"]
    Nginx["nginx Unprivileged Container (:8080)"]
    API["FastAPI Backend (:8000)"]
    DB[("PostgreSQL 16 (Prod / Compose)\nSQLite (Local Tests)")]
    Logs["Structured JSON Logs (stdout)"]

    Browser -- "HTTPS + HttpOnly Session Cookie + X-CSRF-Token" --> Nginx
    Nginx -- "Static SPA Assets" --> Browser
    Nginx -- "Proxy /api/* & /health/*" --> API
    API -- "SQLAlchemy 2.x Parameterized Queries" --> DB
    API -- "Redacted JSON Events + Request ID" --> Logs
```

## 2. Authentication & Session Lifecycle

```mermaid
sequenceDiagram
    actor User as Guest / Admin
    participant UI as React Frontend
    participant API as FastAPI Auth API
    participant DB as Database (user_sessions)

    User->>UI: Enter email & password
    UI->>API: POST /api/v1/auth/login
    API->>API: Rate-limit check & Argon2id verify (with dummy hash on miss)
    API->>DB: Store SHA-256 hashes of session token & CSRF token
    API-->>UI: 200 OK + Set-Cookie: hotelshield_session (HttpOnly) + hotelshield_csrf
    UI->>API: POST /api/v1/bookings (Cookie + X-CSRF-Token header)
    API->>DB: Validate active, unexpired session hash & CSRF hash
    API-->>UI: 201 Created (server-calculated INR total)
    User->>UI: Sign out
    UI->>API: POST /api/v1/auth/logout (Cookie + X-CSRF-Token)
    API->>DB: Set revoked_at timestamp
    API-->>UI: Clear cookies
```

## 3. Customer Booking Workflow

```mermaid
flowchart TD
    A["Guest searches city, dates & guests"] --> B["GET /api/v1/rooms"]
    B --> C["Select room -> /rooms/:id"]
    C --> D["GET /api/v1/rooms/:id/availability"]
    D --> E{"Available & valid capacity?"}
    E -- "No" --> F["Show localized unavailable notice"]
    E -- "Yes" --> G{"Authenticated?"}
    G -- "No" --> H["Redirect to /login"]
    G -- "Yes" --> I["POST /api/v1/bookings (with X-CSRF-Token)"]
    I --> J["Acquire transaction lock (FOR UPDATE on PG / Lock on SQLite)"]
    J --> K["Re-check date overlap & compute INR total with Decimal"]
    K --> L["Persist booking + AuditLog atomically"]
    L --> M["Redirect to /dashboard with RHH reference"]
```

## 4. CI/CD Pipeline Architecture

```mermaid
flowchart LR
    Push["Push / PR to main"] --> BE["Backend Job\nRuff -> pip-audit -> Alembic (PG16) -> Pytest"]
    Push --> FE["Frontend Job\nESLint -> tsc -> npm audit -> Vitest -> Vite Build"]
    BE --> Docker["Docker Build Validation\nBackend & Frontend Images"]
    FE --> Docker
```

## 5. Reference Deployment Architecture

```mermaid
flowchart TD
    Users["Internet Users (HTTPS)"] --> Edge["Managed TLS Reverse Proxy / PaaS Ingress"]
    Edge --> FEApp["Frontend Static Host / nginx Container"]
    Edge --> BEApp["Backend FastAPI Service (ENVIRONMENT=production)"]
    BEApp --> ManagedPG[("Managed PostgreSQL 16\n(Automated Backups + btree_gist)")]
```

## 6. Component Responsibilities

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Presentation | React 19, TypeScript, Vite, Tailwind CSS, Recharts | Responsive heritage UI, form validation (Zod), EN/HI/GU i18n |
| Edge / Proxy | `nginx-unprivileged` (in Docker) | SPA routing, security headers, reverse proxy to `/api/*` & `/health/*` |
| API / Domain | FastAPI, Pydantic v2, Argon2id (`argon2-cffi`) | Auth, RBAC, CSRF, rate limiting, booking integrity, localization |
| Persistence | SQLAlchemy 2.x, Alembic, PostgreSQL 16 | Normalized schema, check constraints, exclusion guard, audit logs |
| Observability | Custom JSON formatter, `X-Request-ID`, process metrics | Troubleshooting correlation, `/health/live`, `/health/ready`, admin metrics |
