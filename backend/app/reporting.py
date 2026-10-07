import csv
import io
import re
from dataclasses import dataclass, field
from datetime import date, datetime, time, timezone
from decimal import Decimal
from html import escape
from typing import Any, Callable
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    AuditEvent, BedInventoryUnit, BillingAccount, BookingApplication,
    CorporateAccount, CorporateAuditEvent, CorporateMembership, Invoice,
    PartnerMembership, PartnerOrganization, PartnerProperty, Payment,
    PaymentAllocation, Property, PropertyAdminMembership, Receipt, Reservation,
    RoomOffering, Tenancy, TenancyBillingResponsibility, Tenant, User,
)

ZERO = Decimal("0.00")
BUSINESS_TZ = ZoneInfo("Asia/Kolkata")
MAX_EXPORT_ROWS = 5000
MAX_RANGE_DAYS = 366
PRIVATE_HEADERS = {
    "Cache-Control": "private, no-store, max-age=0",
    "Pragma": "no-cache",
    "X-Content-Type-Options": "nosniff",
}
CONFIRMED_PAYMENT_STATES = {"CONFIRMED", "PAID", "SETTLED"}


@dataclass(frozen=True)
class ReportColumn:
    key: str
    label: str
    kind: str = "text"


@dataclass
class ReportSection:
    title: str
    columns: list[ReportColumn]
    rows: list[dict[str, Any]] = field(default_factory=list)


@dataclass
class ReportDocument:
    report_type: str
    title: str
    context: str
    period_from: date
    period_to: date
    sections: list[ReportSection]
    summary: dict[str, Any] = field(default_factory=dict)
    filename_context: str = "Report"
    currency: str = "INR"
    generated_at: datetime = field(default_factory=lambda: datetime.now(BUSINESS_TZ))


REPORT_CATALOG = {
    "occupancy": ("Occupancy report", "Beds, inventory state and authorized current occupant context.", ["pdf", "xlsx", "csv", "html"]),
    "tenant-stays": ("Tenant / stay report", "Minimal tenant, stay period and status data without identity documents.", ["pdf", "xlsx", "csv"]),
    "rent-collection": ("Rent collection", "Authoritative invoice obligations, adjustments, payments and outstanding balances.", ["pdf", "xlsx", "csv"]),
    "payments": ("Payment report", "Confirmed ledger payments and invoice allocations.", ["xlsx", "csv"]),
    "booking-requests": ("Operations requests", "Booking and availability request status without private narratives.", ["xlsx", "csv"]),
    "business-summary": ("Business summary", "APNASTAY-owned property occupancy and ledger summary.", ["pdf", "xlsx"]),
    "property-comparison": ("Property comparison", "One authoritative operating and finance row per APNASTAY property.", ["pdf", "xlsx", "csv"]),
    "business-finance": ("Business finance", "Period invoice and payment ledger; deposits remain separate.", ["pdf", "xlsx"]),
    "operations-summary": ("Operations summary", "Booking/request pipeline by APNASTAY property and status.", ["xlsx", "csv"]),
    "partner-summary": ("Partner / listing summary", "Partner organizations, owned listings and request counts only.", ["xlsx", "csv"]),
    "partner-listings": ("Properties / listings", "Properties and listing publication state owned by your partner organization.", ["xlsx", "csv"]),
    "partner-requests": ("Booking / enquiry requests", "Requests for your partner-owned properties without APNASTAY finance data.", ["xlsx", "csv"]),
    "corporate-statement": ("Corporate statement", "Your authorized accommodation billing statement from the invoice ledger.", ["pdf", "xlsx", "csv", "html"]),
}


def create_reporting_router(current_user_dependency: Callable) -> APIRouter:
    router = APIRouter(prefix="/api/reports", tags=["Reports and exports"])

    def period(from_date: date | None, to_date: date | None) -> tuple[date, date]:
        today = date.today()
        start = from_date or today.replace(day=1)
        end = to_date or today
        if start > end:
            raise HTTPException(status_code=422, detail="Report start date must not be after end date")
        if (end - start).days > MAX_RANGE_DAYS:
            raise HTTPException(status_code=422, detail=f"Report date range cannot exceed {MAX_RANGE_DAYS} days")
        return start, end

    def property_scope(db: Session, user: User) -> list[Property]:
        if user.role == "admin":
            return list(db.execute(select(Property).where(Property.ownership_type == "APNASTAY").order_by(Property.name)).scalars())
        if user.role == "property_admin":
            return list(db.execute(
                select(Property).join(PropertyAdminMembership).where(
                    PropertyAdminMembership.user_id == user.id,
                    PropertyAdminMembership.status == "ACTIVE",
                    Property.ownership_type == "APNASTAY",
                ).order_by(Property.name)
            ).scalars())
        raise HTTPException(status_code=403, detail="Property reporting access required")

    def partner_context(db: Session, user: User) -> tuple[list[PartnerOrganization], list[Property]]:
        if user.role == "admin":
            orgs = list(db.execute(select(PartnerOrganization).order_by(PartnerOrganization.name)).scalars())
            properties = list(db.execute(select(Property).join(PartnerProperty).order_by(Property.name)).scalars())
            return orgs, properties
        if user.role != "partner":
            raise HTTPException(status_code=403, detail="Partner reporting access required")
        orgs = list(db.execute(select(PartnerOrganization).join(PartnerMembership).where(
            PartnerMembership.user_id == user.id, PartnerMembership.status == "ACTIVE"
        )).scalars())
        org_ids = [item.id for item in orgs]
        properties = list(db.execute(select(Property).join(PartnerProperty).where(
            PartnerProperty.partner_organization_id.in_(org_ids)
        ).order_by(Property.name)).scalars()) if org_ids else []
        return orgs, properties

    def corporate_context(db: Session, user: User) -> tuple[CorporateMembership, CorporateAccount, BillingAccount]:
        membership = db.execute(select(CorporateMembership).where(
            CorporateMembership.user_id == user.id,
            CorporateMembership.status == "ACTIVE",
            CorporateMembership.role.in_(["CORPORATE_ADMIN", "CORPORATE_FINANCE"]),
        )).scalar_one_or_none()
        if membership is None:
            raise HTTPException(status_code=403, detail="Active corporate billing membership required")
        account = db.get(CorporateAccount, membership.corporate_account_id)
        billing = db.execute(select(BillingAccount).where(
            BillingAccount.corporate_account_id == membership.corporate_account_id
        )).scalar_one_or_none()
        if account is None or billing is None:
            raise HTTPException(status_code=404, detail="Corporate billing account is not configured")
        return membership, account, billing

    def tenant_context(db: Session, user: User) -> Tenant:
        if user.role != "tenant":
            raise HTTPException(status_code=403, detail="Tenant billing access required")
        tenant = db.execute(select(Tenant).where(Tenant.user_id == user.id)).scalar_one_or_none()
        if tenant is None:
            raise HTTPException(status_code=403, detail="Tenant profile is not linked")
        return tenant

    def property_ids(properties: list[Property]) -> list[str]:
        if not properties:
            raise HTTPException(status_code=403, detail="No authorized properties are assigned")
        return [item.id for item in properties]

    def build_property_report(db: Session, user: User, report_type: str, start: date, end: date) -> ReportDocument:
        properties = property_scope(db, user)
        ids = property_ids(properties)
        context = properties[0].name if len(properties) == 1 else "All APNASTAY-owned properties"
        doc = ReportDocument(report_type, REPORT_CATALOG[report_type][0], context, start, end, [], filename_context=context)
        if report_type == "occupancy":
            rows = db.execute(
                select(BedInventoryUnit, RoomOffering, Property, Reservation, Tenant)
                .join(RoomOffering, RoomOffering.id == BedInventoryUnit.room_offering_id)
                .join(Property, Property.id == BedInventoryUnit.property_id)
                .outerjoin(Reservation, and_(Reservation.bed_inventory_unit_id == BedInventoryUnit.id, Reservation.status.in_(["CONFIRMED", "ACTIVE"])))
                .outerjoin(Tenant, Tenant.id == Reservation.tenant_id)
                .where(BedInventoryUnit.property_id.in_(ids)).order_by(Property.name, RoomOffering.name, BedInventoryUnit.internal_label)
            ).all()
            data = [{"property": p.name, "building": p.name, "floor": "—", "room": room.name, "bed": bed.internal_label,
                     "state": bed.status, "current_tenant": tenant.display_name if tenant else "—"}
                    for bed, room, p, _reservation, tenant in rows]
            occupied = sum(1 for row in data if row["state"] in {"OCCUPIED", "RESERVED"})
            doc.summary = {"Total beds": len(data), "Occupied / reserved": occupied, "Available": sum(1 for row in data if row["state"] == "AVAILABLE")}
            doc.sections = [ReportSection("Bed inventory", [ReportColumn("property", "Property"), ReportColumn("building", "Building"), ReportColumn("floor", "Floor"), ReportColumn("room", "Room"), ReportColumn("bed", "Bed"), ReportColumn("state", "Operational / occupancy state"), ReportColumn("current_tenant", "Current tenant")], data)]
        elif report_type == "tenant-stays":
            rows = db.execute(select(Tenancy, Tenant, Property).join(Tenant, Tenant.id == Tenancy.tenant_id).join(Property, Property.id == Tenancy.property_id).where(
                Tenancy.property_id.in_(ids), Tenancy.start_date <= end,
                or_(Tenancy.expected_checkout.is_(None), Tenancy.expected_checkout >= start),
            ).order_by(Property.name, Tenant.display_name)).all()
            data = [{"property": p.name, "tenant": t.display_name, "room_bed": "Not assigned in stay ledger", "check_in": stay.start_date,
                     "expected_checkout": stay.expected_checkout, "actual_checkout": None, "status": stay.status}
                    for stay, t, p in rows]
            doc.summary = {"Stays": len(data), "Active": sum(1 for row in data if row["status"] == "ACTIVE")}
            doc.sections = [ReportSection("Authorized stays", [ReportColumn("property", "Property"), ReportColumn("tenant", "Tenant"), ReportColumn("room_bed", "Room / bed"), ReportColumn("check_in", "Check-in", "date"), ReportColumn("expected_checkout", "Expected checkout", "date"), ReportColumn("actual_checkout", "Actual checkout", "date"), ReportColumn("status", "Stay status")], data)]
        elif report_type == "rent-collection":
            rows = db.execute(select(Invoice, Tenancy, Tenant, Property, BillingAccount).join(Tenancy, Tenancy.id == Invoice.tenancy_id).join(Tenant, Tenant.id == Tenancy.tenant_id).join(Property, Property.id == Tenancy.property_id).join(BillingAccount, BillingAccount.id == Invoice.billing_account_id).where(
                Tenancy.property_id.in_(ids), Invoice.period_end >= start, Invoice.period_start <= end
            ).order_by(Invoice.period_start, Invoice.invoice_number)).all()
            data = [{"property": p.name, "tenant_account": t.display_name, "billing_period": f"{inv.period_start.isoformat()} to {inv.period_end.isoformat()}",
                     "billed": inv.corporate_responsibility, "paid": inv.amount_paid, "adjustments": inv.adjustment_amount,
                     "outstanding": inv.outstanding_amount, "due_date": inv.due_date, "status": inv.status,
                     "payer_type": "Corporate" if bill.corporate_account_id else "Tenant"} for inv, _stay, t, p, bill in rows]
            doc.summary = {"Billed": sum((row["billed"] for row in data), ZERO), "Collected": sum((row["paid"] for row in data), ZERO), "Outstanding": sum((row["outstanding"] for row in data), ZERO)}
            doc.sections = [ReportSection("Rent ledger", [ReportColumn("property", "Property"), ReportColumn("tenant_account", "Tenant / account"), ReportColumn("billing_period", "Billing period"), ReportColumn("billed", "Billed", "money"), ReportColumn("paid", "Paid", "money"), ReportColumn("adjustments", "Adjustments", "money"), ReportColumn("outstanding", "Outstanding", "money"), ReportColumn("due_date", "Due date", "date"), ReportColumn("status", "Status"), ReportColumn("payer_type", "Payer type")], data)]
        elif report_type == "payments":
            rows = db.execute(select(Payment, PaymentAllocation, Invoice, Tenancy, Tenant, Property).join(PaymentAllocation, PaymentAllocation.payment_id == Payment.id).join(Invoice, Invoice.id == PaymentAllocation.invoice_id).join(Tenancy, Tenancy.id == Invoice.tenancy_id).join(Tenant, Tenant.id == Tenancy.tenant_id).join(Property, Property.id == Tenancy.property_id).where(
                Tenancy.property_id.in_(ids), Payment.payment_date.between(start, end)
            ).order_by(Payment.payment_date, Payment.reference)).all()
            data = [{"property": p.name, "payment_date": pay.payment_date, "payer": tenant.display_name, "method": pay.method,
                     "reference": pay.reference, "amount": pay.amount, "allocation": allocation.amount,
                     "invoice": inv.invoice_number, "reversal_state": pay.reversal_status or "Not reversed"}
                    for pay, allocation, inv, _stay, tenant, p in rows]
            doc.summary = {"Allocated rows": len(data), "Allocated": sum((row["allocation"] for row in data), ZERO)}
            doc.sections = [ReportSection("Payments and allocations", [ReportColumn("property", "Property"), ReportColumn("payment_date", "Payment date", "date"), ReportColumn("payer", "Payer"), ReportColumn("method", "Method"), ReportColumn("reference", "Reference"), ReportColumn("amount", "Payment amount", "money"), ReportColumn("allocation", "Allocation", "money"), ReportColumn("invoice", "Invoice"), ReportColumn("reversal_state", "Reversal state")], data)]
        elif report_type == "booking-requests":
            rows = db.execute(select(BookingApplication, Property, RoomOffering).join(Property, Property.id == BookingApplication.property_id).join(RoomOffering, RoomOffering.id == BookingApplication.room_offering_id).where(
                BookingApplication.property_id.in_(ids), func.date(BookingApplication.created_at).between(start, end)
            ).order_by(BookingApplication.created_at.desc())).all()
            data = [{"property": p.name, "reference": booking.public_reference, "offering": offering.name, "intended_check_in": booking.intended_check_in,
                     "status": booking.status, "created": booking.created_at.date()} for booking, p, offering in rows]
            doc.summary = {"Requests": len(data)}
            doc.sections = [ReportSection("Booking requests", [ReportColumn("property", "Property"), ReportColumn("reference", "Reference"), ReportColumn("offering", "Offering"), ReportColumn("intended_check_in", "Intended check-in", "date"), ReportColumn("status", "Status"), ReportColumn("created", "Created", "date")], data)]
        return bounded(doc)

    def property_metrics(db: Session, properties: list[Property], start: date, end: date) -> list[dict[str, Any]]:
        output = []
        for prop in properties:
            beds = db.scalar(select(func.count()).select_from(BedInventoryUnit).where(BedInventoryUnit.property_id == prop.id)) or 0
            occupied = db.scalar(select(func.count()).select_from(BedInventoryUnit).where(BedInventoryUnit.property_id == prop.id, BedInventoryUnit.status.in_(["OCCUPIED", "RESERVED"]))) or 0
            active_tenants = db.scalar(select(func.count()).select_from(Tenancy).where(Tenancy.property_id == prop.id, Tenancy.status == "ACTIVE")) or 0
            inv_rows = list(db.execute(select(Invoice).join(Tenancy, Tenancy.id == Invoice.tenancy_id).where(
                Tenancy.property_id == prop.id, Invoice.period_end >= start, Invoice.period_start <= end
            )).scalars())
            output.append({"property": prop.name, "city": prop.city, "beds": beds, "occupied": occupied,
                           "occupancy_rate": (Decimal(occupied) * Decimal("100") / Decimal(beds)).quantize(Decimal("0.01")) if beds else ZERO,
                           "active_tenants": active_tenants, "billed": sum((x.corporate_responsibility for x in inv_rows), ZERO),
                           "collected": sum((x.amount_paid for x in inv_rows), ZERO), "outstanding": sum((x.outstanding_amount for x in inv_rows), ZERO)})
        return output

    def build_admin_report(db: Session, user: User, report_type: str, start: date, end: date) -> ReportDocument:
        if user.role != "admin":
            raise HTTPException(status_code=403, detail="Super Admin reporting access required")
        if report_type in {"tenant-stays", "rent-collection", "payments", "booking-requests", "occupancy"}:
            return build_property_report(db, user, report_type, start, end)
        properties = property_scope(db, user)
        metrics = property_metrics(db, properties, start, end)
        doc = ReportDocument(report_type, REPORT_CATALOG[report_type][0], "APNASTAY-owned business", start, end, [], filename_context="Business")
        metric_columns = [ReportColumn("property", "Property"), ReportColumn("city", "City"), ReportColumn("beds", "Beds", "integer"), ReportColumn("occupied", "Occupied / reserved", "integer"), ReportColumn("occupancy_rate", "Occupancy %", "number"), ReportColumn("active_tenants", "Active tenants", "integer"), ReportColumn("billed", "Billed", "money"), ReportColumn("collected", "Collected", "money"), ReportColumn("outstanding", "Outstanding", "money")]
        if report_type in {"business-summary", "property-comparison"}:
            doc.summary = {"Properties": len(properties), "Billed": sum((x["billed"] for x in metrics), ZERO), "Collected": sum((x["collected"] for x in metrics), ZERO), "Outstanding": sum((x["outstanding"] for x in metrics), ZERO)}
            doc.sections = [ReportSection("Property comparison", metric_columns, metrics)]
        elif report_type == "business-finance":
            finance = build_property_report(db, user, "rent-collection", start, end)
            payments = build_property_report(db, user, "payments", start, end)
            doc.summary = finance.summary
            doc.sections = [*finance.sections, *payments.sections]
        elif report_type == "operations-summary":
            operations = build_property_report(db, user, "booking-requests", start, end)
            doc.summary = operations.summary
            doc.sections = operations.sections
        elif report_type == "partner-summary":
            orgs, partner_properties = partner_context(db, user)
            org_by_property = dict(db.execute(select(PartnerProperty.property_id, PartnerOrganization.name).join(PartnerOrganization)).all())
            data = []
            for prop in partner_properties:
                requests = db.scalar(select(func.count()).select_from(BookingApplication).where(BookingApplication.property_id == prop.id, func.date(BookingApplication.created_at).between(start, end))) or 0
                data.append({"organization": org_by_property.get(prop.id, "—"), "plan": "Not configured", "subscription_status": "Not configured", "property": prop.name, "published": "Yes" if prop.public_listing_enabled else "No", "requests": requests})
            doc.summary = {"Partner organizations": len(orgs), "Partner properties": len(partner_properties), "Published listings": sum(1 for p in partner_properties if p.public_listing_enabled)}
            doc.sections = [ReportSection("Partner listings", [ReportColumn("organization", "Partner organization"), ReportColumn("plan", "Plan"), ReportColumn("subscription_status", "Subscription status"), ReportColumn("property", "Property"), ReportColumn("published", "Published listing"), ReportColumn("requests", "Period requests", "integer")], data)]
        return bounded(doc)

    def build_partner_report(db: Session, user: User, report_type: str, start: date, end: date) -> ReportDocument:
        orgs, properties = partner_context(db, user)
        ids = property_ids(properties)
        context = ", ".join(org.name for org in orgs) or "Partner organization"
        doc = ReportDocument(report_type, REPORT_CATALOG[report_type][0], context, start, end, [], filename_context=context)
        if report_type == "partner-listings":
            data = [{"property": p.name, "city": p.city, "area": p.address_area or "—", "published": "Yes" if p.public_listing_enabled else "No", "request_mode": p.booking_cta_mode} for p in properties]
            doc.summary = {"Properties": len(data), "Published": sum(1 for x in data if x["published"] == "Yes")}
            doc.sections = [ReportSection("Owned listings", [ReportColumn("property", "Property"), ReportColumn("city", "City"), ReportColumn("area", "Area"), ReportColumn("published", "Published"), ReportColumn("request_mode", "Request mode")], data)]
        elif report_type == "partner-requests":
            rows = db.execute(select(BookingApplication, Property, RoomOffering).join(Property, Property.id == BookingApplication.property_id).join(RoomOffering, RoomOffering.id == BookingApplication.room_offering_id).where(
                BookingApplication.property_id.in_(ids), func.date(BookingApplication.created_at).between(start, end)
            ).order_by(BookingApplication.created_at.desc())).all()
            data = [{"reference": b.public_reference, "property": p.name, "offering": o.name, "intended_check_in": b.intended_check_in, "expected_checkout": b.expected_checkout, "status": b.status, "created": b.created_at.date()} for b, p, o in rows]
            doc.summary = {"Requests": len(data)}
            doc.sections = [ReportSection("Property requests", [ReportColumn("reference", "Reference"), ReportColumn("property", "Property"), ReportColumn("offering", "Offering"), ReportColumn("intended_check_in", "Intended check-in", "date"), ReportColumn("expected_checkout", "Expected checkout", "date"), ReportColumn("status", "Status"), ReportColumn("created", "Created", "date")], data)]
        return bounded(doc)

    def corporate_invoice_rows(db: Session, corporate_id: str, start: date, end: date):
        return db.execute(select(Invoice, TenancyBillingResponsibility, Tenant, Property).join(BillingAccount, BillingAccount.id == Invoice.billing_account_id).join(Tenancy, Tenancy.id == Invoice.tenancy_id).join(TenancyBillingResponsibility, and_(TenancyBillingResponsibility.tenancy_id == Tenancy.id, TenancyBillingResponsibility.billing_account_id == Invoice.billing_account_id, TenancyBillingResponsibility.effective_from <= Invoice.period_end, or_(TenancyBillingResponsibility.effective_to.is_(None), TenancyBillingResponsibility.effective_to >= Invoice.period_start))).join(Tenant, Tenant.id == Tenancy.tenant_id).join(Property, Property.id == Tenancy.property_id).where(
            BillingAccount.corporate_account_id == corporate_id, Invoice.period_end >= start, Invoice.period_start <= end
        ).order_by(Invoice.period_start, Invoice.invoice_number)).all()

    def build_corporate_report(db: Session, user: User, start: date, end: date, filters: dict[str, str | None] | None = None) -> ReportDocument:
        _membership, account, _bill = corporate_context(db, user)
        rows = corporate_invoice_rows(db, account.id, start, end)
        filters = filters or {}
        employee = (filters.get("employee") or "").strip().lower()
        rows = [row for row in rows if
                (not filters.get("property_name") or row[3].name == filters["property_name"]) and
                (not filters.get("cost_center") or row[1].cost_center == filters["cost_center"]) and
                (not filters.get("status") or row[0].status == filters["status"]) and
                (not employee or employee in row[2].display_name.lower() or employee in row[1].employee_reference.lower())]
        data = [{"invoice": inv.invoice_number, "employee_reference": responsibility.employee_reference, "employee": tenant.display_name,
                 "property": prop.name, "period_start": inv.period_start, "period_end": inv.period_end, "issued": inv.issued_date,
                 "due": inv.due_date, "charges": inv.corporate_responsibility, "adjustments": inv.adjustment_amount,
                 "withholding": inv.recognized_withholding, "paid": inv.amount_paid, "outstanding": inv.outstanding_amount, "status": inv.status}
                for inv, responsibility, tenant, prop in rows]
        doc = ReportDocument("corporate-statement", "Corporate Statement", account.legal_name, start, end, [], filename_context="Corporate-Statement")
        doc.summary = {"Charges": sum((x["charges"] for x in data), ZERO), "Payments": sum((x["paid"] for x in data), ZERO), "Adjustments / withholding": sum((x["adjustments"] + x["withholding"] for x in data), ZERO), "Outstanding": sum((x["outstanding"] for x in data), ZERO)}
        doc.sections = [ReportSection("Employee accommodation billing", [ReportColumn("invoice", "Invoice"), ReportColumn("employee_reference", "Employee reference"), ReportColumn("employee", "Employee"), ReportColumn("property", "Property"), ReportColumn("period_start", "Period start", "date"), ReportColumn("period_end", "Period end", "date"), ReportColumn("issued", "Issued", "date"), ReportColumn("due", "Due", "date"), ReportColumn("charges", "Charges", "money"), ReportColumn("adjustments", "Adjustments", "money"), ReportColumn("withholding", "Recognized withholding", "money"), ReportColumn("paid", "Paid", "money"), ReportColumn("outstanding", "Outstanding", "money"), ReportColumn("status", "Status")], data)]
        return bounded(doc)

    def build_report(db: Session, user: User, report_type: str, start: date, end: date, filters: dict[str, str | None] | None = None) -> ReportDocument:
        if report_type not in REPORT_CATALOG:
            raise HTTPException(status_code=404, detail="Unknown report type")
        if user.role == "admin":
            allowed = {"business-summary", "property-comparison", "business-finance", "tenant-stays", "operations-summary", "partner-summary", "occupancy", "rent-collection", "payments", "booking-requests"}
            if report_type not in allowed: raise HTTPException(status_code=403, detail="Report is not available for this role")
            return build_admin_report(db, user, report_type, start, end)
        if user.role == "property_admin":
            if report_type not in {"occupancy", "tenant-stays", "rent-collection", "payments", "booking-requests"}: raise HTTPException(status_code=403, detail="Report is not available for this role")
            return build_property_report(db, user, report_type, start, end)
        if user.role == "partner":
            if report_type not in {"partner-listings", "partner-requests"}: raise HTTPException(status_code=403, detail="Report is not available for this role")
            return build_partner_report(db, user, report_type, start, end)
        if user.role == "corporate" and report_type == "corporate-statement":
            return build_corporate_report(db, user, start, end, filters)
        raise HTTPException(status_code=403, detail="Report is not available for this role")

    @router.get("/catalog")
    def catalog(user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        if user.role == "admin": keys = ["business-summary", "property-comparison", "business-finance", "tenant-stays", "operations-summary", "partner-summary"]
        elif user.role == "property_admin":
            property_scope(db, user)
            keys = ["occupancy", "tenant-stays", "rent-collection", "payments", "booking-requests"]
        elif user.role == "partner":
            partner_context(db, user)
            keys = ["partner-listings", "partner-requests"]
        elif user.role == "corporate": keys = ["corporate-statement"]
        else: raise HTTPException(status_code=403, detail="Reporting access required")
        return [{"type": key, "title": REPORT_CATALOG[key][0], "description": REPORT_CATALOG[key][1], "formats": REPORT_CATALOG[key][2]} for key in keys]

    @router.get("/{report_type}/preview")
    def preview(report_type: str, period_from: date | None = None, period_to: date | None = None, property_name: str | None = None, employee: str | None = None, cost_center: str | None = None, status: str | None = None, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        start, end = period(period_from, period_to)
        return as_json(build_report(db, user, report_type, start, end, {"property_name": property_name, "employee": employee, "cost_center": cost_center, "status": status}), preview=True)

    @router.get("/{report_type}.{output_format}")
    def download(report_type: str, output_format: str, period_from: date | None = None, period_to: date | None = None, property_name: str | None = None, employee: str | None = None, cost_center: str | None = None, status: str | None = None, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        start, end = period(period_from, period_to)
        doc = build_report(db, user, report_type, start, end, {"property_name": property_name, "employee": employee, "cost_center": cost_center, "status": status})
        if output_format not in REPORT_CATALOG[report_type][2]:
            raise HTTPException(status_code=422, detail="This format is not available for the selected report")
        payload, media_type = render(doc, output_format)
        audit_export(db, user, doc)
        filename = professional_filename(doc, output_format)
        return Response(payload, media_type=media_type, headers={**PRIVATE_HEADERS, "Content-Disposition": f'attachment; filename="{filename}"'})

    def authorized_invoice(db: Session, user: User, invoice_id: str):
        if user.role == "tenant":
            tenant = tenant_context(db, user)
            row = db.execute(select(Invoice, BillingAccount, Tenancy, Property).join(BillingAccount).outerjoin(Tenancy, Tenancy.id == Invoice.tenancy_id).outerjoin(Property, Property.id == Tenancy.property_id).where(Invoice.id == invoice_id, BillingAccount.tenant_id == tenant.id)).one_or_none()
            if row is None:
                booking_row = db.execute(select(Invoice, BillingAccount, BookingApplication, Property).join(BillingAccount).join(BookingApplication, BookingApplication.id == Invoice.booking_application_id).join(Property).where(Invoice.id == invoice_id, BillingAccount.tenant_id == tenant.id)).one_or_none()
                if booking_row: return booking_row[0], booking_row[1], tenant.display_name, booking_row[3], None, None
                raise HTTPException(status_code=404, detail="Invoice not found")
            return row[0], row[1], tenant.display_name, row[3], None, None
        if user.role == "corporate":
            membership, account, _billing = corporate_context(db, user)
            rows = corporate_invoice_rows(db, account.id, date.min, date.max)
            row = next((item for item in rows if item[0].id == invoice_id), None)
            if row is None: raise HTTPException(status_code=404, detail="Invoice not found")
            return row[0], db.get(BillingAccount, row[0].billing_account_id), account.legal_name, row[3], membership, row[1]
        raise HTTPException(status_code=403, detail="Invoice document access required")

    @router.get("/documents/invoices/{invoice_id}.pdf")
    def invoice_pdf(invoice_id: str, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        invoice, billing, payer, prop, membership, responsibility = authorized_invoice(db, user, invoice_id)
        allocations = list(db.execute(select(PaymentAllocation, Payment).join(Payment).where(PaymentAllocation.invoice_id == invoice.id, Payment.status.in_(CONFIRMED_PAYMENT_STATES))).all())
        doc = invoice_document(invoice, billing.currency, payer, prop.name if prop else "APNASTAY", responsibility.employee_reference if responsibility else None, allocations)
        payload = render_pdf(doc)
        audit_export(db, user, doc, membership)
        filename = f"APNASTAY-Invoice-{safe_filename(invoice.invoice_number)}.pdf"
        return Response(payload, media_type="application/pdf", headers={**PRIVATE_HEADERS, "Content-Disposition": f'attachment; filename="{filename}"'})

    @router.get("/documents/receipts/{receipt_id}.pdf")
    def receipt_pdf(receipt_id: str, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        receipt, payment, payer, prop, membership = authorized_receipt(db, user, receipt_id, corporate_context, tenant_context)
        if payment.status not in CONFIRMED_PAYMENT_STATES:
            raise HTTPException(status_code=409, detail="Receipt is available only for a confirmed payment")
        allocations = list(db.execute(select(PaymentAllocation, Invoice).join(Invoice).where(PaymentAllocation.payment_id == payment.id)).all())
        doc = receipt_document(receipt, payment, payer, prop, allocations)
        payload = render_pdf(doc)
        audit_export(db, user, doc, membership)
        filename = f"APNASTAY-Receipt-{safe_filename(receipt.receipt_number)}.pdf"
        return Response(payload, media_type="application/pdf", headers={**PRIVATE_HEADERS, "Content-Disposition": f'attachment; filename="{filename}"'})

    @router.get("/documents/invoices/{invoice_id}/receipt.pdf")
    def invoice_receipt_pdf(invoice_id: str, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        invoice, _billing, _payer, _prop, _membership, _responsibility = authorized_invoice(db, user, invoice_id)
        receipt = db.execute(select(Receipt).join(Payment, Payment.id == Receipt.payment_id).join(PaymentAllocation, PaymentAllocation.payment_id == Payment.id).where(
            PaymentAllocation.invoice_id == invoice.id, Payment.status.in_(CONFIRMED_PAYMENT_STATES)
        ).order_by(Receipt.issued_date.desc())).scalars().first()
        if receipt is None: raise HTTPException(status_code=404, detail="Confirmed receipt not found")
        return receipt_pdf(receipt.id, user, db)

    return router


def bounded(doc: ReportDocument) -> ReportDocument:
    if sum(len(section.rows) for section in doc.sections) > MAX_EXPORT_ROWS:
        raise HTTPException(status_code=413, detail=f"Export exceeds the {MAX_EXPORT_ROWS} row limit; narrow the period")
    return doc


def display(value: Any, kind: str = "text") -> str:
    if value is None: return "—"
    if kind == "money": return f"INR {Decimal(value):,.2f}"
    if isinstance(value, (date, datetime)): return value.strftime("%d %b %Y")
    return str(value)


def as_json(doc: ReportDocument, preview: bool = False) -> dict[str, Any]:
    sections = []
    for section in doc.sections:
        rows = section.rows[:100] if preview else section.rows
        sections.append({"title": section.title, "columns": [{"key": c.key, "label": c.label, "kind": c.kind} for c in section.columns], "rows": [{k: (str(v) if isinstance(v, Decimal) else v.isoformat() if isinstance(v, (date, datetime)) else v) for k, v in row.items()} for row in rows], "total_rows": len(section.rows)})
    return {"type": doc.report_type, "title": doc.title, "context": doc.context, "period": {"from": doc.period_from, "to": doc.period_to}, "currency": doc.currency, "generated_at": doc.generated_at, "summary": {k: str(v) if isinstance(v, Decimal) else v for k, v in doc.summary.items()}, "sections": sections}


def safe_csv(value: Any) -> Any:
    if not isinstance(value, str): return value
    normalized = value.replace("\x00", "")
    if normalized.lstrip().startswith(("=", "+", "-", "@")): return "'" + normalized
    return normalized


def render_csv(doc: ReportDocument) -> bytes:
    if len(doc.sections) != 1: raise HTTPException(status_code=422, detail="CSV is available only for single-table reports")
    section = doc.sections[0]
    stream = io.StringIO(newline="")
    writer = csv.writer(stream, lineterminator="\r\n")
    writer.writerow([column.label for column in section.columns])
    for row in section.rows:
        writer.writerow([safe_csv(row.get(column.key)) if column.kind not in {"date"} else (row.get(column.key).isoformat() if row.get(column.key) else "") for column in section.columns])
    return ("\ufeff" + stream.getvalue()).encode("utf-8")


def render_xlsx(doc: ReportDocument) -> bytes:
    workbook = Workbook()
    workbook.remove(workbook.active)
    used_names: set[str] = set()
    for index, section in enumerate(doc.sections, 1):
        base = re.sub(r"[\\/*?:\[\]]", "", section.title)[:31] or f"Report {index}"
        name = base
        suffix = 2
        while name in used_names:
            tail = f" {suffix}"; name = base[:31-len(tail)] + tail; suffix += 1
        used_names.add(name)
        ws = workbook.create_sheet(name)
        ws.freeze_panes = "A2"; ws.auto_filter.ref = f"A1:{get_column_letter(len(section.columns))}{max(1, len(section.rows)+1)}"
        for col_idx, column in enumerate(section.columns, 1):
            cell = ws.cell(1, col_idx, column.label); cell.font = Font(bold=True, color="FFFFFF"); cell.fill = PatternFill("solid", fgColor="12365A"); cell.alignment = Alignment(wrap_text=True)
        for row_idx, row in enumerate(section.rows, 2):
            for col_idx, column in enumerate(section.columns, 1):
                value = row.get(column.key)
                if isinstance(value, datetime): value = value.replace(tzinfo=None)
                elif isinstance(value, Decimal): value = float(value)
                elif isinstance(value, str): value = safe_csv(value)
                cell = ws.cell(row_idx, col_idx, value)
                if column.kind == "money": cell.number_format = '[$INR] #,##0.00'
                elif column.kind == "date": cell.number_format = "dd-mmm-yyyy"
                elif column.kind == "number": cell.number_format = "0.00"
        for col_idx, column in enumerate(section.columns, 1):
            values = [column.label, *[display(row.get(column.key), column.kind) for row in section.rows[:200]]]
            ws.column_dimensions[get_column_letter(col_idx)].width = min(40, max(11, max(len(str(v)) for v in values) + 2))
    meta = workbook.create_sheet("Report Info", 0)
    info = [("Report", doc.title), ("Context", doc.context), ("Period", f"{doc.period_from.isoformat()} to {doc.period_to.isoformat()}"), ("Generated (IST)", doc.generated_at.strftime("%Y-%m-%d %H:%M")), ("Currency", doc.currency), *doc.summary.items()]
    for row_idx, (label, value) in enumerate(info, 1): meta.cell(row_idx, 1, label).font = Font(bold=True); meta.cell(row_idx, 2, float(value) if isinstance(value, Decimal) else value)
    meta.column_dimensions["A"].width = 28; meta.column_dimensions["B"].width = 42
    stream = io.BytesIO(); workbook.save(stream); return stream.getvalue()


def render_pdf(doc: ReportDocument) -> bytes:
    stream = io.BytesIO()
    pagesize = landscape(A4) if any(len(section.columns) > 7 for section in doc.sections) else A4
    pdf = SimpleDocTemplate(stream, pagesize=pagesize, rightMargin=14*mm, leftMargin=14*mm, topMargin=18*mm, bottomMargin=16*mm, title=doc.title, author="APNASTAY")
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("ReportTitle", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=19, leading=23, textColor=colors.HexColor("#12365A"), spaceAfter=7)
    meta_style = ParagraphStyle("ReportMeta", parent=styles["BodyText"], fontName="Helvetica", fontSize=8.5, leading=12, textColor=colors.HexColor("#475569"))
    section_style = ParagraphStyle("ReportSection", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=12, textColor=colors.HexColor("#12365A"), spaceBefore=12, spaceAfter=7)
    story = [Paragraph("APNASTAY", ParagraphStyle("Brand", parent=title_style, fontSize=10, textColor=colors.HexColor("#D95F28"))), Paragraph(escape(doc.title), title_style), Paragraph(f"{escape(doc.context)}<br/>Reporting period: {doc.period_from:%d %b %Y} to {doc.period_to:%d %b %Y}<br/>Generated: {doc.generated_at:%d %b %Y %H:%M} IST &nbsp; | &nbsp; Currency: {doc.currency}", meta_style), Spacer(1, 5*mm)]
    if doc.summary:
        summary_data = [[Paragraph(escape(str(k)), meta_style), Paragraph(escape(display(v, "money") if isinstance(v, Decimal) else str(v)), ParagraphStyle("SummaryValue", parent=meta_style, alignment=TA_RIGHT, fontName="Helvetica-Bold"))] for k, v in doc.summary.items()]
        summary = Table(summary_data, colWidths=[55*mm, 38*mm]); summary.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,-1), colors.HexColor("#F1F5F9")), ("GRID", (0,0), (-1,-1), .25, colors.HexColor("#CBD5E1")), ("LEFTPADDING", (0,0), (-1,-1), 6), ("RIGHTPADDING", (0,0), (-1,-1), 6), ("TOPPADDING", (0,0), (-1,-1), 5), ("BOTTOMPADDING", (0,0), (-1,-1), 5)])); story.extend([summary, Spacer(1, 4*mm)])
    for section_index, section in enumerate(doc.sections):
        if section_index: story.append(PageBreak())
        story.append(Paragraph(escape(section.title), section_style))
        table_data = [[Paragraph(escape(c.label), ParagraphStyle("TH", parent=meta_style, textColor=colors.white, fontName="Helvetica-Bold", fontSize=7)) for c in section.columns]]
        for row in section.rows:
            table_data.append([Paragraph(escape(display(row.get(c.key), c.kind)), ParagraphStyle("TD", parent=meta_style, fontSize=6.7, leading=8.5)) for c in section.columns])
        if not section.rows:
            story.append(Paragraph("No authoritative records matched the selected period.", meta_style)); continue
        available = pagesize[0] - 28*mm
        widths = [available / len(section.columns)] * len(section.columns)
        table = Table(table_data, colWidths=widths, repeatRows=1, hAlign="LEFT")
        table.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.HexColor("#12365A")), ("ROWBACKGROUNDS", (0,1), (-1,-1), [colors.white, colors.HexColor("#F8FAFC")]), ("GRID", (0,0), (-1,-1), .25, colors.HexColor("#CBD5E1")), ("VALIGN", (0,0), (-1,-1), "TOP"), ("LEFTPADDING", (0,0), (-1,-1), 3), ("RIGHTPADDING", (0,0), (-1,-1), 3), ("TOPPADDING", (0,0), (-1,-1), 4), ("BOTTOMPADDING", (0,0), (-1,-1), 4)])); story.append(table)
    def page(canvas, _doc):
        canvas.saveState(); canvas.setFont("Helvetica", 7); canvas.setFillColor(colors.HexColor("#64748B")); canvas.drawString(14*mm, 9*mm, "Private APNASTAY business document"); canvas.drawRightString(pagesize[0]-14*mm, 9*mm, f"Page {canvas.getPageNumber()}"); canvas.restoreState()
    pdf.build(story, onFirstPage=page, onLaterPages=page)
    return stream.getvalue()


def render_html(doc: ReportDocument) -> bytes:
    sections = []
    for section in doc.sections:
        head = "".join(f"<th>{escape(c.label)}</th>" for c in section.columns)
        body = "".join("<tr>" + "".join(f"<td>{escape(display(row.get(c.key), c.kind))}</td>" for c in section.columns) + "</tr>" for row in section.rows)
        sections.append(f"<section><h2>{escape(section.title)}</h2><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></section>")
    summary = "".join(f"<div><span>{escape(str(k))}</span><strong>{escape(display(v, 'money') if isinstance(v, Decimal) else str(v))}</strong></div>" for k, v in doc.summary.items())
    html = f'''<!doctype html><html><head><meta charset="utf-8"><title>{escape(doc.title)}</title><style>@page{{size:A4 landscape;margin:14mm}}body{{font-family:Manrope,Arial,sans-serif;color:#172033;margin:30px}}header{{border-bottom:3px solid #12365a;padding-bottom:16px}}.brand{{color:#d95f28;font-weight:800;letter-spacing:.12em}}h1{{color:#12365a;margin:8px 0}}.meta{{color:#64748b;font-size:12px}}.summary{{display:flex;gap:12px;flex-wrap:wrap;margin:18px 0}}.summary div{{border:1px solid #cbd5e1;padding:10px 14px;min-width:150px}}.summary span,.summary strong{{display:block}}.summary span{{font-size:10px;color:#64748b;text-transform:uppercase}}table{{width:100%;border-collapse:collapse;font-size:10px}}th{{background:#12365a;color:white;text-align:left}}th,td{{padding:7px;border:1px solid #cbd5e1;vertical-align:top}}tr:nth-child(even){{background:#f8fafc}}h2{{color:#12365a;margin-top:24px}}@media print{{body{{margin:0}}}}</style></head><body><header><div class="brand">APNASTAY</div><h1>{escape(doc.title)}</h1><div class="meta">{escape(doc.context)} · {doc.period_from:%d %b %Y} to {doc.period_to:%d %b %Y} · Generated {doc.generated_at:%d %b %Y %H:%M} IST · {doc.currency}</div></header><div class="summary">{summary}</div>{''.join(sections)}</body></html>'''
    return html.encode("utf-8")


def render(doc: ReportDocument, output_format: str) -> tuple[bytes, str]:
    if output_format == "pdf": return render_pdf(doc), "application/pdf"
    if output_format == "xlsx": return render_xlsx(doc), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    if output_format == "csv": return render_csv(doc), "text/csv; charset=utf-8"
    if output_format == "html": return render_html(doc), "text/html; charset=utf-8"
    raise HTTPException(status_code=404, detail="Unsupported report format")


def safe_filename(value: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", value.strip()).strip("-.")
    return cleaned[:80] or "Report"


def professional_filename(doc: ReportDocument, extension: str) -> str:
    period_label = doc.period_from.strftime("%Y-%m") if doc.period_from.day == 1 and doc.period_to.month == doc.period_from.month else f"{doc.period_from:%Y%m%d}-{doc.period_to:%Y%m%d}"
    return f"APNASTAY-{safe_filename(doc.filename_context)}-{safe_filename(doc.title)}-{period_label}.{extension}"


def audit_export(db: Session, user: User, doc: ReportDocument, membership: CorporateMembership | None = None) -> None:
    detail = f"report={doc.report_type}; context={doc.context[:120]}; period={doc.period_from.isoformat()}..{doc.period_to.isoformat()}"
    db.add(AuditEvent(actor_user_id=user.id, event_type="REPORT_EXPORTED", entity_type="Report", entity_id=user.id, detail=detail[:500]))
    if membership:
        db.add(CorporateAuditEvent(corporate_account_id=membership.corporate_account_id, actor_membership_id=membership.id, action="REPORT_EXPORTED", detail=detail[:500]))
    db.commit()


def invoice_document(invoice: Invoice, currency: str, payer: str, property_name: str, stay_reference: str | None, allocations: list[tuple[PaymentAllocation, Payment]]) -> ReportDocument:
    rows = [{"description": invoice.purpose.replace("_", " ").title(), "period": f"{invoice.period_start.isoformat()} to {invoice.period_end.isoformat()}", "amount": invoice.corporate_responsibility}]
    payment_rows = [{"date": payment.payment_date, "reference": payment.reference, "method": payment.method, "amount": allocation.amount} for allocation, payment in allocations]
    doc = ReportDocument("invoice", f"Invoice {invoice.invoice_number}", f"{property_name} · Payer: {payer}" + (f" · Stay reference: {stay_reference}" if stay_reference else ""), invoice.period_start, invoice.period_end, [], filename_context="Invoice", currency=currency)
    doc.summary = {"Subtotal": invoice.corporate_responsibility, "Adjustments": invoice.adjustment_amount, "Payments": invoice.amount_paid, "Outstanding": invoice.outstanding_amount, "Status": invoice.status, "Issue date": invoice.issued_date.isoformat(), "Due date": invoice.due_date.isoformat()}
    doc.sections = [ReportSection("Line items", [ReportColumn("description", "Description"), ReportColumn("period", "Billing period"), ReportColumn("amount", "Amount", "money")], rows), ReportSection("Confirmed payments", [ReportColumn("date", "Payment date", "date"), ReportColumn("reference", "Reference"), ReportColumn("method", "Method"), ReportColumn("amount", "Allocated amount", "money")], payment_rows)]
    return doc


def authorized_receipt(db: Session, user: User, receipt_id: str, corporate_context: Callable, tenant_context: Callable):
    membership = None
    if user.role == "corporate":
        membership, account, billing = corporate_context(db, user)
        payer = account.legal_name
        receipt = db.execute(select(Receipt).where(Receipt.id == receipt_id, Receipt.billing_account_id == billing.id)).scalar_one_or_none()
    elif user.role == "tenant":
        tenant = tenant_context(db, user)
        payer = tenant.display_name
        receipt = db.execute(select(Receipt).join(BillingAccount).where(Receipt.id == receipt_id, BillingAccount.tenant_id == tenant.id)).scalar_one_or_none()
    else:
        raise HTTPException(status_code=403, detail="Receipt document access required")
    if receipt is None: raise HTTPException(status_code=404, detail="Receipt not found")
    payment = db.get(Payment, receipt.payment_id)
    prop = db.execute(select(Property.name).join(Tenancy, Tenancy.property_id == Property.id).join(Invoice, Invoice.tenancy_id == Tenancy.id).join(PaymentAllocation, PaymentAllocation.invoice_id == Invoice.id).where(PaymentAllocation.payment_id == payment.id).limit(1)).scalar_one_or_none() or "APNASTAY"
    return receipt, payment, payer, prop, membership


def receipt_document(receipt: Receipt, payment: Payment, payer: str, property_name: str, allocations: list[tuple[PaymentAllocation, Invoice]]) -> ReportDocument:
    rows = [{"invoice": invoice.invoice_number, "period": f"{invoice.period_start.isoformat()} to {invoice.period_end.isoformat()}", "amount": allocation.amount} for allocation, invoice in allocations]
    doc = ReportDocument("receipt", f"Receipt {receipt.receipt_number}", f"{property_name} · Payer: {payer}", payment.payment_date, payment.payment_date, [], filename_context="Receipt")
    doc.summary = {"Amount received": payment.amount, "Payment date": payment.payment_date.isoformat(), "Method": payment.method, "Reference": payment.reference, "Reversal state": payment.reversal_status or "Not reversed"}
    doc.sections = [ReportSection("Invoice allocations", [ReportColumn("invoice", "Invoice"), ReportColumn("period", "Billing period"), ReportColumn("amount", "Allocated amount", "money")], rows)]
    return doc
