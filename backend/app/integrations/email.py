"""SMTP adapter for server-owned notification email."""

import logging
import smtplib
from email.message import EmailMessage

from app.config import settings

logger = logging.getLogger(__name__)


def _send(message: EmailMessage, event_name: str) -> None:
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
    except Exception:
        logger.exception("SMTP delivery failed for %s", event_name)


def send_lead_notification_email(lead: dict) -> None:
    if not settings.lead_notification_email_to:
        logger.info("Lead notification skipped: no recipient is configured")
        return
    if not settings.smtp_username or not settings.smtp_password:
        logger.warning("Lead notification skipped: SMTP is not configured")
        return

    message = EmailMessage()
    message["Subject"] = f"New Consultation Request: {lead['name']}"
    message["From"] = settings.smtp_from_email
    message["To"] = settings.lead_notification_email_to
    message.set_content(
        "\n".join(
            [
                "A new consultation request has been submitted through My Property Caretaker.",
                "",
                f"Lead ID: {lead['id']}",
                f"Name: {lead['name']}",
                f"Email: {lead['email']}",
                f"Phone: {lead['phone']}",
                f"Primary Property / Asset Location: {lead['property_location']}",
                f"Property / Asset Type: {lead.get('property_type') or 'Not specified'}",
                f"Services Requested: {', '.join(lead.get('services_requested') or []) or 'Not specified'}",
                f"Current Stage: {lead.get('current_stage') or 'Not specified'}",
                f"Preferred Timing: {lead.get('preferred_timing') or 'Not specified'}",
                f"Priorities: {', '.join(lead.get('priorities') or []) or 'Not specified'}",
                f"Preferred Contact: {lead.get('preferred_contact') or 'Not specified'}",
                f"Additional Details: {lead.get('message') or 'Not provided'}",
                f"Submitted At: {lead['created_at']}",
            ]
        )
    )
    _send(message, "lead notification")


def send_lead_reply_email(*, recipient: str, subject: str, body: str) -> None:
    """Send an admin-written message; callers must handle delivery failures."""
    if not settings.smtp_username or not settings.smtp_password:
        raise RuntimeError("SMTP is not configured")

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.smtp_from_email
    message["To"] = recipient
    message.set_content(body)

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
        if settings.smtp_use_tls:
            smtp.starttls()
        smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)


def send_tenant_invitation_email(
    email: str,
    applicant_name: str,
    property_name: str,
    activation_token: str,
) -> None:
    if not settings.smtp_username or not settings.smtp_password:
        logger.info("Tenant invitation skipped: SMTP is not configured")
        return
    message = EmailMessage()
    message["Subject"] = f"Activate your APNASTAY account for {property_name}"
    message["From"] = settings.smtp_from_email
    message["To"] = email
    message.set_content(
        f"Hello {applicant_name},\n\nYour booking application for {property_name} has been accepted. "
        f"Activate your invitation-only tenant account here:\n{settings.frontend_url}/tenant/activate/{activation_token}\n\n"
        "This link expires automatically. APNASTAY will never ask for identity documents through this activation link."
    )
    _send(message, "tenant invitation")
