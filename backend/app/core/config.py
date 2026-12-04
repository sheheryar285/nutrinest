"""Application settings, loaded from environment variables / the `.env` file.

pydantic-settings reads each field from an environment variable with the same
name (case-insensitive). Values are validated and converted to the right type,
so a typo such as ACCESS_TOKEN_EXPIRE_MINUTES=abc fails loudly at startup.
"""

from decimal import Decimal
from functools import lru_cache
from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "NutriNest API"
    environment: str = "development"

    database_url: str = (
        "postgresql+psycopg://nutrinest:nutrinest_dev_password@localhost:5432/nutrinest"
    )
    test_database_url: str = (
        "postgresql+psycopg://nutrinest:nutrinest_dev_password@localhost:5432/nutrinest_test"
    )

    jwt_secret_key: str = "insecure-development-key-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24

    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]

    # Store rules. Money values are Decimal, never float.
    shipping_fee: Decimal = Decimal("250.00")
    free_shipping_threshold: Decimal = Decimal("5000.00")
    max_quantity_per_item: int = 20

    # Login rate limiting (per IP address)
    login_rate_limit_attempts: int = 10
    login_rate_limit_window_seconds: int = 300

    # Online payments are a placeholder until a real gateway is integrated.
    online_payments_enabled: bool = False
    payment_provider_api_key: str = ""

    seed_admin_email: str = "admin@nutrinest.pk"
    seed_admin_password: str = "Admin@12345"

    media_dir: str = "media"
    # Built React app; when the folder exists the API also serves the storefront.
    frontend_dist: str = "frontend_dist"
    max_upload_bytes: int = 5 * 1024 * 1024

    @field_validator("database_url", "test_database_url", mode="before")
    @classmethod
    def use_psycopg_driver(cls, value: object) -> object:
        # Railway provides postgresql://...; SQLAlchemy needs the psycopg driver name.
        if isinstance(value, str):
            for prefix in ("postgresql://", "postgres://"):
                if value.startswith(prefix):
                    return "postgresql+psycopg://" + value[len(prefix) :]
        return value

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        # Allows CORS_ORIGINS=http://a.com,http://b.com in the .env file.
        if isinstance(value, str) and not value.startswith("["):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    """Return one shared Settings instance (read the environment only once)."""
    return Settings()


settings = get_settings()
