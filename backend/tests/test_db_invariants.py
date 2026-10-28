"""Database-enforced authorization and occupancy invariants."""

import uuid

import pytest
from sqlalchemy import select
from sqlalchemy.exc import DBAPIError, IntegrityError

from app.database import SessionLocal
from app.models import (
    AuditEvent,
    BedInventoryUnit,
    BookingApplication,
    InventoryHold,
    PartnerOrganization,
    PartnerProperty,
    Property,
    PropertyAdminMembership,
    Reservation,
    Tenant,
    User,
)
from app.time import utc_now


def test_property_admin_cannot_be_assigned_to_partner_property() -> None:
    with SessionLocal() as db:
        admin = db.execute(select(User).where(User.role == "property_admin")).scalars().first()
        partner_property = db.execute(
            select(Property).where(Property.ownership_type == "PARTNER")
        ).scalars().first()
        assert admin and partner_property
        db.add(
            PropertyAdminMembership(
                user_id=admin.id,
                property_id=partner_property.id,
                status="INACTIVE",
            )
        )
        with pytest.raises(DBAPIError):
            db.flush()
        db.rollback()


def test_partner_cannot_be_assigned_an_apnastay_property() -> None:
    with SessionLocal() as db:
        organization = db.execute(select(PartnerOrganization)).scalars().first()
        apnastay = db.execute(
            select(Property).where(Property.ownership_type == "APNASTAY")
        ).scalars().first()
        assert organization and apnastay
        db.add(
            PartnerProperty(
                partner_organization_id=organization.id,
                property_id=apnastay.id,
            )
        )
        with pytest.raises(DBAPIError):
            db.flush()
        db.rollback()


def test_only_one_active_hold_can_exist_for_a_bed() -> None:
    with SessionLocal() as db:
        bookings = list(db.execute(select(BookingApplication).limit(2)).scalars())
        bed = db.execute(select(BedInventoryUnit)).scalars().first()
        assert len(bookings) == 2 and bed
        expires = utc_now().replace(year=utc_now().year + 1)
        db.add(
            InventoryHold(
                booking_application_id=bookings[0].id,
                bed_inventory_unit_id=bed.id,
                status="ACTIVE",
                expires_at=expires,
            )
        )
        db.flush()
        db.add(
            InventoryHold(
                booking_application_id=bookings[1].id,
                bed_inventory_unit_id=bed.id,
                status="ACTIVE",
                expires_at=expires,
            )
        )
        with pytest.raises(IntegrityError):
            db.flush()
        db.rollback()


def test_cancelled_reservations_do_not_block_future_history() -> None:
    with SessionLocal() as db:
        bookings = list(db.execute(select(BookingApplication).limit(2)).scalars())
        tenants = list(db.execute(select(Tenant).limit(2)).scalars())
        bed = db.execute(select(BedInventoryUnit)).scalars().first()
        assert len(bookings) == 2 and len(tenants) == 2 and bed
        db.add_all(
            [
                Reservation(
                    booking_application_id=bookings[0].id,
                    bed_inventory_unit_id=bed.id,
                    tenant_id=tenants[0].id,
                    status="CANCELLED",
                ),
                Reservation(
                    booking_application_id=bookings[1].id,
                    bed_inventory_unit_id=bed.id,
                    tenant_id=tenants[1].id,
                    status="CANCELLED",
                ),
            ]
        )
        db.flush()
        db.rollback()


def test_audit_events_are_append_only() -> None:
    with SessionLocal() as db:
        event = AuditEvent(
            event_type="TEST_APPEND_ONLY",
            entity_type="Test",
            entity_id=str(uuid.uuid4()),
            detail="Non-sensitive test metadata",
        )
        db.add(event)
        db.commit()
        event.detail = "Attempted mutation"
        with pytest.raises(DBAPIError):
            db.commit()
        db.rollback()

