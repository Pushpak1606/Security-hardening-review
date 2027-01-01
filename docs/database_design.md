# HotelShield — Database Design

**Target RDBMS:** PostgreSQL 16 (`postgresql+psycopg://`)
**Local Test RDBMS:** Isolated SQLite WAL databases created per Pytest test run
**Migration Tool:** Alembic (`backend/migrations/versions/0001_initial_schema.py`)

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ USER_SESSIONS : "has active"
    USERS ||--o{ BOOKINGS : "places"
    USERS ||--o{ AUDIT_LOGS : "triggers (nullable)"
    HOTELS ||--o{ ROOMS : "contains"
    ROOMS ||--o{ BOOKINGS : "reserved by"

    USERS {
        int id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        varchar role
        varchar preferred_language
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    USER_SESSIONS {
        int id PK
        int user_id FK
        varchar token_hash UK
        varchar csrf_token_hash
        timestamptz expires_at
        timestamptz revoked_at
        varchar ip_address
        varchar user_agent
        timestamptz created_at
    }

    HOTELS {
        int id PK
        varchar slug UK
        varchar name
        varchar city
        varchar state
        varchar address
        text description
        varchar image_url
        json amenities
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    ROOMS {
        int id PK
        int hotel_id FK
        varchar room_number
        varchar room_name
        varchar room_type
        int capacity
        numeric price_per_night
        text description
        varchar image_url
        json amenities
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    BOOKINGS {
        int id PK
        varchar booking_reference UK
        int user_id FK
        int room_id FK
        date check_in
        date check_out
        int number_of_guests
        numeric nightly_rate
        numeric total_amount
        varchar booking_status
        varchar payment_status
        varchar special_requests
        timestamptz created_at
        timestamptz updated_at
    }

    AUDIT_LOGS {
        int id PK
        int actor_id FK
        varchar action
        varchar resource_type
        varchar resource_id
        timestamptz event_timestamp
        varchar outcome
        varchar request_id
        json details
    }
```

## 2. Integrity Constraints

| Table | Constraint | Rule |
| --- | --- | --- |
| `users` | `ck_users_role` | `role IN ('CUSTOMER', 'ADMIN')` |
| `users` | `ck_users_lang` | `preferred_language IN ('en', 'hi', 'gu')` |
| `users` | Unique index | `email` unique, normalized lowercase |
| `user_sessions` | Unique index | `token_hash` (SHA-256 of opaque token; raw token never stored) |
| `rooms` | `uq_rooms_hotel_number` | Unique `(hotel_id, room_number)` |
| `rooms` | `ck_rooms_capacity` | `capacity BETWEEN 1 AND 10` |
| `rooms` | `ck_rooms_price_nonnegative` | `price_per_night >= 0` |
| `rooms` | `ck_rooms_type` | Allowed room category enum values |
| `bookings` | `ck_bookings_valid_dates` | `check_out > check_in` |
| `bookings` | `ck_bookings_guests_positive` | `number_of_guests >= 1` |
| `bookings` | `ck_bookings_rate_nonnegative` | `nightly_rate >= 0` |
| `bookings` | `ck_bookings_total_nonnegative` | `total_amount >= 0` |
| `bookings` | `ex_bookings_no_overlap` (PostgreSQL) | `EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&)` for active statuses |

## 3. Double-Booking & Monetary Integrity

- **Monetary Math:** All rates, taxes (12% GST demonstration slab), and totals use `NUMERIC(12, 2)` columns and Python `Decimal` arithmetic with `ROUND_HALF_UP`. Clients cannot supply `total_amount` (`ConfigDict(extra="forbid")`).
- **Concurrency Defense (Defense-in-Depth):**
  1. On **PostgreSQL**, booking creation acquires `SELECT ... FOR UPDATE` on the room row, checks for overlaps, inserts atomically, and is additionally guarded at the engine level by the `btree_gist` `EXCLUDE` constraint (`ex_bookings_no_overlap`).
  2. On **SQLite** (local Pytest verification), booking creation acquires a process-local `threading.Lock` so multi-threaded concurrency tests serialize cleanly.
- **Data Minimization:** No government IDs, payment card numbers, phone numbers, or unnecessary PII are collected or stored.
