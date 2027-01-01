# HotelShield — API Documentation

Interactive Swagger UI is enabled in development/testing at `http://localhost:8000/docs` (ReDoc at `/redoc`) and automatically **disabled when `ENVIRONMENT=production`** (unless explicitly overridden).

## Error Response Envelope

All API errors return a safe, localized JSON structure without stack traces or SQL details:

```json
{
  "error": {
    "code": "room_unavailable",
    "message": "This room is already booked for the selected dates.",
    "request_id": "8f2b0d4c9a1e47f0a6d2e4c9f8b31201"
  }
}
```

## Authentication Mechanism

- Cookie `hotelshield_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production) carries an opaque random session token.
- All state-changing authenticated requests (`POST`, `PUT`, `PATCH`, `DELETE`) must include header `X-CSRF-Token` matching both the `hotelshield_csrf` cookie and the server-stored hash.
- Localization honors query `?lang=en|hi|gu` or HTTP header `Accept-Language`.

## Endpoint Reference

### Health & Localization

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Service metadata |
| `GET` | `/health/live` | Public | Lightweight liveness probe |
| `GET` | `/health/ready` | Public | Database connectivity readiness probe |
| `GET` | `/api/v1/locales/{lang}` | Public | Fetch backend localized message catalog |

### Authentication & Profile

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public (rate-limited) | Register `CUSTOMER` account (client cannot set role) |
| `POST` | `/api/v1/auth/login` | Public (rate-limited) | Verify Argon2id password and open opaque session |
| `POST` | `/api/v1/auth/logout` | Session + CSRF | Revoke session server-side & clear cookies |
| `GET` | `/api/v1/auth/me` | Session | Get current user profile (excludes `password_hash`) |
| `PATCH` | `/api/v1/auth/me` | Session + CSRF | Update `full_name` and `preferred_language` |
| `POST` | `/api/v1/auth/change-password` | Session + CSRF (rate-limited) | Verify current password, update hash, revoke other sessions |

### Hotels, Rooms & Availability

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/cities` | Public | Distinct cities with active hotels |
| `GET` | `/api/v1/hotels` | Public | Active hotels with room counts & starting INR rate |
| `GET` | `/api/v1/rooms` | Public | Filter rooms by city, hotel, type, guests, max price, dates, sort |
| `GET` | `/api/v1/rooms/{room_id}` | Public | Room detail with hotel info |
| `GET` | `/api/v1/rooms/{room_id}/availability` | Public | Check overlap & return authoritative INR price breakdown (12% GST) |

### Customer Bookings

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/bookings` | Session | List authenticated user's bookings |
| `POST` | `/api/v1/bookings` | Session + CSRF | Create booking atomically (price computed server-side) |
| `GET` | `/api/v1/bookings/{booking_id}` | Session (Owner or Admin) | Retrieve single reservation |
| `POST` | `/api/v1/bookings/{booking_id}/cancel` | Session + CSRF (Owner or Admin) | Cancel Pending/Confirmed reservation and free room |

### Administration (Requires `ADMIN` Role)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/stats` | Admin | Live KPIs, status distribution, recent bookings |
| `GET` | `/api/v1/admin/hotels` | Admin | List all hotels including inactive |
| `POST` | `/api/v1/admin/hotels` | Admin + CSRF | Create hotel |
| `PATCH` | `/api/v1/admin/hotels/{hotel_id}` | Admin + CSRF | Update hotel or toggle `is_active` |
| `GET` | `/api/v1/admin/rooms` | Admin | List all rooms including inactive |
| `POST` | `/api/v1/admin/rooms` | Admin + CSRF | Create room |
| `PATCH` | `/api/v1/admin/rooms/{room_id}` | Admin + CSRF | Update room pricing, details, or availability |
| `GET` | `/api/v1/admin/bookings` | Admin | List all reservations (filterable by status) |
| `PATCH` | `/api/v1/admin/bookings/{booking_id}/status` | Admin + CSRF | Advance booking status via allowed transitions |
| `GET` | `/api/v1/admin/audit-logs` | Admin | Query recent security audit log events |
| `GET` | `/api/v1/admin/metrics` | Admin | Protected process-local operational metrics & DB health |
