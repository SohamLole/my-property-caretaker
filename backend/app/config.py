import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

DEFAULT_CORS_ORIGINS = (
    "http://localhost:3000,"
    "http://127.0.0.1:3000,"
    "http://localhost:4173,"
    "http://127.0.0.1:4173,"
    "https://mypropertycaretaker.com,"
    "https://www.mypropertycaretaker.com"
)


def _parse_csv(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


def _is_placeholder_secret(value: str) -> bool:
    normalized = value.strip().lower()
    return normalized in {"", "change-me", "set-a-secure-value", "replace-me"} or "<" in value


def _get_env_or_default(
    name: str,
    default: str,
    *,
    treat_placeholder_as_missing: bool = False,
    require_explicit_in_production: bool = False,
) -> str:
    raw_value = os.getenv(name)
    app_env = os.getenv("APP_ENV", "development").strip().lower()

    if raw_value is None:
        if require_explicit_in_production and app_env == "production":
            raise RuntimeError(f"{name} must be set to a real value in production.")
        return default

    value = raw_value.strip()
    if treat_placeholder_as_missing and _is_placeholder_secret(value):
        if app_env == "production":
            raise RuntimeError(f"{name} must be set to a real value in production.")
        return default
    return value


@dataclass(frozen=True)
class Settings:
    app_env: str = os.getenv("APP_ENV", "development").strip().lower()
    database_url: str = os.getenv("DATABASE_URL", "").strip()
    jwt_secret: str = os.getenv("JWT_SECRET", "change-me").strip()
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 60 * 24 * 7
    cors_origins: list[str] = None
    admin_email: str = _get_env_or_default("ADMIN_EMAIL", "admin@mypropertycaretaker.com")
    admin_password: str = _get_env_or_default(
        "ADMIN_PASSWORD",
        "Admin@2025",
        treat_placeholder_as_missing=True,
        require_explicit_in_production=True,
    )
    demo_client_email: str = _get_env_or_default("DEMO_CLIENT_EMAIL", "client@mypropertycaretaker.com")
    demo_client_password: str = _get_env_or_default(
        "DEMO_CLIENT_PASSWORD",
        "Client@2025",
        treat_placeholder_as_missing=True,
        require_explicit_in_production=True,
    )
    lead_notification_email_to: str = os.getenv(
        "LEAD_NOTIFICATION_EMAIL_TO",
        "soham.s.lole@gmail.com",
    ).strip()
    smtp_host: str = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    smtp_port: int = int(os.getenv("SMTP_PORT", "587"))
    smtp_use_tls: bool = os.getenv("SMTP_USE_TLS", "true").strip().lower() == "true"
    smtp_username: str = os.getenv("SMTP_USERNAME", "").strip()
    smtp_password: str = os.getenv("SMTP_PASSWORD", "").strip()
    smtp_from_email: str = os.getenv("SMTP_FROM_EMAIL", "").strip()
    frontend_url: str = os.getenv("FRONTEND_URL", "http://localhost:3000").strip().rstrip("/")
    business_timezone: str = os.getenv("BUSINESS_TIMEZONE", "Asia/Kolkata").strip()
    razorpay_mode: str = os.getenv("RAZORPAY_MODE", "test").strip().lower()
    razorpay_key_id: str = os.getenv("RAZORPAY_KEY_ID", "").strip()
    razorpay_key_secret: str = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    razorpay_webhook_secret: str = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    booking_hold_hours: int = int(os.getenv("BOOKING_HOLD_HOURS", "48"))
    public_booking_rate_limit: int = int(os.getenv("PUBLIC_BOOKING_RATE_LIMIT", "5"))

    def __post_init__(self) -> None:
        cors_value = os.getenv("CORS_ORIGINS", DEFAULT_CORS_ORIGINS)
        object.__setattr__(self, "cors_origins", _parse_csv(cors_value))
        smtp_from_email = self.smtp_from_email or self.smtp_username or self.lead_notification_email_to
        object.__setattr__(self, "smtp_from_email", smtp_from_email)
        if self.app_env == "production":
            if "*" in self.cors_origins:
                raise RuntimeError("CORS_ORIGINS cannot contain '*' in production when credentials are enabled.")
            if _is_placeholder_secret(self.database_url):
                raise RuntimeError("DATABASE_URL must be set to a real PostgreSQL connection string in production.")
            if _is_placeholder_secret(self.jwt_secret):
                raise RuntimeError("JWT_SECRET must be set to a secure value in production.")
        if self.razorpay_mode not in {"test", "production"}:
            raise RuntimeError("RAZORPAY_MODE must be 'test' or 'production'.")
        if self.app_env != "production" and self.razorpay_mode == "production":
            raise RuntimeError("RAZORPAY_MODE=production is not allowed outside production.")
        if self.razorpay_key_id:
            expected_prefix = "rzp_live_" if self.razorpay_mode == "production" else "rzp_test_"
            if not self.razorpay_key_id.startswith(expected_prefix):
                raise RuntimeError(f"RAZORPAY_KEY_ID must match RAZORPAY_MODE={self.razorpay_mode}.")


settings = Settings()
