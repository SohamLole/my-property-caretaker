from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field


class CorporateContext(BaseModel):
    account_name: str
    account_reference: str
    membership_role: str


class MoneySummary(BaseModel):
    active_sponsored_employees: int
    current_corporate_responsibility: Decimal
    invoices_due: int
    outstanding_amount: Decimal
    unallocated_credit: Decimal


class PropertyBillingSummary(BaseModel):
    property_name: str
    city: str
    sponsored_employees: int
    current_responsibility: Decimal
    outstanding: Decimal


class InvoiceProjection(BaseModel):
    id: str
    invoice_number: str
    employee_reference: str
    employee_name: str
    cost_center: str | None
    property_name: str
    billing_period: str
    corporate_responsibility: Decimal
    adjustment_amount: Decimal
    recognized_withholding: Decimal
    amount_paid: Decimal
    outstanding: Decimal
    due_date: date
    status: str


class AllocationProjection(BaseModel):
    invoice_id: str
    invoice_number: str
    employee_reference: str
    employee_name: str
    amount: Decimal


class PaymentProjection(BaseModel):
    id: str
    payment_date: date
    amount: Decimal
    method: str
    reference: str
    status: str
    unused_credit: Decimal
    reversal_status: str | None
    receipt_id: str | None
    receipt_number: str | None
    allocations: list[AllocationProjection]


class ReceiptProjection(BaseModel):
    id: str
    receipt_number: str
    issued_date: date
    payment_reference: str
    payment_date: date
    payment_amount: Decimal
    method: str
    allocations: list[AllocationProjection]


class DashboardProjection(BaseModel):
    context: CorporateContext
    summary: MoneySummary
    upcoming_invoices: list[InvoiceProjection]
    recent_payments: list[PaymentProjection]
    recent_receipts: list[ReceiptProjection]
    properties: list[PropertyBillingSummary]


class StayProjection(BaseModel):
    id: str
    employee_reference: str
    employee_name: str
    property_name: str
    city: str
    stay_status: str
    stay_start: date
    expected_checkout: date | None
    agreed_rent: Decimal
    company_responsibility: Decimal
    employee_responsibility: Decimal
    cost_center: str | None
    department: str | None
    purchase_order_reference: str | None
    billing_status: str


class DepositProjection(BaseModel):
    id: str
    employee_reference: str
    employee_name: str
    property_name: str
    amount: Decimal
    held_status: str
    payer: str
    refund_status: str


class StatementTotals(BaseModel):
    unallocated_credit: Decimal
    charges: Decimal
    payments: Decimal
    adjustments_and_withholding: Decimal
    outstanding: Decimal


class StatementProjection(BaseModel):
    totals: StatementTotals
    invoices: list[InvoiceProjection]
    available_properties: list[str]
    available_cost_centers: list[str]


class OrganizationProjection(BaseModel):
    legal_name: str
    billing_address: str
    billing_contact: str
    billing_email: EmailStr
    phone: str | None
    payment_terms_days: int | None
    cost_center_convention: str | None
    po_agreement_reference: str | None
    masked_tax_identifiers: dict[str, str]
    tax_identifiers_required: bool
    can_manage: bool


class OrganizationUpdate(BaseModel):
    billing_address: str = Field(min_length=3, max_length=2000)
    billing_contact: str = Field(min_length=1, max_length=255)
    billing_email: EmailStr
    phone: str | None = Field(default=None, max_length=64)
    cost_center_convention: str | None = Field(default=None, max_length=255)
    po_agreement_reference: str | None = Field(default=None, max_length=120)


class TeamMemberProjection(BaseModel):
    membership_id: str
    name: str
    email: EmailStr
    role: str
    status: str


class InvitationProjection(BaseModel):
    id: str
    email: EmailStr
    role: str
    status: str
    expires_at: datetime


class TeamProjection(BaseModel):
    members: list[TeamMemberProjection]
    pending_invitations: list[InvitationProjection]
    can_invite: bool


class InviteInput(BaseModel):
    email: EmailStr
    role: str


class SettingsProjection(BaseModel):
    currency: str
    account_reference: str
    payment_terms_days: int | None
    payment_instructions: str
    online_payments_enabled: bool
    notifications: list[str]
