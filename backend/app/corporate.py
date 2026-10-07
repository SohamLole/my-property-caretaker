import hashlib
import secrets
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Callable

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.corporate_schemas import (
    AllocationProjection, CorporateContext, DashboardProjection, DepositProjection,
    InvitationProjection, InviteInput, InvoiceProjection, MoneySummary,
    OrganizationProjection, OrganizationUpdate, PaymentProjection,
    PropertyBillingSummary, ReceiptProjection, SettingsProjection, StatementProjection,
    StatementTotals, StayProjection, TeamMemberProjection, TeamProjection,
)
from app.database import get_db
from app.models import (
    BillingAccount, CorporateAccount, CorporateAuditEvent, CorporateInvitation,
    CorporateMembership, Invoice, Payment, PaymentAllocation, Property, Receipt,
    SecurityDeposit, Tenancy, TenancyBillingResponsibility, Tenant, User,
)
from app.payment_gateway import get_payment_provider

ZERO = Decimal("0.00")
CORPORATE_ROLES = {"CORPORATE_ADMIN", "CORPORATE_FINANCE"}


class ReferenceUpdate(BaseModel):
    employee_reference: str = Field(min_length=1, max_length=100)
    cost_center: str | None = Field(default=None, max_length=100)
    department: str | None = Field(default=None, max_length=120)
    purchase_order_reference: str | None = Field(default=None, max_length=120)


def create_corporate_router(current_user_dependency: Callable) -> APIRouter:
    router = APIRouter(prefix="/api/corporate", tags=["Corporate portal"])

    def membership_context(
        user: User = Depends(current_user_dependency),
        db: Session = Depends(get_db),
    ) -> CorporateMembership:
        membership = db.execute(
            select(CorporateMembership).where(
                CorporateMembership.user_id == user.id,
                CorporateMembership.status == "ACTIVE",
                CorporateMembership.role.in_(CORPORATE_ROLES),
            )
        ).scalar_one_or_none()
        if membership is None:
            raise HTTPException(status_code=403, detail="Active corporate membership required")
        return membership

    def billing_account(db: Session, membership: CorporateMembership) -> BillingAccount:
        account = db.execute(
            select(BillingAccount).where(BillingAccount.corporate_account_id == membership.corporate_account_id)
        ).scalar_one_or_none()
        if account is None:
            raise HTTPException(status_code=404, detail="Corporate billing account not configured")
        return account

    def invoice_rows(db: Session, corporate_id: str):
        return db.execute(
            select(Invoice, TenancyBillingResponsibility, Tenant, Property)
            .join(BillingAccount, BillingAccount.id == Invoice.billing_account_id)
            .join(Tenancy, Tenancy.id == Invoice.tenancy_id)
            .join(TenancyBillingResponsibility, and_(
                TenancyBillingResponsibility.tenancy_id == Tenancy.id,
                TenancyBillingResponsibility.billing_account_id == Invoice.billing_account_id,
                TenancyBillingResponsibility.effective_from <= Invoice.period_end,
                or_(TenancyBillingResponsibility.effective_to.is_(None), TenancyBillingResponsibility.effective_to >= Invoice.period_start),
            ))
            .join(Tenant, Tenant.id == Tenancy.tenant_id)
            .join(Property, Property.id == Tenancy.property_id)
            .where(BillingAccount.corporate_account_id == corporate_id)
            .order_by(Invoice.period_start.desc(), Invoice.invoice_number.desc())
        ).all()

    def invoice_projection(row) -> InvoiceProjection:
        invoice, responsibility, tenant, prop = row
        return InvoiceProjection(
            id=invoice.id,
            invoice_number=invoice.invoice_number,
            employee_reference=responsibility.employee_reference,
            employee_name=tenant.display_name,
            cost_center=responsibility.cost_center,
            property_name=prop.name,
            billing_period=f"{invoice.period_start:%d %b} – {invoice.period_end:%d %b %Y}",
            corporate_responsibility=invoice.corporate_responsibility,
            adjustment_amount=invoice.adjustment_amount,
            recognized_withholding=invoice.recognized_withholding,
            amount_paid=invoice.amount_paid,
            outstanding=invoice.outstanding_amount,
            due_date=invoice.due_date,
            status=invoice.status,
        )

    def allocations_for(db: Session, payment_id: str, corporate_id: str) -> list[AllocationProjection]:
        rows = db.execute(
            select(PaymentAllocation, Invoice, TenancyBillingResponsibility, Tenant)
            .join(Payment, Payment.id == PaymentAllocation.payment_id)
            .join(BillingAccount, BillingAccount.id == Payment.billing_account_id)
            .join(Invoice, and_(Invoice.id == PaymentAllocation.invoice_id, Invoice.billing_account_id == Payment.billing_account_id))
            .join(Tenancy, Tenancy.id == Invoice.tenancy_id)
            .join(TenancyBillingResponsibility, and_(
                TenancyBillingResponsibility.tenancy_id == Tenancy.id,
                TenancyBillingResponsibility.billing_account_id == Payment.billing_account_id,
                TenancyBillingResponsibility.effective_from <= Invoice.period_end,
                or_(TenancyBillingResponsibility.effective_to.is_(None), TenancyBillingResponsibility.effective_to >= Invoice.period_start),
            ))
            .join(Tenant, Tenant.id == Tenancy.tenant_id)
            .where(Payment.id == payment_id, BillingAccount.corporate_account_id == corporate_id)
        ).all()
        return [AllocationProjection(
            invoice_id=invoice.id,
            invoice_number=invoice.invoice_number,
            employee_reference=responsibility.employee_reference,
            employee_name=tenant.display_name,
            amount=allocation.amount,
        ) for allocation, invoice, responsibility, tenant in rows]

    def payment_projection(db: Session, payment: Payment, corporate_id: str) -> PaymentProjection:
        receipt = db.execute(
            select(Receipt).where(Receipt.payment_id == payment.id, Receipt.billing_account_id == payment.billing_account_id)
        ).scalar_one_or_none()
        return PaymentProjection(
            id=payment.id,
            payment_date=payment.payment_date,
            amount=payment.amount,
            method=payment.method,
            reference=payment.reference,
            status=payment.status,
            unused_credit=payment.unallocated_amount,
            reversal_status=payment.reversal_status,
            receipt_id=receipt.id if receipt else None,
            receipt_number=receipt.receipt_number if receipt else None,
            allocations=allocations_for(db, payment.id, corporate_id),
        )

    def receipt_projection(db: Session, receipt: Receipt, corporate_id: str) -> ReceiptProjection:
        payment = db.get(Payment, receipt.payment_id)
        return ReceiptProjection(
            id=receipt.id,
            receipt_number=receipt.receipt_number,
            issued_date=receipt.issued_date,
            payment_reference=payment.reference,
            payment_date=payment.payment_date,
            payment_amount=payment.amount,
            method=payment.method,
            allocations=allocations_for(db, payment.id, corporate_id),
        )

    def scoped_stay_rows(db: Session, membership: CorporateMembership):
        return db.execute(
            select(TenancyBillingResponsibility, Tenancy, Tenant, Property)
            .join(BillingAccount, BillingAccount.id == TenancyBillingResponsibility.billing_account_id)
            .join(Tenancy, Tenancy.id == TenancyBillingResponsibility.tenancy_id)
            .join(Tenant, Tenant.id == Tenancy.tenant_id)
            .join(Property, Property.id == Tenancy.property_id)
            .where(BillingAccount.corporate_account_id == membership.corporate_account_id)
            .order_by(Tenant.display_name)
        ).all()

    def stay_projection(db: Session, row) -> StayProjection:
        responsibility, tenancy, tenant, prop = row
        latest_status = db.execute(
            select(Invoice.status)
            .where(Invoice.billing_account_id == responsibility.billing_account_id, Invoice.tenancy_id == tenancy.id)
            .order_by(Invoice.period_start.desc()).limit(1)
        ).scalar_one_or_none() or "NOT_INVOICED"
        return StayProjection(
            id=responsibility.id,
            employee_reference=responsibility.employee_reference,
            employee_name=tenant.display_name,
            property_name=prop.name,
            city=prop.city,
            stay_status=tenancy.status,
            stay_start=tenancy.start_date,
            expected_checkout=tenancy.expected_checkout,
            agreed_rent=tenancy.monthly_rent,
            company_responsibility=responsibility.monthly_amount,
            employee_responsibility=max(ZERO, tenancy.monthly_rent - responsibility.monthly_amount),
            cost_center=responsibility.cost_center,
            department=responsibility.department,
            purchase_order_reference=responsibility.purchase_order_reference,
            billing_status=latest_status,
        )

    @router.get("/dashboard", response_model=DashboardProjection)
    def dashboard(membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        account = db.get(CorporateAccount, membership.corporate_account_id)
        bill = billing_account(db, membership)
        stays = scoped_stay_rows(db, membership)
        invoices = [invoice_projection(row) for row in invoice_rows(db, membership.corporate_account_id)]
        payments = db.execute(select(Payment).where(Payment.billing_account_id == bill.id).order_by(Payment.payment_date.desc())).scalars().all()
        receipts = db.execute(select(Receipt).where(Receipt.billing_account_id == bill.id).order_by(Receipt.issued_date.desc())).scalars().all()
        active = [row for row in stays if row[1].status == "ACTIVE"]
        outstanding = sum((item.outstanding for item in invoices), ZERO)
        property_data = []
        for prop_name in sorted({row[3].name for row in active}):
            prop_rows = [row for row in active if row[3].name == prop_name]
            property_data.append(PropertyBillingSummary(
                property_name=prop_name,
                city=prop_rows[0][3].city,
                sponsored_employees=len(prop_rows),
                current_responsibility=sum((row[0].monthly_amount for row in prop_rows), ZERO),
                outstanding=sum((item.outstanding for item in invoices if item.property_name == prop_name), ZERO),
            ))
        return DashboardProjection(
            context=CorporateContext(account_name=account.legal_name, account_reference=bill.account_reference, membership_role=membership.role),
            summary=MoneySummary(
                active_sponsored_employees=len(active),
                current_corporate_responsibility=sum((row[0].monthly_amount for row in active), ZERO),
                invoices_due=sum(1 for item in invoices if item.outstanding > 0),
                outstanding_amount=outstanding,
                unallocated_credit=sum((payment.unallocated_amount for payment in payments if payment.status == "CONFIRMED" and not payment.reversal_status), ZERO),
            ),
            upcoming_invoices=sorted([item for item in invoices if item.outstanding > 0], key=lambda item: item.due_date)[:5],
            recent_payments=[payment_projection(db, payment, membership.corporate_account_id) for payment in payments[:4]],
            recent_receipts=[receipt_projection(db, receipt, membership.corporate_account_id) for receipt in receipts[:4]],
            properties=property_data,
        )

    @router.get("/stays", response_model=list[StayProjection])
    def stays(membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        return [stay_projection(db, row) for row in scoped_stay_rows(db, membership)]

    @router.patch("/stays/{responsibility_id}/references", response_model=StayProjection)
    def update_references(responsibility_id: str, body: ReferenceUpdate, membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        row = db.execute(
            select(TenancyBillingResponsibility, Tenancy, Tenant, Property)
            .join(BillingAccount, BillingAccount.id == TenancyBillingResponsibility.billing_account_id)
            .join(Tenancy, Tenancy.id == TenancyBillingResponsibility.tenancy_id)
            .join(Tenant, Tenant.id == Tenancy.tenant_id).join(Property, Property.id == Tenancy.property_id)
            .where(TenancyBillingResponsibility.id == responsibility_id, BillingAccount.corporate_account_id == membership.corporate_account_id)
        ).one_or_none()
        if row is None:
            raise HTTPException(status_code=404, detail="Sponsored stay not found")
        responsibility = row[0]
        responsibility.employee_reference = body.employee_reference.strip()
        responsibility.cost_center = body.cost_center.strip() if body.cost_center else None
        responsibility.department = body.department.strip() if body.department else None
        responsibility.purchase_order_reference = body.purchase_order_reference.strip() if body.purchase_order_reference else None
        db.add(CorporateAuditEvent(corporate_account_id=membership.corporate_account_id, actor_membership_id=membership.id, action="STAY_REFERENCES_UPDATED", detail=f"Billing references updated for responsibility {responsibility.id}"))
        db.commit()
        return stay_projection(db, row)

    @router.get("/invoices", response_model=list[InvoiceProjection])
    def invoices(membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        return [invoice_projection(row) for row in invoice_rows(db, membership.corporate_account_id)]

    @router.get("/invoices/{invoice_id}", response_model=InvoiceProjection)
    def invoice_detail(invoice_id: str, membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        row = next((row for row in invoice_rows(db, membership.corporate_account_id) if row[0].id == invoice_id), None)
        if row is None:
            raise HTTPException(status_code=404, detail="Invoice not found")
        return invoice_projection(row)

    @router.get("/payments", response_model=list[PaymentProjection])
    def payments(membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        bill = billing_account(db, membership)
        rows = db.execute(select(Payment).where(Payment.billing_account_id == bill.id).order_by(Payment.payment_date.desc())).scalars().all()
        return [payment_projection(db, payment, membership.corporate_account_id) for payment in rows]

    @router.get("/payments/{payment_id}", response_model=PaymentProjection)
    def payment_detail(payment_id: str, membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        payment = db.execute(select(Payment).join(BillingAccount).where(Payment.id == payment_id, BillingAccount.corporate_account_id == membership.corporate_account_id)).scalar_one_or_none()
        if payment is None:
            raise HTTPException(status_code=404, detail="Payment not found")
        return payment_projection(db, payment, membership.corporate_account_id)

    @router.get("/receipts/{receipt_id}", response_model=ReceiptProjection)
    def receipt_detail(receipt_id: str, membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        receipt = db.execute(select(Receipt).join(BillingAccount).where(Receipt.id == receipt_id, BillingAccount.corporate_account_id == membership.corporate_account_id)).scalar_one_or_none()
        if receipt is None:
            raise HTTPException(status_code=404, detail="Receipt not found")
        return receipt_projection(db, receipt, membership.corporate_account_id)

    @router.get("/deposits", response_model=list[DepositProjection])
    def deposits(membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        rows = db.execute(
            select(SecurityDeposit, TenancyBillingResponsibility, Tenant, Property, CorporateAccount)
            .join(BillingAccount, BillingAccount.id == SecurityDeposit.billing_account_id)
            .join(CorporateAccount, CorporateAccount.id == BillingAccount.corporate_account_id)
            .join(Tenancy, Tenancy.id == SecurityDeposit.tenancy_id)
            .join(TenancyBillingResponsibility, and_(TenancyBillingResponsibility.tenancy_id == Tenancy.id, TenancyBillingResponsibility.billing_account_id == BillingAccount.id))
            .join(Tenant, Tenant.id == Tenancy.tenant_id).join(Property, Property.id == Tenancy.property_id)
            .where(BillingAccount.corporate_account_id == membership.corporate_account_id)
        ).all()
        return [DepositProjection(id=d.id, employee_reference=r.employee_reference, employee_name=t.display_name, property_name=p.name, amount=d.amount, held_status=d.held_status, payer=a.legal_name, refund_status=d.refund_status) for d, r, t, p, a in rows]

    @router.get("/statement", response_model=StatementProjection)
    def statement(
        period_from: date | None = None, period_to: date | None = None,
        property_name: str | None = None, employee: str | None = None,
        cost_center: str | None = None, status: str | None = None,
        membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db),
    ):
        all_rows = invoice_rows(db, membership.corporate_account_id)
        available_properties = sorted({row[3].name for row in all_rows})
        available_cost_centers = sorted({row[1].cost_center for row in all_rows if row[1].cost_center})
        rows = [row for row in all_rows if
                (not period_from or row[0].period_end >= period_from) and
                (not period_to or row[0].period_start <= period_to) and
                (not property_name or row[3].name == property_name) and
                (not cost_center or row[1].cost_center == cost_center) and
                (not status or row[0].status == status) and
                (not employee or employee.lower() in row[2].display_name.lower() or employee.lower() in row[1].employee_reference.lower())]
        projected = [invoice_projection(row) for row in rows]
        bill = billing_account(db, membership)
        credit = db.scalar(select(func.coalesce(func.sum(Payment.unallocated_amount), 0)).where(Payment.billing_account_id == bill.id, Payment.status == "CONFIRMED", Payment.reversal_status.is_(None))) or ZERO
        return StatementProjection(
            totals=StatementTotals(
                unallocated_credit=credit,
                charges=sum((item.corporate_responsibility for item in projected), ZERO),
                payments=sum((item.amount_paid for item in projected), ZERO),
                adjustments_and_withholding=sum((item.adjustment_amount + item.recognized_withholding for item in projected), ZERO),
                outstanding=sum((item.outstanding for item in projected), ZERO),
            ), invoices=projected, available_properties=available_properties, available_cost_centers=available_cost_centers,
        )

    def mask(value: str | None) -> str | None:
        return f"••••{value[-4:]}" if value else None

    @router.get("/organization", response_model=OrganizationProjection)
    def organization(membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        account = db.get(CorporateAccount, membership.corporate_account_id)
        identifiers = {key: masked for key, masked in (("GSTIN", mask(account.gstin)), ("PAN", mask(account.pan)), ("TAN", mask(account.tan))) if masked}
        return OrganizationProjection(legal_name=account.legal_name, billing_address=account.billing_address, billing_contact=account.billing_contact, billing_email=account.billing_email, phone=account.phone, payment_terms_days=account.payment_terms_days, cost_center_convention=account.cost_center_convention, po_agreement_reference=account.po_agreement_reference, masked_tax_identifiers=identifiers, tax_identifiers_required=account.tax_identifiers_required, can_manage=membership.role == "CORPORATE_ADMIN")

    @router.patch("/organization", response_model=OrganizationProjection)
    def update_organization(body: OrganizationUpdate, membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        if membership.role != "CORPORATE_ADMIN":
            raise HTTPException(status_code=403, detail="Corporate administrator access required")
        account = db.get(CorporateAccount, membership.corporate_account_id)
        for field, value in body.model_dump().items():
            setattr(account, field, value.strip() if isinstance(value, str) else value)
        db.add(CorporateAuditEvent(corporate_account_id=account.id, actor_membership_id=membership.id, action="ORGANIZATION_UPDATED", detail="Corporate billing profile updated"))
        db.commit()
        return organization(membership, db)

    @router.get("/team", response_model=TeamProjection)
    def team(membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        members = db.execute(select(CorporateMembership, User).join(User, User.id == CorporateMembership.user_id).where(CorporateMembership.corporate_account_id == membership.corporate_account_id).order_by(User.name)).all()
        invites = db.execute(select(CorporateInvitation).where(CorporateInvitation.corporate_account_id == membership.corporate_account_id, CorporateInvitation.accepted_at.is_(None)).order_by(CorporateInvitation.created_at.desc())).scalars().all()
        now = datetime.now(timezone.utc)
        return TeamProjection(
            members=[TeamMemberProjection(membership_id=m.id, name=u.name, email=u.email, role=m.role, status=m.status) for m, u in members],
            pending_invitations=[InvitationProjection(id=i.id, email=i.email, role=i.role, status="PENDING" if i.expires_at > now else "EXPIRED", expires_at=i.expires_at) for i in invites],
            can_invite=membership.role == "CORPORATE_ADMIN",
        )

    @router.post("/team/invitations", response_model=InvitationProjection, status_code=201)
    def invite(body: InviteInput, membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        if membership.role != "CORPORATE_ADMIN":
            raise HTTPException(status_code=403, detail="Corporate administrator access required")
        if body.role not in CORPORATE_ROLES:
            raise HTTPException(status_code=400, detail="Only corporate administrator or finance roles may be invited")
        email = body.email.lower().strip()
        existing = db.execute(select(CorporateInvitation).where(CorporateInvitation.corporate_account_id == membership.corporate_account_id, CorporateInvitation.email == email, CorporateInvitation.accepted_at.is_(None))).scalar_one_or_none()
        if existing:
            raise HTTPException(status_code=409, detail="A pending invitation already exists")
        raw_token = secrets.token_urlsafe(32)
        invitation = CorporateInvitation(corporate_account_id=membership.corporate_account_id, email=email, role=body.role, token_hash=hashlib.sha256(raw_token.encode()).hexdigest(), invited_by_membership_id=membership.id, expires_at=datetime.now(timezone.utc) + timedelta(days=7))
        db.add(invitation)
        db.add(CorporateAuditEvent(corporate_account_id=membership.corporate_account_id, actor_membership_id=membership.id, action="TEAM_INVITATION_CREATED", detail=f"Invitation created for {email} as {body.role}"))
        db.commit(); db.refresh(invitation)
        return InvitationProjection(id=invitation.id, email=invitation.email, role=invitation.role, status="PENDING", expires_at=invitation.expires_at)

    @router.get("/settings", response_model=SettingsProjection)
    def settings(membership: CorporateMembership = Depends(membership_context), db: Session = Depends(get_db)):
        bill = billing_account(db, membership)
        account = db.get(CorporateAccount, membership.corporate_account_id)
        return SettingsProjection(currency=bill.currency, account_reference=bill.account_reference, payment_terms_days=account.payment_terms_days, payment_instructions="Bank transfer references are matched by the APNASTAY finance team. Online payments are confirmed only after Razorpay captured-state verification.", online_payments_enabled=get_payment_provider().configured, notifications=["Invoice issued", "Payment confirmed", "Receipt available"])

    return router
