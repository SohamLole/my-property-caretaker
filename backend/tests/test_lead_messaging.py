"""Admin-only consultation messaging and delivery-state regression tests."""

from types import SimpleNamespace

import pytest
from fastapi import HTTPException, Request, Response
from pydantic import ValidationError
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import leads
from app.integrations import email as email_adapter
from app.database import Base
from app.models import Lead, LeadOutboundMessage, User
from app.schemas import LeadMessageCreate


@pytest.fixture
def portal(monkeypatch):
    engine = create_engine(
        "sqlite+pysqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine, tables=[User.__table__, Lead.__table__, LeadOutboundMessage.__table__])
    monkeypatch.setattr(leads, "settings", SimpleNamespace(smtp_username="configured", smtp_password="configured"))
    with Session(engine, expire_on_commit=False) as db:
        admin = User(email="admin@example.com", password_hash="unused", name="Admin", role="admin")
        lead = Lead(name="Asha Rao", email="asha@example.com", phone="+919999999999", property_location="Pune", status="new")
        db.add_all([admin, lead])
        db.commit()
        yield db, lead.id, admin
    engine.dispose()


def request() -> Request:
    return Request({"type": "http", "method": "POST", "path": "/api/leads/message", "headers": [], "client": ("127.0.0.1", 1234)})


def test_admin_message_is_sent_and_audited(portal, monkeypatch):
    db, lead_id, admin = portal
    deliveries = []
    monkeypatch.setattr(leads, "send_lead_reply_email", lambda **data: deliveries.append(data))

    result = leads.send_lead_message(
        lead_id,
        LeadMessageCreate(subject="Your consultation", body="Hello Asha, we can help."),
        request(),
        admin,
        db,
    )

    assert result.delivery_status == "sent"
    assert deliveries == [{"recipient": "asha@example.com", "subject": "Your consultation", "body": "Hello Asha, we can help."}]
    assert db.get(Lead, lead_id).status == "contacted"
    history = leads.list_lead_messages(lead_id, Response(), admin, db)
    assert len(history) == 1
    assert history[0].id == result.id


def test_non_admin_role_is_rejected():
    with pytest.raises(HTTPException) as error:
        leads.require_admin(SimpleNamespace(role="client"))
    assert error.value.status_code == 403


def test_failed_delivery_stays_failed_and_lead_stays_new(portal, monkeypatch):
    db, lead_id, admin = portal

    def fail_delivery(**_):
        raise OSError("SMTP unavailable")

    monkeypatch.setattr(leads, "send_lead_reply_email", fail_delivery)
    with pytest.raises(HTTPException) as error:
        leads.send_lead_message(lead_id, LeadMessageCreate(subject="Hello", body="Message"), request(), admin, db)

    assert error.value.status_code == 503
    assert db.get(Lead, lead_id).status == "new"
    message = db.execute(select(LeadOutboundMessage).where(LeadOutboundMessage.lead_id == lead_id)).scalar_one()
    assert message.delivery_status == "failed"
    assert message.sent_at is None


def test_unconfigured_smtp_does_not_create_a_message(portal, monkeypatch):
    db, lead_id, admin = portal
    monkeypatch.setattr(leads, "settings", SimpleNamespace(smtp_username="", smtp_password=""))

    with pytest.raises(HTTPException) as error:
        leads.send_lead_message(lead_id, LeadMessageCreate(subject="Hello", body="Message"), request(), admin, db)

    assert error.value.status_code == 503
    assert db.execute(select(LeadOutboundMessage)).scalars().all() == []


def test_subject_rejects_header_injection():
    with pytest.raises(ValidationError):
        LeadMessageCreate(subject="Hello\nBcc: someone@example.com", body="Message")


def test_email_adapter_sends_plain_text_to_selected_client(monkeypatch):
    delivered = []

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            assert (host, port, timeout) == ("smtp.example.com", 587, 20)

        def __enter__(self):
            return self

        def __exit__(self, *_):
            return None

        def starttls(self):
            pass

        def login(self, username, password):
            assert (username, password) == ("sender@example.com", "configured")

        def send_message(self, message):
            delivered.append(message)

    monkeypatch.setattr(email_adapter, "settings", SimpleNamespace(
        smtp_username="sender@example.com", smtp_password="configured",
        smtp_from_email="sender@example.com", smtp_host="smtp.example.com",
        smtp_port=587, smtp_use_tls=True,
    ))
    monkeypatch.setattr(email_adapter.smtplib, "SMTP", FakeSMTP)

    email_adapter.send_lead_reply_email(recipient="asha@example.com", subject="Next step", body="Hello Asha")

    assert len(delivered) == 1
    assert delivered[0]["To"] == "asha@example.com"
    assert delivered[0]["Subject"] == "Next step"
    assert delivered[0].get_content().strip() == "Hello Asha"
