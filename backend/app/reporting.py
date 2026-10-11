from datetime import date
from decimal import Decimal
from typing import Any, Callable

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from app.audit import record_audit, record_corporate_audit
from app.authorization import apnastay_property_scope, corporate_billing_context, corporate_membership, partner_scope, require_role, tenant_context
from app.database import get_db
from app.integrations.reporting import (
    ReportColumn, ReportDocument, ReportRenderError, ReportSection, as_json,
    professional_filename, render, render_pdf, safe_filename,
)
from app.money import ZERO
from app.models import (
    BedInventoryUnit, BillingAccount, BookingApplication,
    CorporateMembership, Invoice, PartnerOrganization, PartnerProperty, Payment,
    PaymentAllocation, Property, Receipt, Reservation,
    RoomOffering, Tenancy, TenancyBillingResponsibility, Tenant, User,
)
from app.statuses import CONFIRMED_PAYMENT_STATES
from app.time import business_today

MAX_EXPORT_ROWS = 5000
MAX_RANGE_DAYS = 366
PRIVATE_HEADERS = {
    "Cache-Control": "private, no-store, max-age=0",
    "Pragma": "no-cache",
    "X-Content-Type-Options": "nosniff",
}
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
        today = business_today()
        start = from_date or today.replace(day=1)
        end = to_date or today
        if start > end:
            raise HTTPException(status_code=422, detail="Report start date must not be after end date")
        if (end - start).days > MAX_RANGE_DAYS:
            raise HTTPException(status_code=422, detail=f"Report date range cannot exceed {MAX_RANGE_DAYS} days")
        return start, end

    def property_ids(properties: list[Property]) -> list[str]:
        if not properties:
            raise HTTPException(status_code=403, detail="No authorized properties are assigned")
        return [item.id for item in properties]

    def build_property_report(db: Session, user: User, report_type: str, start: date, end: date) -> ReportDocument:
        properties = apnastay_property_scope(db, user)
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
        require_role(user, "admin", detail="Super Admin reporting access required")
        if report_type in {"tenant-stays", "rent-collection", "payments", "booking-requests", "occupancy"}:
            return build_property_report(db, user, report_type, start, end)
        properties = apnastay_property_scope(db, user)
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
            orgs, partner_properties = partner_scope(db, user)
            org_by_property = dict(db.execute(select(PartnerProperty.property_id, PartnerOrganization.name).join(PartnerOrganization)).all())
            data = []
            for prop in partner_properties:
                requests = db.scalar(select(func.count()).select_from(BookingApplication).where(BookingApplication.property_id == prop.id, func.date(BookingApplication.created_at).between(start, end))) or 0
                data.append({"organization": org_by_property.get(prop.id, "—"), "plan": "Not configured", "subscription_status": "Not configured", "property": prop.name, "published": "Yes" if prop.public_listing_enabled else "No", "requests": requests})
            doc.summary = {"Partner organizations": len(orgs), "Partner properties": len(partner_properties), "Published listings": sum(1 for p in partner_properties if p.public_listing_enabled)}
            doc.sections = [ReportSection("Partner listings", [ReportColumn("organization", "Partner organization"), ReportColumn("plan", "Plan"), ReportColumn("subscription_status", "Subscription status"), ReportColumn("property", "Property"), ReportColumn("published", "Published listing"), ReportColumn("requests", "Period requests", "integer")], data)]
        return bounded(doc)

    def build_partner_report(db: Session, user: User, report_type: str, start: date, end: date) -> ReportDocument:
        orgs, properties = partner_scope(db, user)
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
        _membership, account, _bill = corporate_billing_context(db, user)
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
            apnastay_property_scope(db, user)
            keys = ["occupancy", "tenant-stays", "rent-collection", "payments", "booking-requests"]
        elif user.role == "partner":
            partner_scope(db, user)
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
        try:
            payload, media_type = render(doc, output_format)
        except ReportRenderError as exc:
            raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
        membership = corporate_membership(db, user) if user.role == "corporate" else None
        audit_export(db, user, doc, membership)
        filename = professional_filename(doc, output_format)
        return Response(payload, media_type=media_type, headers={**PRIVATE_HEADERS, "Content-Disposition": f'attachment; filename="{filename}"'})

    def authorized_invoice(db: Session, user: User, invoice_id: str):
        if user.role == "tenant":
            tenant = tenant_context(db, user, access_detail="Tenant billing access required", missing_detail="Tenant profile is not linked")
            row = db.execute(select(Invoice, BillingAccount, Tenancy, Property).join(BillingAccount).outerjoin(Tenancy, Tenancy.id == Invoice.tenancy_id).outerjoin(Property, Property.id == Tenancy.property_id).where(Invoice.id == invoice_id, BillingAccount.tenant_id == tenant.id)).one_or_none()
            if row is None:
                booking_row = db.execute(select(Invoice, BillingAccount, BookingApplication, Property).join(BillingAccount).join(BookingApplication, BookingApplication.id == Invoice.booking_application_id).join(Property).where(Invoice.id == invoice_id, BillingAccount.tenant_id == tenant.id)).one_or_none()
                if booking_row: return booking_row[0], booking_row[1], tenant.display_name, booking_row[3], None, None
                raise HTTPException(status_code=404, detail="Invoice not found")
            return row[0], row[1], tenant.display_name, row[3], None, None
        if user.role == "corporate":
            membership, account, _billing = corporate_billing_context(db, user)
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
        receipt, payment, payer, prop, membership = authorized_receipt(db, user, receipt_id, corporate_billing_context, tenant_context)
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


def audit_export(db: Session, user: User, doc: ReportDocument, membership: CorporateMembership | None = None) -> None:
    detail = f"report={doc.report_type}; context={doc.context[:120]}; period={doc.period_from.isoformat()}..{doc.period_to.isoformat()}"
    record_audit(db, "REPORT_EXPORTED", "Report", user.id, detail, user.id)
    if membership:
        record_corporate_audit(db, membership, "REPORT_EXPORTED", detail)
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
