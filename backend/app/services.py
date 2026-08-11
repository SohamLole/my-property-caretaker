import logging
import smtplib
from email.message import EmailMessage

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.models import User
from app.security import hash_password

logger = logging.getLogger(__name__)


def send_lead_notification_email(lead: dict) -> None:
    if not settings.lead_notification_email_to:
        logger.info("Lead notification email skipped because no recipient is configured.")
        return

    if not settings.smtp_username or not settings.smtp_password:
        logger.warning("Lead notification email skipped because SMTP credentials are missing.")
        return

    message = EmailMessage()
    message["Subject"] = f"New Property Assessment Request: {lead['name']}"
    message["From"] = settings.smtp_from_email
    message["To"] = settings.lead_notification_email_to
    message.set_content(
        "\n".join(
            [
                "A new property assessment request has been submitted.",
                "",
                f"Lead ID: {lead['id']}",
                f"Name: {lead['name']}",
                f"Email: {lead['email']}",
                f"Phone: {lead['phone']}",
                f"Property Location: {lead['property_location']}",
                f"Property Type: {lead.get('property_type') or 'Not specified'}",
                f"Message: {lead.get('message') or 'Not provided'}",
                f"Submitted At: {lead['created_at']}",
            ]
        )
    )

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
        logger.info("Lead notification email sent for %s", lead["id"])
    except Exception:
        logger.exception("Failed to send lead notification email for %s", lead["id"])


def seed_user(db: Session, email: str, password: str, name: str, role: str) -> None:
    normalized_email = email.lower().strip()
    user = db.execute(select(User).where(User.email == normalized_email)).scalar_one_or_none()
    if user is None:
        user = User(
            email=normalized_email,
            password_hash=hash_password(password),
            name=name,
            role=role,
        )
        db.add(user)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            user = db.execute(select(User).where(User.email == normalized_email)).scalar_one_or_none()
            if user is None:
                raise
        else:
            logger.info("Seeded %s account: %s", role, normalized_email)
            return

    updates = False
    if user.name != name:
        user.name = name
        updates = True
    if user.role != role:
        user.role = role
        updates = True
    if updates:
        db.commit()
        logger.info("Updated seeded %s account: %s", role, normalized_email)


def seed_default_users(db: Session) -> None:
    seed_user(db, settings.admin_email, settings.admin_password, "Admin", "admin")
    seed_user(
        db,
        settings.demo_client_email,
        settings.demo_client_password,
        "Rajesh Menon",
        "client",
    )
