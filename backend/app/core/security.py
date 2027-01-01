"""Password hashing (Argon2id), opaque session tokens, and CSRF helpers."""

from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from datetime import UTC, datetime, timedelta

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

# OWASP-aligned Argon2id defaults (memory=64 MiB, time=3 iterations, parallelism=2)
_password_hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=2,
    hash_len=32,
    salt_len=16,
)

# Pre-computed dummy hash to equalize timing when a user does not exist
_DUMMY_HASH = _password_hasher.hash("HotelShield-Timing-Protection-Not-A-Real-Password!1")

_PASSWORD_POLICY_RE = re.compile(
    r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{12,128}$"
)


def is_strong_password(password: str) -> bool:
    """Validate minimum password complexity policy."""
    return bool(_PASSWORD_POLICY_RE.match(password))


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2id hash in constant time."""
    try:
        return _password_hasher.verify(password_hash, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def verify_dummy_password(plain_password: str) -> None:
    """Perform a dummy Argon2id check to reduce user-enumeration timing leaks."""
    try:
        _password_hasher.verify(_DUMMY_HASH, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return


def needs_rehash(password_hash: str) -> bool:
    """Return True if an existing hash should be upgraded to current parameters."""
    try:
        return _password_hasher.check_needs_rehash(password_hash)
    except InvalidHashError:
        return True


def generate_opaque_token(nbytes: int = 32) -> str:
    """Generate a cryptographically strong URL-safe opaque token."""
    return secrets.token_urlsafe(nbytes)


def hash_token(raw_token: str) -> str:
    """Hash an opaque session or CSRF token with SHA-256 before database storage."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def constant_time_equals(a: str, b: str) -> bool:
    """Compare two strings in constant time."""
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(UTC)


def session_expiry(minutes: int) -> datetime:
    """Compute session expiry timestamp in UTC."""
    return utc_now() + timedelta(minutes=minutes)


def generate_booking_reference() -> str:
    """Generate a human-friendly, non-sequential booking reference (e.g., RHH-7K9M2P4Q)."""
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    code = "".join(secrets.choice(alphabet) for _ in range(8))
    return f"RHH-{code}"
