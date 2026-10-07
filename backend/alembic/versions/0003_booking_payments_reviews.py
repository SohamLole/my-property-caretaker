"""Add public booking, Razorpay gateway state, and verified-stay reviews."""

from alembic import op
import sqlalchemy as sa


revision = "0003_booking_payments_reviews"
down_revision = "0002_corporate_billing_portal"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("properties") as batch:
        batch.add_column(sa.Column("slug", sa.String(180)))
        batch.add_column(sa.Column("ownership_type", sa.String(24), nullable=False, server_default="APNASTAY"))
        batch.add_column(sa.Column("public_summary", sa.Text()))
        batch.add_column(sa.Column("address_area", sa.String(180)))
        batch.add_column(sa.Column("public_listing_enabled", sa.Boolean(), nullable=False, server_default=sa.false()))
        batch.add_column(sa.Column("booking_cta_mode", sa.String(32), nullable=False, server_default="REQUEST_TO_BOOK"))
        batch.add_column(sa.Column("payment_requirement_type", sa.String(40), nullable=False, server_default="NONE"))
        batch.add_column(sa.Column("payment_requirement_amount", sa.Numeric(12, 2)))
        batch.create_index("ix_properties_slug", ["slug"], unique=True)
        batch.create_index("ix_properties_ownership", ["ownership_type"])
        batch.create_index("ix_properties_public", ["public_listing_enabled"])
    with op.batch_alter_table("tenants") as batch:
        batch.add_column(sa.Column("user_id", sa.String(36)))
        batch.create_foreign_key("fk_tenants_user", "users", ["user_id"], ["id"], ondelete="SET NULL")
        batch.create_index("ix_tenants_user", ["user_id"], unique=True)

    op.create_table("partner_organizations", sa.Column("id", sa.String(36), primary_key=True), sa.Column("name", sa.String(255), nullable=False))
    op.create_table(
        "partner_memberships", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("partner_organization_id", sa.String(36), sa.ForeignKey("partner_organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(32), nullable=False), sa.Column("status", sa.String(24), nullable=False),
        sa.UniqueConstraint("partner_organization_id", "user_id"),
    )
    op.create_index("ix_partner_memberships_org", "partner_memberships", ["partner_organization_id"])
    op.create_index("ix_partner_memberships_user", "partner_memberships", ["user_id"])
    op.create_table(
        "partner_properties", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("partner_organization_id", sa.String(36), sa.ForeignKey("partner_organizations.id", ondelete="CASCADE"), nullable=False),
        sa.Column("property_id", sa.String(36), sa.ForeignKey("properties.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.UniqueConstraint("partner_organization_id", "property_id"),
    )
    op.create_index("ix_partner_properties_org", "partner_properties", ["partner_organization_id"])
    op.create_index("ix_partner_properties_property", "partner_properties", ["property_id"])
    op.create_table(
        "property_admin_memberships", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("property_id", sa.String(36), sa.ForeignKey("properties.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("status", sa.String(24), nullable=False), sa.UniqueConstraint("property_id", "user_id"),
    )
    op.create_index("ix_property_admin_property", "property_admin_memberships", ["property_id"])
    op.create_index("ix_property_admin_user", "property_admin_memberships", ["user_id"])
    op.create_table(
        "room_offerings", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("property_id", sa.String(36), sa.ForeignKey("properties.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False), sa.Column("description", sa.Text()),
        sa.Column("monthly_rent", sa.Numeric(12, 2), nullable=False), sa.Column("active", sa.Boolean(), nullable=False),
    )
    op.create_index("ix_room_offerings_property", "room_offerings", ["property_id"])
    op.create_index("ix_room_offerings_active", "room_offerings", ["active"])
    op.create_table(
        "bed_inventory_units", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("property_id", sa.String(36), sa.ForeignKey("properties.id", ondelete="CASCADE"), nullable=False),
        sa.Column("room_offering_id", sa.String(36), sa.ForeignKey("room_offerings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("internal_label", sa.String(120), nullable=False), sa.Column("status", sa.String(24), nullable=False),
    )
    op.create_index("ix_beds_property", "bed_inventory_units", ["property_id"])
    op.create_index("ix_beds_offering", "bed_inventory_units", ["room_offering_id"])
    op.create_index("ix_beds_status", "bed_inventory_units", ["status"])
    op.create_table(
        "booking_applications", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("public_reference", sa.String(32), nullable=False, unique=True),
        sa.Column("property_id", sa.String(36), sa.ForeignKey("properties.id"), nullable=False),
        sa.Column("room_offering_id", sa.String(36), sa.ForeignKey("room_offerings.id"), nullable=False),
        sa.Column("intended_check_in", sa.Date(), nullable=False), sa.Column("expected_checkout", sa.Date()),
        sa.Column("full_name", sa.String(255), nullable=False), sa.Column("email", sa.String(255), nullable=False),
        sa.Column("mobile", sa.String(32), nullable=False), sa.Column("message", sa.Text()),
        sa.Column("status", sa.String(32), nullable=False), sa.Column("source_ip_hash", sa.String(64)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    for name, cols in (("ix_booking_reference", ["public_reference"]), ("ix_booking_property", ["property_id"]), ("ix_booking_offering", ["room_offering_id"]), ("ix_booking_email", ["email"]), ("ix_booking_status", ["status"]), ("ix_booking_created", ["created_at"])):
        op.create_index(name, "booking_applications", cols, unique=name == "ix_booking_reference")
    op.create_table(
        "booking_status_history", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("booking_application_id", sa.String(36), sa.ForeignKey("booking_applications.id", ondelete="CASCADE"), nullable=False),
        sa.Column("from_status", sa.String(32)), sa.Column("to_status", sa.String(32), nullable=False),
        sa.Column("actor_user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL")), sa.Column("note", sa.String(500)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_booking_history_application", "booking_status_history", ["booking_application_id"])
    op.create_table(
        "inventory_holds", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("booking_application_id", sa.String(36), sa.ForeignKey("booking_applications.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("bed_inventory_unit_id", sa.String(36), sa.ForeignKey("bed_inventory_units.id"), nullable=False),
        sa.Column("status", sa.String(24), nullable=False), sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_holds_booking", "inventory_holds", ["booking_application_id"])
    op.create_index("ix_holds_bed", "inventory_holds", ["bed_inventory_unit_id"])
    op.create_index("ix_holds_status", "inventory_holds", ["status"])
    op.create_index("ix_holds_expiry", "inventory_holds", ["expires_at"])
    op.create_table(
        "reservations", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("booking_application_id", sa.String(36), sa.ForeignKey("booking_applications.id"), nullable=False, unique=True),
        sa.Column("bed_inventory_unit_id", sa.String(36), sa.ForeignKey("bed_inventory_units.id"), nullable=False, unique=True),
        sa.Column("tenant_id", sa.String(36), sa.ForeignKey("tenants.id")), sa.Column("status", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_reservations_booking", "reservations", ["booking_application_id"])
    op.create_index("ix_reservations_bed", "reservations", ["bed_inventory_unit_id"])
    op.create_index("ix_reservations_tenant", "reservations", ["tenant_id"])
    op.create_index("ix_reservations_status", "reservations", ["status"])
    op.create_table(
        "tenant_invitations", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("booking_application_id", sa.String(36), sa.ForeignKey("booking_applications.id"), nullable=False, unique=True),
        sa.Column("email", sa.String(255), nullable=False), sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("invited_by_user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False), sa.Column("activated_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_tenant_invites_booking", "tenant_invitations", ["booking_application_id"])
    op.create_index("ix_tenant_invites_email", "tenant_invitations", ["email"])
    op.create_index("ix_tenant_invites_expiry", "tenant_invitations", ["expires_at"])

    with op.batch_alter_table("billing_accounts") as batch:
        batch.alter_column("corporate_account_id", existing_type=sa.String(36), nullable=True)
        batch.add_column(sa.Column("tenant_id", sa.String(36)))
        batch.create_foreign_key("fk_billing_accounts_tenant", "tenants", ["tenant_id"], ["id"], ondelete="CASCADE")
        batch.create_index("ix_billing_accounts_tenant", ["tenant_id"], unique=True)
    with op.batch_alter_table("invoices") as batch:
        batch.alter_column("tenancy_id", existing_type=sa.String(36), nullable=True)
        batch.add_column(sa.Column("booking_application_id", sa.String(36)))
        batch.add_column(sa.Column("purpose", sa.String(48), nullable=False, server_default="ACCOMMODATION"))
        batch.create_foreign_key("fk_invoices_booking", "booking_applications", ["booking_application_id"], ["id"])
        batch.create_index("ix_invoices_booking", ["booking_application_id"])
    with op.batch_alter_table("payments") as batch:
        batch.add_column(sa.Column("gateway_attempt_id", sa.String(36)))
        batch.create_index("ix_payments_gateway_attempt", ["gateway_attempt_id"], unique=True)

    op.create_table(
        "gateway_orders", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("billing_account_id", sa.String(36), sa.ForeignKey("billing_accounts.id"), nullable=False),
        sa.Column("invoice_id", sa.String(36), sa.ForeignKey("invoices.id"), nullable=False),
        sa.Column("provider", sa.String(24), nullable=False), sa.Column("provider_order_id", sa.String(100), nullable=False, unique=True),
        sa.Column("idempotency_key", sa.String(100), nullable=False, unique=True), sa.Column("amount_subunits", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(3), nullable=False), sa.Column("purpose", sa.String(48), nullable=False), sa.Column("status", sa.String(32), nullable=False),
        sa.Column("ledger_payment_id", sa.String(36), sa.ForeignKey("payments.id"), unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    for name, cols, unique in (("ix_gateway_orders_billing", ["billing_account_id"], False), ("ix_gateway_orders_invoice", ["invoice_id"], False), ("ix_gateway_orders_provider_id", ["provider_order_id"], True), ("ix_gateway_orders_status", ["status"], False)):
        op.create_index(name, "gateway_orders", cols, unique=unique)
    op.create_table(
        "gateway_payment_attempts", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("gateway_order_id", sa.String(36), sa.ForeignKey("gateway_orders.id", ondelete="CASCADE"), nullable=False),
        sa.Column("provider_payment_id", sa.String(100), unique=True), sa.Column("status", sa.String(32), nullable=False),
        sa.Column("signature_verified", sa.Boolean(), nullable=False), sa.Column("failure_code", sa.String(80)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_gateway_attempts_order", "gateway_payment_attempts", ["gateway_order_id"])
    op.create_index("ix_gateway_attempts_payment", "gateway_payment_attempts", ["provider_payment_id"], unique=True)
    op.create_index("ix_gateway_attempts_status", "gateway_payment_attempts", ["status"])
    op.create_table(
        "gateway_events", sa.Column("id", sa.String(36), primary_key=True), sa.Column("provider", sa.String(24), nullable=False),
        sa.Column("provider_event_id", sa.String(120), nullable=False, unique=True), sa.Column("event_type", sa.String(80), nullable=False),
        sa.Column("payload_sha256", sa.String(64), nullable=False), sa.Column("processing_status", sa.String(24), nullable=False),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")), sa.Column("processed_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_gateway_events_provider_id", "gateway_events", ["provider_event_id"], unique=True)
    op.create_index("ix_gateway_events_type", "gateway_events", ["event_type"])
    op.create_table(
        "reviews", sa.Column("id", sa.String(36), primary_key=True), sa.Column("tenancy_id", sa.String(36), sa.ForeignKey("tenancies.id"), nullable=False, unique=True),
        sa.Column("tenant_id", sa.String(36), sa.ForeignKey("tenants.id"), nullable=False), sa.Column("property_id", sa.String(36), sa.ForeignKey("properties.id"), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False), sa.Column("review_text", sa.Text(), nullable=False), sa.Column("moderation_status", sa.String(24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")), sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    for name, cols in (("ix_reviews_tenancy", ["tenancy_id"]), ("ix_reviews_tenant", ["tenant_id"]), ("ix_reviews_property", ["property_id"]), ("ix_reviews_status", ["moderation_status"])):
        op.create_index(name, "reviews", cols, unique=name == "ix_reviews_tenancy")
    op.create_table(
        "review_moderation_history", sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("review_id", sa.String(36), sa.ForeignKey("reviews.id", ondelete="CASCADE"), nullable=False),
        sa.Column("moderator_user_id", sa.String(36), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("from_status", sa.String(24), nullable=False), sa.Column("to_status", sa.String(24), nullable=False), sa.Column("reason", sa.String(500), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_review_history_review", "review_moderation_history", ["review_id"])
    op.create_table(
        "audit_events", sa.Column("id", sa.String(36), primary_key=True), sa.Column("actor_user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("event_type", sa.String(80), nullable=False), sa.Column("entity_type", sa.String(60), nullable=False), sa.Column("entity_id", sa.String(36), nullable=False),
        sa.Column("detail", sa.String(500), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_audit_actor", "audit_events", ["actor_user_id"])
    op.create_index("ix_audit_type", "audit_events", ["event_type"])
    op.create_index("ix_audit_entity", "audit_events", ["entity_id"])
    op.create_index("ix_audit_created", "audit_events", ["created_at"])


def downgrade() -> None:
    for table in ["audit_events", "review_moderation_history", "reviews", "gateway_events", "gateway_payment_attempts", "gateway_orders"]:
        op.drop_table(table)
    with op.batch_alter_table("payments") as batch:
        batch.drop_index("ix_payments_gateway_attempt")
        batch.drop_column("gateway_attempt_id")
    with op.batch_alter_table("invoices") as batch:
        batch.drop_index("ix_invoices_booking")
        batch.drop_constraint("fk_invoices_booking", type_="foreignkey")
        batch.drop_column("purpose")
        batch.drop_column("booking_application_id")
        batch.alter_column("tenancy_id", existing_type=sa.String(36), nullable=False)
    with op.batch_alter_table("billing_accounts") as batch:
        batch.drop_index("ix_billing_accounts_tenant")
        batch.drop_constraint("fk_billing_accounts_tenant", type_="foreignkey")
        batch.drop_column("tenant_id")
        batch.alter_column("corporate_account_id", existing_type=sa.String(36), nullable=False)
    for table in ["tenant_invitations", "reservations", "inventory_holds", "booking_status_history", "booking_applications", "bed_inventory_units", "room_offerings", "property_admin_memberships", "partner_properties", "partner_memberships", "partner_organizations"]:
        op.drop_table(table)
    with op.batch_alter_table("tenants") as batch:
        batch.drop_index("ix_tenants_user")
        batch.drop_constraint("fk_tenants_user", type_="foreignkey")
        batch.drop_column("user_id")
    with op.batch_alter_table("properties") as batch:
        batch.drop_index("ix_properties_public")
        batch.drop_index("ix_properties_ownership")
        batch.drop_index("ix_properties_slug")
        for column in ["payment_requirement_amount", "payment_requirement_type", "booking_cta_mode", "public_listing_enabled", "address_area", "public_summary", "ownership_type", "slug"]:
            batch.drop_column(column)
