# HotelShield — Deployment Rollback Plan

> [!IMPORTANT]
> Always distinguish **application rollback** (reverting container image / release tag) from **database restoration** (restoring data from backup). Avoid destructive commands such as `DROP TABLE`, `TRUNCATE`, or unverified `alembic downgrade`.

## 1. Rollback Triggers

Initiate rollback immediately if any of the following occur after release:

- `/health/live` or `/health/ready` fails for more than 2 minutes.
- Sustained HTTP 5xx error rate > 2% or authentication outage.
- Confirmed booking corruption, duplicate reservations, or incorrect INR totals.
- Critical security regression (e.g., authorization bypass, CSRF failure, exposed secret).
- Broken core user flows (login, search, booking, cancellation).

## 2. Release Versioning & Backup Preparation

- Tag every release immutably using Semantic Versioning (e.g., `v1.0.0`, `v1.0.1`) and matching container image tags (`hotelshield-backend:1.0.1`). **Never deploy `:latest`.**
- Record the previous known-good release tag before deploying.
- Before applying any migration, capture a verified PostgreSQL backup:
  ```powershell
  pg_dump --format=custom --no-owner --file="backup_pre_release_<version>.dump" $env:DATABASE_URL
  ```

## 3. Application Rollback Procedure (Fast, Non-Destructive)

1. Identify the previous stable version (e.g., `v1.0.0`).
2. Re-point the deployment platform / `docker-compose.prod.yml` to the previous immutable image tags:
   - `BACKEND_IMAGE=ghcr.io/your-org/hotelshield-backend:1.0.0`
   - `FRONTEND_IMAGE=ghcr.io/your-org/hotelshield-frontend:1.0.0`
3. Restart services cleanly:
   ```powershell
   docker compose -f docker-compose.prod.yml up -d --no-deps backend frontend
   ```
4. Verify configuration variables match the previous release (revert any newly introduced incompatible env flags; **never commit secrets**).

## 4. Database Migration Compatibility Strategy

- Follow the **expand-and-contract** pattern so the previous app version remains compatible with newly added nullable columns or tables during rollback.
- Only run `alembic downgrade -1` if a migration has been explicitly tested as reversible **and** zero live production data would be lost.
- If irreversible data corruption occurred, restore the pre-release backup into a **new recovery database** first, verify integrity, then perform a controlled connection swap — never overwrite the only existing database blindly.

## 5. Post-Rollback Verification

- [ ] `GET /health/live` returns `200` (`status: ok`).
- [ ] `GET /health/ready` returns `200` (`database: connected`).
- [ ] Admin Console → System Health confirms zero unexpected 5xx spikes.
- [ ] Confirm recent bookings match expected counts and `booking_reference` uniqueness.
- [ ] Spot-check login, search, room detail price calculation, and EN/HI/GU switching.

## 6. Post-Incident Documentation

Within 24 hours, record: incident timeline (IST), trigger condition, affected release tag, rollback duration, customer impact, data consistency check results, root cause, and corrective test added before re-attempting release.
