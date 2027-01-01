# HotelShield — Production Deployment Guide

> [!IMPORTANT]
> No live external deployment has been executed in this capstone workspace, and **no live URL is claimed**. Use this guide when authorized to deploy to managed infrastructure.

## 1. Recommended Simplest Architecture

- **Frontend:** Static SPA build (`frontend/dist`) hosted on Vercel / Netlify / Render Static Site, **or** `frontend/Dockerfile` (`nginx-unprivileged`).
- **Backend:** Docker container (`backend/Dockerfile`) running on Render Web Service or Railway.
- **Database:** Managed PostgreSQL 16 (Render PostgreSQL / Railway Postgres / Neon) with automated daily backups and `btree_gist` extension support.

## 2. Pre-Deployment Checklist

- [ ] Strong unique `SECRET_KEY` (≥ 32 random chars, no placeholder words).
- [ ] `ENVIRONMENT=production`
- [ ] `DEBUG=false`
- [ ] `ENABLE_API_DOCS=false`
- [ ] `COOKIE_SECURE=true`
- [ ] `COOKIE_SAMESITE=lax` (or `none` + `COOKIE_SECURE=true` **only** if frontend and backend are on different domains over HTTPS; prefer same-site custom domain or reverse proxy!).
- [ ] `SEED_DEMO_DATA=false`
- [ ] `ALLOWED_ORIGINS=https://your-production-domain.example` (no `*`, HTTPS only).
- [ ] `DATABASE_URL=postgresql+psycopg://USER:PASS@HOST:5432/DB?sslmode=require`
- [ ] `LOG_LEVEL=INFO`

Note: `backend/app/core/config.py` validates all of these at startup and refuses to boot if an unsafe configuration is detected.

## 3. Database Migration Steps

1. Take a pre-migration database snapshot/backup.
2. Confirm PostgreSQL 16 supports `CREATE EXTENSION IF NOT EXISTS btree_gist;` (required for `ex_bookings_no_overlap`).
3. Run:
   ```powershell
   alembic upgrade head
   ```
4. Verify schema version:
   ```powershell
   alembic current
   ```
5. Create the initial administrator account securely via a one-off protected script or admin CLI (never commit demo credentials to production).

## 4. HTTPS & Reverse Proxy Guidance

- Enforce HTTPS redirect at your PaaS ingress / reverse proxy (Caddy, Cloudflare, nginx).
- Pass `X-Forwarded-Proto: https` and `X-Forwarded-For` from trusted ingress only.
- HSTS (`Strict-Transport-Security: max-age=31536000; includeSubDomains`) is automatically emitted by the FastAPI middleware when `ENVIRONMENT=production`.

## 5. Post-Deployment Verification Checklist

- [ ] `GET https://<domain>/health/live` returns HTTP `200` (`status: ok`).
- [ ] `GET https://<domain>/health/ready` returns HTTP `200` (`database: connected`).
- [ ] Security headers present (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `CSP`, `HSTS`).
- [ ] `/docs` and `/openapi.json` return `404` when `ENABLE_API_DOCS=false`.
- [ ] Registration, login, `HttpOnly`/`Secure` cookie flags, CSRF rejection, and booking creation verified with a test account.
- [ ] EN / HI / GU switching verified over HTTPS.
- [ ] Save dated screenshots and HTTP header checks as deployment evidence.

## 6. Remaining Items Before Live Release

- Purchase/provision target cloud services (if using paid tiers).
- Configure domain DNS & TLS certificates.
- Store production secrets in provider secret manager.
- Replace in-process sliding-window rate limiter with Redis if scaling beyond 1 backend worker/replica.
