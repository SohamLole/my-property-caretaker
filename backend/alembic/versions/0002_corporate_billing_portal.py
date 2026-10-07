"""Add corporate accommodation billing portal tables."""

from alembic import op
import sqlalchemy as sa


revision = "0002_corporate_billing_portal"
down_revision = "0001_create_users_and_leads"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "corporate_accounts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("legal_name", sa.String(255), nullable=False),
        sa.Column("billing_address", sa.Text(), nullable=False),
        sa.Column("billing_contact", sa.String(255), nullable=False),
        sa.Column("billing_email", sa.String(255), nullable=False),
        sa.Column("phone", sa.String(64)),
        sa.Column("payment_terms_days", sa.Integer()),
        sa.Column("cost_center_convention", sa.String(255)),
        sa.Column("po_agreement_reference", sa.String(120)),
        sa.Column("gstin", sa.String(32)),
        sa.Column("pan", sa.String(16)),
        sa.Column("tan", sa.String(16)),
        sa.Column("tax_identifiers_required", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_table("properties", sa.Column("id", sa.String(36), primary_key=True), sa.Column("name", sa.String(255), nullable=False), sa.Column("city", sa.String(120), nullable=False))
    op.create_table("tenants", sa.Column("id", sa.String(36), primary_key=True), sa.Column("display_name", sa.String(255), nullable=False))
    op.create_table(
        "corporate_memberships",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("corporate_account_id", sa.String(36), sa.ForeignKey("corporate_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(32), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
        sa.UniqueConstraint("corporate_account_id", "user_id"),
    )
    op.create_index("ix_corporate_memberships_account", "corporate_memberships", ["corporate_account_id"])
    op.create_index("ix_corporate_memberships_user", "corporate_memberships", ["user_id"])
    op.create_index("ix_corporate_memberships_role", "corporate_memberships", ["role"])
    op.create_table(
        "corporate_invitations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("corporate_account_id", sa.String(36), sa.ForeignKey("corporate_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("role", sa.String(32), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("invited_by_membership_id", sa.String(36), sa.ForeignKey("corporate_memberships.id"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_corporate_invitations_account", "corporate_invitations", ["corporate_account_id"])
    op.create_index("ix_corporate_invitations_email", "corporate_invitations", ["email"])
    op.create_table(
        "tenancies",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("tenant_id", sa.String(36), sa.ForeignKey("tenants.id"), nullable=False),
        sa.Column("property_id", sa.String(36), sa.ForeignKey("properties.id"), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("expected_checkout", sa.Date()),
        sa.Column("monthly_rent", sa.Numeric(12, 2), nullable=False),
        sa.Column("status", sa.String(24), nullable=False),
    )
    op.create_index("ix_tenancies_tenant", "tenancies", ["tenant_id"])
    op.create_index("ix_tenancies_property", "tenancies", ["property_id"])
    op.create_index("ix_tenancies_status", "tenancies", ["status"])
    op.create_table(
        "billing_accounts",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("corporate_account_id", sa.String(36), sa.ForeignKey("corporate_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("account_reference", sa.String(80), nullable=False, unique=True),
        sa.Column("currency", sa.String(3), nullable=False),
    )
    op.create_index("ix_billing_accounts_corporate", "billing_accounts", ["corporate_account_id"])
    op.create_table(
        "tenancy_billing_responsibilities",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("tenancy_id", sa.String(36), sa.ForeignKey("tenancies.id", ondelete="CASCADE"), nullable=False),
        sa.Column("billing_account_id", sa.String(36), sa.ForeignKey("billing_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("monthly_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("employee_reference", sa.String(100), nullable=False),
        sa.Column("cost_center", sa.String(100)),
        sa.Column("department", sa.String(120)),
        sa.Column("purchase_order_reference", sa.String(120)),
        sa.Column("effective_from", sa.Date(), nullable=False),
        sa.Column("effective_to", sa.Date()),
    )
    op.create_index("ix_tbr_tenancy", "tenancy_billing_responsibilities", ["tenancy_id"])
    op.create_index("ix_tbr_billing", "tenancy_billing_responsibilities", ["billing_account_id"])
    op.create_index("ix_tbr_employee", "tenancy_billing_responsibilities", ["employee_reference"])
    op.create_index("ix_tbr_cost_center", "tenancy_billing_responsibilities", ["cost_center"])
    op.create_table(
        "invoices",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("billing_account_id", sa.String(36), sa.ForeignKey("billing_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("tenancy_id", sa.String(36), sa.ForeignKey("tenancies.id"), nullable=False), sa.Column("invoice_number", sa.String(80), nullable=False, unique=True),
        sa.Column("period_start", sa.Date(), nullable=False), sa.Column("period_end", sa.Date(), nullable=False), sa.Column("issued_date", sa.Date(), nullable=False), sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("corporate_responsibility", sa.Numeric(12, 2), nullable=False), sa.Column("adjustment_amount", sa.Numeric(12, 2), nullable=False), sa.Column("recognized_withholding", sa.Numeric(12, 2), nullable=False),
        sa.Column("amount_paid", sa.Numeric(12, 2), nullable=False), sa.Column("outstanding_amount", sa.Numeric(12, 2), nullable=False), sa.Column("status", sa.String(24), nullable=False),
    )
    for name, columns in (("ix_invoices_billing", ["billing_account_id"]), ("ix_invoices_tenancy", ["tenancy_id"]), ("ix_invoices_number", ["invoice_number"]), ("ix_invoices_period", ["period_start"]), ("ix_invoices_due", ["due_date"]), ("ix_invoices_status", ["status"])):
        op.create_index(name, "invoices", columns)
    op.create_table(
        "payments",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("billing_account_id", sa.String(36), sa.ForeignKey("billing_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("payment_date", sa.Date(), nullable=False), sa.Column("amount", sa.Numeric(12, 2), nullable=False), sa.Column("method", sa.String(40), nullable=False), sa.Column("reference", sa.String(120), nullable=False, unique=True),
        sa.Column("status", sa.String(24), nullable=False), sa.Column("unallocated_amount", sa.Numeric(12, 2), nullable=False), sa.Column("reversal_status", sa.String(24)),
    )
    op.create_index("ix_payments_billing", "payments", ["billing_account_id"])
    op.create_index("ix_payments_date", "payments", ["payment_date"])
    op.create_index("ix_payments_status", "payments", ["status"])
    op.create_table(
        "payment_allocations",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("payment_id", sa.String(36), sa.ForeignKey("payments.id", ondelete="CASCADE"), nullable=False),
        sa.Column("invoice_id", sa.String(36), sa.ForeignKey("invoices.id", ondelete="CASCADE"), nullable=False), sa.Column("amount", sa.Numeric(12, 2), nullable=False),
    )
    op.create_index("ix_allocations_payment", "payment_allocations", ["payment_id"])
    op.create_index("ix_allocations_invoice", "payment_allocations", ["invoice_id"])
    op.create_table(
        "receipts",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("billing_account_id", sa.String(36), sa.ForeignKey("billing_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("payment_id", sa.String(36), sa.ForeignKey("payments.id", ondelete="CASCADE"), nullable=False, unique=True), sa.Column("receipt_number", sa.String(80), nullable=False, unique=True), sa.Column("issued_date", sa.Date(), nullable=False),
    )
    op.create_index("ix_receipts_billing", "receipts", ["billing_account_id"])
    op.create_index("ix_receipts_payment", "receipts", ["payment_id"])
    op.create_table(
        "security_deposits",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("billing_account_id", sa.String(36), sa.ForeignKey("billing_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("tenancy_id", sa.String(36), sa.ForeignKey("tenancies.id"), nullable=False), sa.Column("amount", sa.Numeric(12, 2), nullable=False), sa.Column("held_status", sa.String(24), nullable=False), sa.Column("refund_status", sa.String(32), nullable=False),
    )
    op.create_index("ix_deposits_billing", "security_deposits", ["billing_account_id"])
    op.create_index("ix_deposits_tenancy", "security_deposits", ["tenancy_id"])
    op.create_table(
        "corporate_audit_events",
        sa.Column("id", sa.String(36), primary_key=True), sa.Column("corporate_account_id", sa.String(36), sa.ForeignKey("corporate_accounts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("actor_membership_id", sa.String(36), sa.ForeignKey("corporate_memberships.id"), nullable=False), sa.Column("action", sa.String(80), nullable=False), sa.Column("detail", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("CURRENT_TIMESTAMP")),
    )
    op.create_index("ix_corporate_audit_account", "corporate_audit_events", ["corporate_account_id"])


def downgrade() -> None:
    for table in ["corporate_audit_events", "security_deposits", "receipts", "payment_allocations", "payments", "invoices", "tenancy_billing_responsibilities", "billing_accounts", "tenancies", "corporate_invitations", "corporate_memberships", "tenants", "properties", "corporate_accounts"]:
        op.drop_table(table)
