"""Consultation choices survive submission and migration from old brief strings."""

import importlib.util
from pathlib import Path

from alembic.migration import MigrationContext
from alembic.operations import Operations
from fastapi import BackgroundTasks, Request
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import leads
from app.database import Base
from app.models import Lead, User
from app.schemas import LeadCreate


def test_new_consultation_stores_each_form_answer(monkeypatch):
    engine = create_engine("sqlite+pysqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine, tables=[User.__table__, Lead.__table__])
    monkeypatch.setattr(leads, "enforce_rate_limit", lambda *args, **kwargs: None)
    body = LeadCreate(
        name="Asha Rao", email="asha@example.com", phone="+919999999999",
        property_location="Pune", property_type="Villa", message="Please call after 5 pm.",
        services_requested=["Vacant Property Care", "Will Creation & Execution"],
        current_stage="Ready to begin", preferred_timing="Within a month",
        priorities=["The property is vacant", "Family succession"], preferred_contact="Phone call",
    )
    request = Request({"type": "http", "method": "POST", "path": "/api/leads", "headers": [], "client": ("127.0.0.1", 1234)})
    tasks = BackgroundTasks()
    with Session(engine) as db:
        result = leads.create_lead(body, request, tasks, db)
        stored = db.get(Lead, result.id)
        assert result.services_requested == stored.services_requested == body.services_requested
        assert result.current_stage == stored.current_stage == "Ready to begin"
        assert result.preferred_timing == stored.preferred_timing == "Within a month"
        assert result.priorities == stored.priorities == body.priorities
        assert result.preferred_contact == stored.preferred_contact == "Phone call"
        assert result.message == stored.message == "Please call after 5 pm."
        notification = tasks.tasks[0].args[0]
        assert notification["services_requested"] == body.services_requested
        assert notification["priorities"] == body.priorities
        assert notification["preferred_contact"] == "Phone call"
    engine.dispose()


def test_migration_backfills_old_consultation_choices_without_losing_message(monkeypatch):
    path = Path(__file__).resolve().parents[1] / "alembic" / "versions" / "0007_consultation_form_fields.py"
    spec = importlib.util.spec_from_file_location("consultation_migration", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    engine = create_engine("sqlite+pysqlite://")
    brief = (
        "Services requested: Vacant Property Care, Will Creation & Execution\n"
        "Current stage: Ready to begin\nPreferred timing: Within a month\n"
        "Priorities: The property is vacant, Family succession\n"
        "Preferred contact: Phone call\nAdditional details: Please call after 5 pm."
    )
    with engine.begin() as connection:
        connection.execute(text("CREATE TABLE leads (id VARCHAR(36) PRIMARY KEY, message TEXT)"))
        connection.execute(text("INSERT INTO leads (id, message) VALUES ('old', :brief), ('plain', 'Old unstructured request')"), {"brief": brief})
        monkeypatch.setattr(migration, "op", Operations(MigrationContext.configure(connection)))
        migration.upgrade()
        old = connection.execute(text("SELECT services_requested, current_stage, preferred_timing, priorities, preferred_contact, message FROM leads WHERE id = 'old'")).one()
        plain = connection.execute(text("SELECT services_requested, priorities, message FROM leads WHERE id = 'plain'")).one()
        assert old.services_requested == '["Vacant Property Care", "Will Creation & Execution"]'
        assert old.current_stage == "Ready to begin"
        assert old.preferred_timing == "Within a month"
        assert old.priorities == '["The property is vacant", "Family succession"]'
        assert old.preferred_contact == "Phone call"
        assert old.message == brief
        assert plain.services_requested == "[]"
        assert plain.priorities == "[]"
        assert plain.message == "Old unstructured request"
    engine.dispose()
