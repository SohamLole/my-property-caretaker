import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import JSON, Boolean, CheckConstraint, Date, DateTime, ForeignKey, Index, Numeric, String, Text, UniqueConstraint, func, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    name: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(32), index=True, default="client")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    updated_leads: Mapped[list["Lead"]] = relationship(
        back_populates="updated_by",
        foreign_keys="Lead.updated_by_user_id",
    )


class Lead(Base):
    __tablename__ = "leads"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255))
    email: Mapped[str] = mapped_column(String(255), index=True)
    phone: Mapped[str] = mapped_column(String(64))
    property_location: Mapped[str] = mapped_column(String(255))
    property_type: Mapped[str | None] = mapped_column(String(120), nullable=True)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    services_requested: Mapped[list[str]] = mapped_column(JSON, default=list, server_default=text("'[]'"), nullable=False)
    current_stage: Mapped[str | None] = mapped_column(String(120), nullable=True)
    preferred_timing: Mapped[str | None] = mapped_column(String(120), nullable=True)
    priorities: Mapped[list[str]] = mapped_column(JSON, default=list, server_default=text("'[]'"), nullable=False)
    preferred_contact: Mapped[str | None] = mapped_column(String(32), nullable=True)
    status: Mapped[str] = mapped_column(String(32), index=True, default="new")
    updated_by_user_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        index=True,
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    updated_by: Mapped[User | None] = relationship(
        back_populates="updated_leads",
        foreign_keys=[updated_by_user_id],
    )


class LeadOutboundMessage(Base):
    __tablename__ = "lead_outbound_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    lead_id: Mapped[str] = mapped_column(String(36), ForeignKey("leads.id", ondelete="CASCADE"), index=True)
    sender_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    recipient_email: Mapped[str] = mapped_column(String(255))
    subject: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    delivery_status: Mapped[str] = mapped_column(String(16), default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True, nullable=False)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


def new_id() -> str:
    return str(uuid.uuid4())


class CorporateAccount(Base):
    __tablename__ = "corporate_accounts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    legal_name: Mapped[str] = mapped_column(String(255))
    billing_address: Mapped[str] = mapped_column(Text)
    billing_contact: Mapped[str] = mapped_column(String(255))
    billing_email: Mapped[str] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(64), nullable=True)
    payment_terms_days: Mapped[int | None] = mapped_column(nullable=True)
    cost_center_convention: Mapped[str | None] = mapped_column(String(255), nullable=True)
    po_agreement_reference: Mapped[str | None] = mapped_column(String(120), nullable=True)
    gstin: Mapped[str | None] = mapped_column(String(32), nullable=True)
    pan: Mapped[str | None] = mapped_column(String(16), nullable=True)
    tan: Mapped[str | None] = mapped_column(String(16), nullable=True)
    tax_identifiers_required: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CorporateMembership(Base):
    __tablename__ = "corporate_memberships"
    __table_args__ = (UniqueConstraint("corporate_account_id", "user_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    corporate_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("corporate_accounts.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(32), index=True)
    status: Mapped[str] = mapped_column(String(24), default="ACTIVE")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CorporateInvitation(Base):
    __tablename__ = "corporate_invitations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    corporate_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("corporate_accounts.id", ondelete="CASCADE"), index=True)
    email: Mapped[str] = mapped_column(String(255), index=True)
    role: Mapped[str] = mapped_column(String(32))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    invited_by_membership_id: Mapped[str] = mapped_column(String(36), ForeignKey("corporate_memberships.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Property(Base):
    __tablename__ = "properties"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(255))
    city: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str | None] = mapped_column(String(180), nullable=True, unique=True, index=True)
    ownership_type: Mapped[str] = mapped_column(String(24), default="APNASTAY", index=True)
    public_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    address_area: Mapped[str | None] = mapped_column(String(180), nullable=True)
    public_listing_enabled: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    booking_cta_mode: Mapped[str] = mapped_column(String(32), default="REQUEST_TO_BOOK")
    payment_requirement_type: Mapped[str] = mapped_column(String(40), default="NONE")
    payment_requirement_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)


class Tenant(Base):
    __tablename__ = "tenants"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    display_name: Mapped[str] = mapped_column(String(255))
    user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, unique=True, index=True)


class Tenancy(Base):
    __tablename__ = "tenancies"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id"), index=True)
    property_id: Mapped[str] = mapped_column(String(36), ForeignKey("properties.id"), index=True)
    start_date: Mapped[date] = mapped_column(Date)
    expected_checkout: Mapped[date | None] = mapped_column(Date, nullable=True)
    monthly_rent: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    status: Mapped[str] = mapped_column(String(24), index=True)


class BillingAccount(Base):
    __tablename__ = "billing_accounts"
    __table_args__ = (
        CheckConstraint(
            "(corporate_account_id IS NOT NULL) <> (tenant_id IS NOT NULL)",
            name="ck_billing_account_single_owner",
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    corporate_account_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("corporate_accounts.id", ondelete="CASCADE"), nullable=True, index=True)
    tenant_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("tenants.id", ondelete="CASCADE"), nullable=True, unique=True, index=True)
    account_reference: Mapped[str] = mapped_column(String(80), unique=True)
    currency: Mapped[str] = mapped_column(String(3), default="INR")


class TenancyBillingResponsibility(Base):
    __tablename__ = "tenancy_billing_responsibilities"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    tenancy_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenancies.id", ondelete="CASCADE"), index=True)
    billing_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("billing_accounts.id", ondelete="CASCADE"), index=True)
    monthly_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    employee_reference: Mapped[str] = mapped_column(String(100), index=True)
    cost_center: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    department: Mapped[str | None] = mapped_column(String(120), nullable=True)
    purchase_order_reference: Mapped[str | None] = mapped_column(String(120), nullable=True)
    effective_from: Mapped[date] = mapped_column(Date)
    effective_to: Mapped[date | None] = mapped_column(Date, nullable=True)


class Invoice(Base):
    __tablename__ = "invoices"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    billing_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("billing_accounts.id", ondelete="CASCADE"), index=True)
    tenancy_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("tenancies.id"), nullable=True, index=True)
    booking_application_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("booking_applications.id"), nullable=True, index=True)
    purpose: Mapped[str] = mapped_column(String(48), default="ACCOMMODATION")
    invoice_number: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    period_start: Mapped[date] = mapped_column(Date, index=True)
    period_end: Mapped[date] = mapped_column(Date)
    issued_date: Mapped[date] = mapped_column(Date)
    due_date: Mapped[date] = mapped_column(Date, index=True)
    corporate_responsibility: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    adjustment_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    recognized_withholding: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    amount_paid: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    outstanding_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    status: Mapped[str] = mapped_column(String(24), index=True)


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    billing_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("billing_accounts.id", ondelete="CASCADE"), index=True)
    payment_date: Mapped[date] = mapped_column(Date, index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    method: Mapped[str] = mapped_column(String(40))
    reference: Mapped[str] = mapped_column(String(120), unique=True)
    status: Mapped[str] = mapped_column(String(24), index=True)
    unallocated_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0)
    reversal_status: Mapped[str | None] = mapped_column(String(24), nullable=True)
    gateway_attempt_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey(
            "gateway_payment_attempts.id",
            name="fk_payments_gateway_attempt",
            use_alter=True,
        ),
        nullable=True,
        unique=True,
        index=True,
    )


class PaymentAllocation(Base):
    __tablename__ = "payment_allocations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    payment_id: Mapped[str] = mapped_column(String(36), ForeignKey("payments.id", ondelete="CASCADE"), index=True)
    invoice_id: Mapped[str] = mapped_column(String(36), ForeignKey("invoices.id", ondelete="CASCADE"), index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))


class Receipt(Base):
    __tablename__ = "receipts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    billing_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("billing_accounts.id", ondelete="CASCADE"), index=True)
    payment_id: Mapped[str] = mapped_column(String(36), ForeignKey("payments.id", ondelete="CASCADE"), unique=True, index=True)
    receipt_number: Mapped[str] = mapped_column(String(80), unique=True)
    issued_date: Mapped[date] = mapped_column(Date)


class SecurityDeposit(Base):
    __tablename__ = "security_deposits"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    billing_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("billing_accounts.id", ondelete="CASCADE"), index=True)
    tenancy_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenancies.id"), index=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    held_status: Mapped[str] = mapped_column(String(24))
    refund_status: Mapped[str] = mapped_column(String(32))


class CorporateAuditEvent(Base):
    __tablename__ = "corporate_audit_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    corporate_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("corporate_accounts.id", ondelete="CASCADE"), index=True)
    actor_membership_id: Mapped[str] = mapped_column(String(36), ForeignKey("corporate_memberships.id"))
    action: Mapped[str] = mapped_column(String(80))
    detail: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PartnerOrganization(Base):
    __tablename__ = "partner_organizations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(255))


class PartnerMembership(Base):
    __tablename__ = "partner_memberships"
    __table_args__ = (UniqueConstraint("partner_organization_id", "user_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    partner_organization_id: Mapped[str] = mapped_column(String(36), ForeignKey("partner_organizations.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    role: Mapped[str] = mapped_column(String(32), default="PARTNER_ADMIN")
    status: Mapped[str] = mapped_column(String(24), default="ACTIVE")


class PartnerProperty(Base):
    __tablename__ = "partner_properties"
    __table_args__ = (UniqueConstraint("partner_organization_id", "property_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    partner_organization_id: Mapped[str] = mapped_column(String(36), ForeignKey("partner_organizations.id", ondelete="CASCADE"), index=True)
    property_id: Mapped[str] = mapped_column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), unique=True, index=True)


class PropertyAdminMembership(Base):
    __tablename__ = "property_admin_memberships"
    __table_args__ = (
        UniqueConstraint("property_id", "user_id"),
        Index(
            "uq_property_admin_active_user",
            "user_id",
            unique=True,
            postgresql_where=text("status = 'ACTIVE'"),
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    property_id: Mapped[str] = mapped_column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(24), default="ACTIVE")


class RoomOffering(Base):
    __tablename__ = "room_offerings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    property_id: Mapped[str] = mapped_column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    monthly_rent: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)


class BedInventoryUnit(Base):
    __tablename__ = "bed_inventory_units"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    property_id: Mapped[str] = mapped_column(String(36), ForeignKey("properties.id", ondelete="CASCADE"), index=True)
    room_offering_id: Mapped[str] = mapped_column(String(36), ForeignKey("room_offerings.id", ondelete="CASCADE"), index=True)
    internal_label: Mapped[str] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(24), default="AVAILABLE", index=True)


class BookingApplication(Base):
    __tablename__ = "booking_applications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    public_reference: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    property_id: Mapped[str] = mapped_column(String(36), ForeignKey("properties.id"), index=True)
    room_offering_id: Mapped[str] = mapped_column(String(36), ForeignKey("room_offerings.id"), index=True)
    intended_check_in: Mapped[date] = mapped_column(Date)
    expected_checkout: Mapped[date | None] = mapped_column(Date, nullable=True)
    full_name: Mapped[str] = mapped_column(String(255))
    email: Mapped[str] = mapped_column(String(255), index=True)
    mobile: Mapped[str] = mapped_column(String(32))
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="SUBMITTED", index=True)
    source_ip_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class BookingStatusHistory(Base):
    __tablename__ = "booking_status_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    booking_application_id: Mapped[str] = mapped_column(String(36), ForeignKey("booking_applications.id", ondelete="CASCADE"), index=True)
    from_status: Mapped[str | None] = mapped_column(String(32), nullable=True)
    to_status: Mapped[str] = mapped_column(String(32))
    actor_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class InventoryHold(Base):
    __tablename__ = "inventory_holds"
    __table_args__ = (
        Index(
            "uq_inventory_holds_active_bed",
            "bed_inventory_unit_id",
            unique=True,
            postgresql_where=text("status = 'ACTIVE'"),
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    booking_application_id: Mapped[str] = mapped_column(String(36), ForeignKey("booking_applications.id", ondelete="CASCADE"), unique=True, index=True)
    bed_inventory_unit_id: Mapped[str] = mapped_column(String(36), ForeignKey("bed_inventory_units.id"), index=True)
    status: Mapped[str] = mapped_column(String(24), default="ACTIVE", index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Reservation(Base):
    __tablename__ = "reservations"
    __table_args__ = (
        Index(
            "uq_reservations_active_bed",
            "bed_inventory_unit_id",
            unique=True,
            postgresql_where=text("status IN ('AWAITING_PAYMENT', 'CONFIRMED', 'ACTIVE')"),
        ),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    booking_application_id: Mapped[str] = mapped_column(String(36), ForeignKey("booking_applications.id"), unique=True, index=True)
    bed_inventory_unit_id: Mapped[str] = mapped_column(String(36), ForeignKey("bed_inventory_units.id"), index=True)
    tenant_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("tenants.id"), nullable=True, index=True)
    status: Mapped[str] = mapped_column(String(32), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class TenantInvitation(Base):
    __tablename__ = "tenant_invitations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    booking_application_id: Mapped[str] = mapped_column(String(36), ForeignKey("booking_applications.id"), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(255), index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    invited_by_user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    activated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class GatewayOrder(Base):
    __tablename__ = "gateway_orders"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    billing_account_id: Mapped[str] = mapped_column(String(36), ForeignKey("billing_accounts.id"), index=True)
    invoice_id: Mapped[str] = mapped_column(String(36), ForeignKey("invoices.id"), index=True)
    provider: Mapped[str] = mapped_column(String(24), default="RAZORPAY")
    provider_order_id: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    idempotency_key: Mapped[str] = mapped_column(String(100), unique=True)
    amount_subunits: Mapped[int] = mapped_column()
    currency: Mapped[str] = mapped_column(String(3))
    purpose: Mapped[str] = mapped_column(String(48))
    status: Mapped[str] = mapped_column(String(32), index=True)
    ledger_payment_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("payments.id"), nullable=True, unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class GatewayPaymentAttempt(Base):
    __tablename__ = "gateway_payment_attempts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    gateway_order_id: Mapped[str] = mapped_column(String(36), ForeignKey("gateway_orders.id", ondelete="CASCADE"), index=True)
    provider_payment_id: Mapped[str | None] = mapped_column(String(100), nullable=True, unique=True, index=True)
    status: Mapped[str] = mapped_column(String(32), index=True)
    signature_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    failure_code: Mapped[str | None] = mapped_column(String(80), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class GatewayEvent(Base):
    __tablename__ = "gateway_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    provider: Mapped[str] = mapped_column(String(24))
    provider_event_id: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    event_type: Mapped[str] = mapped_column(String(80), index=True)
    payload_sha256: Mapped[str] = mapped_column(String(64))
    processing_status: Mapped[str] = mapped_column(String(24))
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        UniqueConstraint("tenancy_id"),
        CheckConstraint("rating BETWEEN 1 AND 5", name="ck_reviews_rating"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    tenancy_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenancies.id"), index=True)
    tenant_id: Mapped[str] = mapped_column(String(36), ForeignKey("tenants.id"), index=True)
    property_id: Mapped[str] = mapped_column(String(36), ForeignKey("properties.id"), index=True)
    rating: Mapped[int] = mapped_column()
    review_text: Mapped[str] = mapped_column(Text)
    moderation_status: Mapped[str] = mapped_column(String(24), default="PENDING", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ReviewModerationHistory(Base):
    __tablename__ = "review_moderation_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    review_id: Mapped[str] = mapped_column(String(36), ForeignKey("reviews.id", ondelete="CASCADE"), index=True)
    moderator_user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"))
    from_status: Mapped[str] = mapped_column(String(24))
    to_status: Mapped[str] = mapped_column(String(24))
    reason: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_id)
    actor_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    event_type: Mapped[str] = mapped_column(String(80), index=True)
    entity_type: Mapped[str] = mapped_column(String(60))
    entity_id: Mapped[str] = mapped_column(String(36), index=True)
    detail: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)

