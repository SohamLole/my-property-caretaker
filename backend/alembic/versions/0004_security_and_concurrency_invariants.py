"""Enforce ownership, occupancy, accounting, and audit invariants.

Revision ID: 0004_security_invariants
Revises: 0003_booking_payments_reviews
"""

from alembic import op
import sqlalchemy as sa


revision = "0004_security_invariants"
down_revision = "0003_booking_payments_reviews"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1 FROM property_admin_memberships pam
            JOIN properties p ON p.id = pam.property_id
            WHERE p.ownership_type <> 'APNASTAY'
          ) THEN
            RAISE EXCEPTION 'Existing Property Admin assignment targets a non-APNASTAY property';
          END IF;
          IF EXISTS (
            SELECT 1 FROM partner_properties pp
            JOIN properties p ON p.id = pp.property_id
            WHERE p.ownership_type <> 'PARTNER'
          ) THEN
            RAISE EXCEPTION 'Existing Partner assignment targets a non-PARTNER property';
          END IF;
        END
        $$
        """
    )
    op.create_check_constraint(
        "ck_billing_account_single_owner",
        "billing_accounts",
        "(corporate_account_id IS NOT NULL) <> (tenant_id IS NOT NULL)",
    )
    op.create_check_constraint("ck_reviews_rating", "reviews", "rating BETWEEN 1 AND 5")
    op.create_foreign_key(
        "fk_payments_gateway_attempt",
        "payments",
        "gateway_payment_attempts",
        ["gateway_attempt_id"],
        ["id"],
    )

    # Historical and cancelled reservations must not make a bed unusable forever.
    # Only simultaneously active occupancy states are mutually exclusive.
    op.drop_index("ix_reservations_bed", table_name="reservations")
    op.drop_constraint(
        "reservations_bed_inventory_unit_id_key",
        "reservations",
        type_="unique",
    )
    op.create_index(
        "ix_reservations_bed_inventory_unit_id",
        "reservations",
        ["bed_inventory_unit_id"],
    )
    op.create_index(
        "uq_reservations_active_bed",
        "reservations",
        ["bed_inventory_unit_id"],
        unique=True,
        postgresql_where=sa.text(
            "status IN ('AWAITING_PAYMENT', 'CONFIRMED', 'ACTIVE')"
        ),
    )
    op.create_index(
        "uq_inventory_holds_active_bed",
        "inventory_holds",
        ["bed_inventory_unit_id"],
        unique=True,
        postgresql_where=sa.text("status = 'ACTIVE'"),
    )
    op.create_index(
        "uq_property_admin_active_user",
        "property_admin_memberships",
        ["user_id"],
        unique=True,
        postgresql_where=sa.text("status = 'ACTIVE'"),
    )

    op.execute(
        """
        CREATE FUNCTION apnastay_enforce_property_membership_ownership()
        RETURNS trigger LANGUAGE plpgsql AS $$
        DECLARE expected_ownership text;
        BEGIN
          expected_ownership := CASE TG_TABLE_NAME
            WHEN 'property_admin_memberships' THEN 'APNASTAY'
            WHEN 'partner_properties' THEN 'PARTNER'
          END;
          IF NOT EXISTS (
            SELECT 1 FROM properties
            WHERE id = NEW.property_id AND ownership_type = expected_ownership
          ) THEN
            RAISE EXCEPTION '% requires a % property', TG_TABLE_NAME, expected_ownership;
          END IF;
          RETURN NEW;
        END
        $$
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_property_admin_ownership
        BEFORE INSERT OR UPDATE OF property_id ON property_admin_memberships
        FOR EACH ROW EXECUTE FUNCTION apnastay_enforce_property_membership_ownership()
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_partner_property_ownership
        BEFORE INSERT OR UPDATE OF property_id ON partner_properties
        FOR EACH ROW EXECUTE FUNCTION apnastay_enforce_property_membership_ownership()
        """
    )
    op.execute(
        """
        CREATE FUNCTION apnastay_prevent_invalid_ownership_change()
        RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.ownership_type <> OLD.ownership_type THEN
            IF EXISTS (SELECT 1 FROM property_admin_memberships WHERE property_id = NEW.id)
               AND NEW.ownership_type <> 'APNASTAY' THEN
              RAISE EXCEPTION 'Property Admin assignments require APNASTAY ownership';
            END IF;
            IF EXISTS (SELECT 1 FROM partner_properties WHERE property_id = NEW.id)
               AND NEW.ownership_type <> 'PARTNER' THEN
              RAISE EXCEPTION 'Partner assignments require PARTNER ownership';
            END IF;
          END IF;
          RETURN NEW;
        END
        $$
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_property_ownership_change
        BEFORE UPDATE OF ownership_type ON properties
        FOR EACH ROW EXECUTE FUNCTION apnastay_prevent_invalid_ownership_change()
        """
    )
    op.execute(
        """
        CREATE FUNCTION apnastay_reject_audit_mutation()
        RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'Audit events are append-only';
        END
        $$
        """
    )
    for table in ("audit_events", "corporate_audit_events"):
        op.execute(
            f"CREATE TRIGGER trg_{table}_append_only "
            f"BEFORE UPDATE OR DELETE ON {table} "
            "FOR EACH ROW EXECUTE FUNCTION apnastay_reject_audit_mutation()"
        )


def downgrade() -> None:
    for table in ("corporate_audit_events", "audit_events"):
        op.execute(f"DROP TRIGGER IF EXISTS trg_{table}_append_only ON {table}")
    op.execute("DROP FUNCTION IF EXISTS apnastay_reject_audit_mutation()")
    op.execute("DROP TRIGGER IF EXISTS trg_property_ownership_change ON properties")
    op.execute("DROP FUNCTION IF EXISTS apnastay_prevent_invalid_ownership_change()")
    op.execute(
        "DROP TRIGGER IF EXISTS trg_partner_property_ownership ON partner_properties"
    )
    op.execute(
        "DROP TRIGGER IF EXISTS trg_property_admin_ownership ON property_admin_memberships"
    )
    op.execute("DROP FUNCTION IF EXISTS apnastay_enforce_property_membership_ownership()")

    op.drop_index("uq_property_admin_active_user", table_name="property_admin_memberships")
    op.drop_index("uq_inventory_holds_active_bed", table_name="inventory_holds")
    op.drop_index("uq_reservations_active_bed", table_name="reservations")
    op.drop_index("ix_reservations_bed_inventory_unit_id", table_name="reservations")
    op.create_unique_constraint(
        "reservations_bed_inventory_unit_id_key",
        "reservations",
        ["bed_inventory_unit_id"],
    )
    op.create_index(
        "ix_reservations_bed",
        "reservations",
        ["bed_inventory_unit_id"],
        unique=True,
    )
    op.drop_constraint("fk_payments_gateway_attempt", "payments", type_="foreignkey")
    op.drop_constraint("ck_reviews_rating", "reviews", type_="check")
    op.drop_constraint(
        "ck_billing_account_single_owner", "billing_accounts", type_="check"
    )
