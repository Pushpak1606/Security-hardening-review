# HotelShield — Beginner-Friendly Learning Guide & Viva Prep

This guide explains every core concept implemented in **HotelShield** in plain language, followed by **25 internship viva questions and concise answers**.

---

## Part 1: Core Concepts Explained Simply

1. **OWASP Top 10:** The industry-standard list of the ten most common web security risks (broken access control, crypto failures, injection, misconfiguration, vulnerable dependencies, etc.). HotelShield aligns each risk to specific code controls in `docs/security_controls.md`.
2. **Authentication (Who are you?):** Proving your identity using your email and password (`POST /api/v1/auth/login`).
3. **Authorization (What can you do?):** Checking whether an authenticated user is allowed to perform an action (e.g., only admins can call `/api/v1/admin/*`, and Guest 1 cannot cancel Guest 2's booking).
4. **Role-Based Access Control (RBAC):** Assigning roles (`CUSTOMER`, `ADMIN`) and checking them **on the server** using centralized dependencies (`require_roles(UserRole.ADMIN)`).
5. **Password Hashing (Argon2id):** One-way mathematical transformation (`argon2-cffi`) with a random salt and high memory cost so even if a database leaks, plaintext passwords cannot be easily recovered.
6. **Session Management:** After login, the server generates a random secret token, saves **only its SHA-256 hash** in the `user_sessions` table, and sends the token in an `HttpOnly` cookie. Logout revokes that row immediately.
7. **Input Validation:** Checking data shape, types, lengths, and allowed values on **both** the frontend (Zod) and backend (Pydantic with `extra="forbid"`).
8. **CORS (Cross-Origin Resource Sharing):** Tells browsers which frontend websites may call the API with cookies. HotelShield uses an explicit allow-list (`ALLOWED_ORIGINS`) and forbids `*` in production.
9. **CSRF Protection (Cross-Site Request Forgery):** Stops malicious websites from secretly submitting actions using a logged-in user's cookie. HotelShield uses the **double-submit token** pattern: mutations must send `X-CSRF-Token` matching both the cookie and the server's stored hash.
10. **Secure Cookies:** `HttpOnly` prevents JavaScript (`document.cookie`) from stealing the session token; `SameSite=Lax` restricts cross-site sending; `Secure` forces HTTPS-only transmission in production.
11. **Database Transactions:** Grouping reads and writes so they either all succeed or all roll back cleanly — essential for preventing two guests from booking the same room at the same millisecond.
12. **Dependency Management:** Pinning exact package versions, keeping lockfiles (`requirements.lock`, `package-lock.json`), auditing with `pip-audit` and `npm audit`, and updating vulnerable libraries.
13. **Application Logging:** Recording structured JSON events (`timestamp`, `level`, `request_id`, `path`, `status_code`) while redacting sensitive keys like `password` and `token`.
14. **Health Checks:** `/health/live` confirms the server process is alive; `/health/ready` confirms the database responds to `SELECT 1`.
15. **CI/CD:** Automated GitHub Actions checks (linting, type checking, audits, tests, production builds, Docker builds) run on every push/pull request before deployment.
16. **Docker:** Packaging the app and its exact dependencies into isolated, non-root containers so it runs consistently everywhere.
17. **Secrets Management:** Keeping `SECRET_KEY` and DB passwords in environment variables or a secret manager — never committed to Git.
18. **Localization (i18n):** Storing UI text and backend error messages in JSON translation catalogs (`en.json`, `hi.json`, `gu.json`) instead of hard-coding English text in components.
19. **Deployment Rollback:** Returning to the previous known-good immutable container tag quickly when a release fails, without destructively deleting database data.

---

## Part 2: 25 Internship Viva Questions & Concise Answers

1. **Q: What problem does HotelShield solve?**
   **A:** It demonstrates a secure, multilingual hotel reservation and management platform for *Royal Heritage Hotels*, addressing common hospitality web risks like unauthorized booking access, price tampering, double bookings, and outdated dependencies.
2. **Q: Why did you choose FastAPI and React?**
   **A:** FastAPI offers automatic Pydantic v2 validation, dependency injection for RBAC, and OpenAPI docs; React + TypeScript gives strict type safety, rich form validation with Zod, and smooth i18n switching.
3. **Q: Why Argon2id instead of MD5, SHA-256, or bcrypt?**
   **A:** MD5 and SHA-256 are far too fast for passwords (easy to brute-force). Argon2id is the modern memory-hard standard recommended by OWASP, resisting both GPU and side-channel attacks.
4. **Q: Why store session tokens in `HttpOnly` cookies instead of `localStorage`?**
   **A:** Any XSS script can read `localStorage`. `HttpOnly` cookies cannot be accessed by JavaScript, reducing token theft risk.
5. **Q: Why hash session tokens with SHA-256 before storing them in PostgreSQL?**
   **A:** If an attacker reads the `user_sessions` table, they still cannot hijack active sessions because they only see the one-way hashes, not the raw tokens.
6. **Q: How does your CSRF protection work?**
   **A:** On login, the server issues an `HttpOnly` session cookie plus a CSRF token stored hashed in the DB. Every `POST`/`PATCH`/`DELETE` request must send `X-CSRF-Token` matching both the readable cookie and the DB hash using constant-time comparison.
7. **Q: How do you prevent a regular user from becoming an Admin?**
   **A:** `RegisterRequest` uses `extra="forbid"` (rejecting any client-supplied `role` field with `422`), and `register_customer()` explicitly hard-codes `role=UserRole.CUSTOMER.value`.
8. **Q: How do you prevent IDOR (Insecure Direct Object Reference) on bookings?**
   **A:** Every `GET /bookings/{id}` and `POST /bookings/{id}/cancel` checks `booking.user_id == actor.id` (unless `actor.role == ADMIN`), returning `403` and writing an audit log entry on denial.
9. **Q: How is the total booking price protected from tampering?**
   **A:** The frontend never sends a total price (`extra="forbid"` rejects `total_amount`). The backend fetches the authoritative `room.price_per_night` and calculates nights + 12% GST using Python `Decimal`.
10. **Q: How do you prevent double bookings under concurrency?**
    **A:** Defense-in-depth: PostgreSQL uses `SELECT ... FOR UPDATE` inside a transaction plus a `btree_gist` `EXCLUDE` constraint (`ex_bookings_no_overlap`). SQLite tests serialize booking creation with a `threading.Lock`.
11. **Q: What happens when a user runs `logout` or changes their password?**
    **A:** Logout sets `revoked_at` on the current session row and clears cookies. Changing password updates the Argon2id hash and revokes all other active sessions for that user.
12. **Q: How do you prevent user enumeration during login?**
    **A:** Missing emails trigger a dummy Argon2id check (`verify_dummy_password`) to equalize timing and return the exact same generic error message as a wrong password.
13. **Q: How does your rate limiter work and what is its limitation?**
    **A:** It uses a thread-safe sliding-window counter per IP+path returning `429` with `Retry-After`. It is process-local in memory, so multi-replica production should swap it for Redis.
14. **Q: How do you prevent SQL injection?**
    **A:** All database access uses SQLAlchemy 2.x parameterized queries; zero user strings are concatenated into SQL statements.
15. **Q: How do you prevent sensitive data leaks in logs?**
    **A:** A custom JSON formatter passes extra fields through `sanitize_log_data()`, replacing keys like `password`, `token`, `cookie`, and `authorization` with `[REDACTED]`.
16. **Q: What security headers do you send?**
    **A:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Content-Security-Policy`, `Cache-Control: no-store` on private APIs, and `HSTS` in production.
17. **Q: What does fail-fast production configuration mean?**
    **A:** `Settings._validate_production_safety()` refuses to start if `ENVIRONMENT=production` has `DEBUG=true`, `COOKIE_SECURE=false`, wildcard CORS `*`, SQLite, `SEED_DEMO_DATA=true`, or a weak placeholder `SECRET_KEY`.
18. **Q: What is the difference between `/health/live` and `/health/ready`?**
    **A:** `/health/live` checks if the FastAPI process is running; `/health/ready` runs `SELECT 1` against the DB to confirm the app can actually serve requests.
19. **Q: Why are `/api/v1/admin/metrics` and `/api/v1/admin/audit-logs` protected?**
    **A:** Operational metrics and audit histories can reveal system behavior to attackers; restricting them to `ADMIN` follows least privilege.
20. **Q: What genuine vulnerabilities did your dependency audits find?**
    **A:** `pip-audit` initially found 8 advisories across `python-dotenv 1.1.0` and `starlette 0.46.2`, both fixed to 0 advisories after upgrading to `python-dotenv 1.2.5`, `fastapi 0.170.9`, and `starlette 1.11.2`. `npm audit` found 7 vulnerable packages (detailed in `reports/dependencies/dependency_comparison.md`).
21. **Q: Why didn't you intentionally add SQL injection or weak passwords just to fix them?**
    **A:** Intentionally introducing flaws fabricates findings and violates engineering integrity. We accurately separate preventive controls in a greenfield app from verified dependency remediations.
22. **Q: How does EN/HI/GU localization work end-to-end?**
    **A:** Both frontend and backend load parallel JSON catalogs (`en`, `hi`, `gu`). The frontend sends `Accept-Language`, formats INR with `Intl.NumberFormat`, renders IST dates, and automated tests verify 100% key parity.
23. **Q: How do you handle database migrations safely?**
    **A:** Using versioned Alembic migrations (`0001_initial_schema.py`) and backing up PostgreSQL before running `alembic upgrade head` in production.
24. **Q: What is the difference between application rollback and database restore?**
    **A:** Application rollback redeploys the previous immutable Docker image tag without touching data. Database restore recovers data from a `pg_dump` backup — reserved for data corruption, done into a fresh recovery DB first.
25. **Q: What would you add next if taking HotelShield to full production?**
    **A:** Managed TLS + secret manager, Redis-backed rate limiting, live PostgreSQL 16 verification, Playwright E2E tests, Prometheus metrics export, and a real PCI-compliant payment gateway (e.g., Razorpay/Stripe) instead of Pay-at-Hotel demo mode.
