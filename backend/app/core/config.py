"""Application configuration with strict production validation."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_WEAK_SECRET_MARKERS = (
    "replace-with",
    "changeme",
    "change-me",
    "secret",
    "default",
    "example",
    "password",
)


class Settings(BaseSettings):
    """Typed, environment-driven application settings."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "HotelShield — Royal Heritage Hotels"
    app_version: str = "1.0.0"
    environment: Literal["development", "testing", "production"] = "development"
    debug: bool = False
    enable_api_docs: bool = True
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    timezone: str = "Asia/Kolkata"
    default_locale: Literal["en", "hi", "gu"] = "en"

    # Security & sessions
    secret_key: str = Field(
        default="dev-only-change-this-secret-key-before-deploying-anywhere-32b",
        min_length=32,
    )
    session_cookie_name: str = "hotelshield_session"
    csrf_cookie_name: str = "hotelshield_csrf"
    session_expire_minutes: int = Field(default=720, ge=15, le=10080)
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    cookie_domain: str | None = None

    # CORS
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:8080"

    # Rate limiting
    rate_limit_enabled: bool = True
    auth_rate_limit_max_attempts: int = Field(default=10, ge=1, le=200)
    auth_rate_limit_window_seconds: int = Field(default=60, ge=10, le=3600)

    # Database
    database_url: str = "sqlite:///./hotelshield_dev.db"

    # Development seed (never permitted in production)
    seed_demo_data: bool = False
    demo_admin_email: str = "admin@royalheritage.example"
    demo_admin_password: str = ""
    demo_customer_email: str = "guest@royalheritage.example"
    demo_customer_password: str = ""

    @field_validator("cookie_domain", mode="before")
    @classmethod
    def _empty_domain_to_none(cls, v: object) -> object:
        if v == "":
            return None
        return v

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @model_validator(mode="after")
    def _validate_production_safety(self) -> Settings:
        if self.environment == "production":
            if self.debug:
                raise ValueError("DEBUG must be false in production.")
            if not self.cookie_secure:
                raise ValueError("COOKIE_SECURE must be true in production.")
            if self.seed_demo_data:
                raise ValueError("SEED_DEMO_DATA must be false in production.")
            if "*" in self.cors_origins:
                raise ValueError("Wildcard CORS origins are forbidden in production.")
            if not self.cors_origins:
                raise ValueError("ALLOWED_ORIGINS must list at least one explicit origin in production.")
            if any(not origin.startswith("https://") for origin in self.cors_origins):
                raise ValueError("Production ALLOWED_ORIGINS must use https://.")
            if self.database_url.startswith("sqlite"):
                raise ValueError("SQLite is not permitted in production; configure PostgreSQL.")
            lowered_secret = self.secret_key.lower()
            if len(self.secret_key) < 32 or any(marker in lowered_secret for marker in _WEAK_SECRET_MARKERS):
                raise ValueError("Production SECRET_KEY must be a strong, non-placeholder value (>= 32 chars).")
        if self.cookie_samesite == "none" and not self.cookie_secure:
            raise ValueError("COOKIE_SECURE must be true when COOKIE_SAMESITE=none.")
        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
