"""UTC timestamp and configurable business-date boundary."""

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from app.config import settings


BUSINESS_TIMEZONE = ZoneInfo(settings.business_timezone)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def business_now() -> datetime:
    return datetime.now(BUSINESS_TIMEZONE)


def business_today() -> date:
    return business_now().date()
