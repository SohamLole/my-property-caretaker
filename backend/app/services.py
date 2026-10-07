import logging
import smtplib
from datetime import date
from decimal import Decimal
from email.message import EmailMessage

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.models import (
    BedInventoryUnit, BillingAccount, BookingApplication, BookingStatusHistory,
    CorporateAccount, CorporateMembership, Invoice, PartnerMembership,
    PartnerOrganization, PartnerProperty, Payment, PaymentAllocation, Property,
    Receipt, Review, RoomOffering, SecurityDeposit, Tenancy,
    TenancyBillingResponsibility, Tenant, User, PropertyAdminMembership,
)
from app.security import hash_password

logger = logging.getLogger(__name__)


def send_lead_notification_email(lead: dict) -> None:
    if not settings.lead_notification_email_to:
        logger.info("Lead notification email skipped because no recipient is configured.")
        return

    if not settings.smtp_username or not settings.smtp_password:
        logger.warning("Lead notification email skipped because SMTP credentials are missing.")
        return

    message = EmailMessage()
    message["Subject"] = f"New Property Assessment Request: {lead['name']}"
    message["From"] = settings.smtp_from_email
    message["To"] = settings.lead_notification_email_to
    message.set_content(
        "\n".join(
            [
                "A new property assessment request has been submitted.",
                "",
                f"Lead ID: {lead['id']}",
                f"Name: {lead['name']}",
                f"Email: {lead['email']}",
                f"Phone: {lead['phone']}",
                f"Property Location: {lead['property_location']}",
                f"Property Type: {lead.get('property_type') or 'Not specified'}",
                f"Message: {lead.get('message') or 'Not provided'}",
                f"Submitted At: {lead['created_at']}",
            ]
        )
    )

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
        logger.info("Lead notification email sent for %s", lead["id"])
    except Exception:
        logger.exception("Failed to send lead notification email for %s", lead["id"])


def send_tenant_invitation_email(email: str, applicant_name: str, property_name: str, activation_token: str) -> None:
    if not settings.smtp_username or not settings.smtp_password:
        logger.info("Tenant invitation email skipped because SMTP credentials are missing.")
        return
    message = EmailMessage()
    message["Subject"] = f"Activate your APNASTAY account for {property_name}"
    message["From"] = settings.smtp_from_email
    message["To"] = email
    message.set_content(
        f"Hello {applicant_name},\n\nYour booking application for {property_name} has been accepted. "
        f"Activate your invitation-only tenant account here:\n{settings.frontend_url}/tenant/activate/{activation_token}\n\n"
        "This link expires automatically. APNASTAY will never ask for identity documents through this activation link."
    )
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=20) as smtp:
            if settings.smtp_use_tls:
                smtp.starttls()
            smtp.login(settings.smtp_username, settings.smtp_password)
            smtp.send_message(message)
    except Exception:
        logger.exception("Failed to send tenant invitation email")


def seed_user(db: Session, email: str, password: str, name: str, role: str) -> None:
    normalized_email = email.lower().strip()
    user = db.execute(select(User).where(User.email == normalized_email)).scalar_one_or_none()
    if user is None:
        user = User(
            email=normalized_email,
            password_hash=hash_password(password),
            name=name,
            role=role,
        )
        db.add(user)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            user = db.execute(select(User).where(User.email == normalized_email)).scalar_one_or_none()
            if user is None:
                raise
        else:
            logger.info("Seeded %s account: %s", role, normalized_email)
            return

    updates = False
    if user.name != name:
        user.name = name
        updates = True
    if user.role != role:
        user.role = role
        updates = True
    if updates:
        db.commit()
        logger.info("Updated seeded %s account: %s", role, normalized_email)


def seed_default_users(db: Session) -> None:
    seed_user(db, settings.admin_email, settings.admin_password, "Admin", "admin")
    seed_user(
        db,
        settings.demo_client_email,
        settings.demo_client_password,
        "Rajesh Menon",
        "client",
    )
    seed_user(
        db,
        "corporate.finance.dev@apnastay.in",
        "5",
        "Corporate Finance",
        "corporate",
    )
    if settings.app_env != "production":
        seed_user(db, "property.admin.dev@apnastay.in", "2", "Baner Property Admin", "property_admin")
        seed_user(db, "tenant.demo@apnastay.in", "Stay@2026", "Mira Nair", "tenant")
        seed_user(db, "partner.demo@apnastay.in", "Partner@2026", "GreenNest Partner", "partner")
    seed_corporate_fixture(db)
    seed_prompt12_fixture(db)


def seed_corporate_fixture(db: Session) -> None:
    """Guarded fictional fixture for Prompt 11; never creates gateway activity."""
    if settings.app_env == "production":
        return
    if db.execute(select(CorporateAccount).where(CorporateAccount.legal_name == "DEV Corporate Account")).scalar_one_or_none():
        return

    finance_user = db.execute(select(User).where(User.email == "corporate.finance.dev@apnastay.in")).scalar_one()
    account = CorporateAccount(
        legal_name="DEV Corporate Account",
        billing_address="4 Fictional Park, Bengaluru, Karnataka 560001",
        billing_contact="Finance Operations",
        billing_email="billing.dev@apnastay.in",
        phone="+91 80000 00005",
        payment_terms_days=15,
        cost_center_convention="CITY-DEPARTMENT",
        po_agreement_reference="DEV-ACCOM-2026",
        gstin="29ABCDE1234F1Z5",
        tax_identifiers_required=True,
    )
    db.add(account); db.flush()
    membership = CorporateMembership(corporate_account_id=account.id, user_id=finance_user.id, role="CORPORATE_FINANCE", status="ACTIVE")
    bill = BillingAccount(corporate_account_id=account.id, account_reference="CORP-DEV-005", currency="INR")
    properties = [Property(name="APNASTAY Indiranagar", city="Bengaluru"), Property(name="APNASTAY HSR Layout", city="Bengaluru")]
    tenants = [Tenant(display_name="Aarav Mehta"), Tenant(display_name="Diya Rao"), Tenant(display_name="Kabir Shah")]
    db.add_all([membership, bill, *properties, *tenants]); db.flush()
    tenancies = [
        Tenancy(tenant_id=tenants[0].id, property_id=properties[0].id, start_date=date(2026, 7, 1), expected_checkout=date(2027, 6, 30), monthly_rent=Decimal("18000"), status="ACTIVE"),
        Tenancy(tenant_id=tenants[1].id, property_id=properties[0].id, start_date=date(2026, 8, 15), expected_checkout=date(2027, 2, 28), monthly_rent=Decimal("18000"), status="ACTIVE"),
        Tenancy(tenant_id=tenants[2].id, property_id=properties[1].id, start_date=date(2026, 9, 1), expected_checkout=date(2027, 8, 31), monthly_rent=Decimal("16800"), status="ACTIVE"),
    ]
    db.add_all(tenancies); db.flush()
    responsibilities = [
        TenancyBillingResponsibility(tenancy_id=tenancies[0].id, billing_account_id=bill.id, monthly_amount=Decimal("18000"), employee_reference="DEV-EMP-101", cost_center="BLR-ENG", department="Engineering", purchase_order_reference="PO-ACCOM-101", effective_from=date(2026, 7, 1)),
        TenancyBillingResponsibility(tenancy_id=tenancies[1].id, billing_account_id=bill.id, monthly_amount=Decimal("12000"), employee_reference="DEV-EMP-204", cost_center="BLR-SALES", department="Sales", purchase_order_reference="PO-ACCOM-204", effective_from=date(2026, 8, 15)),
        TenancyBillingResponsibility(tenancy_id=tenancies[2].id, billing_account_id=bill.id, monthly_amount=Decimal("16800"), employee_reference="DEV-EMP-309", cost_center="BLR-OPS", department="Operations", purchase_order_reference="PO-ACCOM-309", effective_from=date(2026, 9, 1)),
    ]
    db.add_all(responsibilities); db.flush()

    invoices = [
        Invoice(billing_account_id=bill.id, tenancy_id=tenancies[0].id, invoice_number="INV-DEV-0901", period_start=date(2026, 9, 1), period_end=date(2026, 9, 30), issued_date=date(2026, 9, 1), due_date=date(2026, 9, 15), corporate_responsibility=Decimal("18000"), adjustment_amount=ZERO, recognized_withholding=ZERO, amount_paid=Decimal("18000"), outstanding_amount=ZERO, status="PAID"),
        Invoice(billing_account_id=bill.id, tenancy_id=tenancies[1].id, invoice_number="INV-DEV-0902", period_start=date(2026, 9, 1), period_end=date(2026, 9, 30), issued_date=date(2026, 9, 1), due_date=date(2026, 9, 15), corporate_responsibility=Decimal("12000"), adjustment_amount=ZERO, recognized_withholding=ZERO, amount_paid=Decimal("12000"), outstanding_amount=ZERO, status="PAID"),
        Invoice(billing_account_id=bill.id, tenancy_id=tenancies[2].id, invoice_number="INV-DEV-0903", period_start=date(2026, 9, 1), period_end=date(2026, 9, 30), issued_date=date(2026, 9, 1), due_date=date(2026, 9, 15), corporate_responsibility=Decimal("16800"), adjustment_amount=ZERO, recognized_withholding=ZERO, amount_paid=Decimal("16800"), outstanding_amount=ZERO, status="PAID"),
        Invoice(billing_account_id=bill.id, tenancy_id=tenancies[0].id, invoice_number="INV-DEV-TDS1", period_start=date(2026, 9, 1), period_end=date(2026, 9, 30), issued_date=date(2026, 9, 2), due_date=date(2026, 9, 17), corporate_responsibility=Decimal("100000"), adjustment_amount=ZERO, recognized_withholding=Decimal("10000"), amount_paid=Decimal("90000"), outstanding_amount=ZERO, status="SETTLED"),
        Invoice(billing_account_id=bill.id, tenancy_id=tenancies[0].id, invoice_number="INV-DEV-1001", period_start=date(2026, 10, 1), period_end=date(2026, 10, 31), issued_date=date(2026, 10, 1), due_date=date(2026, 10, 15), corporate_responsibility=Decimal("18000"), adjustment_amount=ZERO, recognized_withholding=ZERO, amount_paid=ZERO, outstanding_amount=Decimal("18000"), status="DUE"),
        Invoice(billing_account_id=bill.id, tenancy_id=tenancies[1].id, invoice_number="INV-DEV-1002", period_start=date(2026, 10, 1), period_end=date(2026, 10, 31), issued_date=date(2026, 10, 1), due_date=date(2026, 10, 15), corporate_responsibility=Decimal("12000"), adjustment_amount=ZERO, recognized_withholding=ZERO, amount_paid=Decimal("6000"), outstanding_amount=Decimal("6000"), status="PARTIALLY_PAID"),
        Invoice(billing_account_id=bill.id, tenancy_id=tenancies[2].id, invoice_number="INV-DEV-1003", period_start=date(2026, 10, 1), period_end=date(2026, 10, 31), issued_date=date(2026, 10, 1), due_date=date(2026, 10, 15), corporate_responsibility=Decimal("16800"), adjustment_amount=Decimal("-800"), recognized_withholding=ZERO, amount_paid=ZERO, outstanding_amount=Decimal("16000"), status="DUE"),
    ]
    db.add_all(invoices); db.flush()
    bulk = Payment(billing_account_id=bill.id, payment_date=date(2026, 9, 12), amount=Decimal("46800"), method="BANK_TRANSFER", reference="UTR-DEV-BULK-46800", status="CONFIRMED", unallocated_amount=ZERO)
    withheld = Payment(billing_account_id=bill.id, payment_date=date(2026, 9, 16), amount=Decimal("90000"), method="BANK_TRANSFER", reference="UTR-DEV-TDS-90000", status="CONFIRMED", unallocated_amount=ZERO)
    credit = Payment(billing_account_id=bill.id, payment_date=date(2026, 10, 3), amount=Decimal("7500"), method="BANK_TRANSFER", reference="UTR-DEV-CREDIT-7500", status="CONFIRMED", unallocated_amount=Decimal("7500"))
    db.add_all([bulk, withheld, credit]); db.flush()
    db.add_all([
        PaymentAllocation(payment_id=bulk.id, invoice_id=invoices[0].id, amount=Decimal("18000")),
        PaymentAllocation(payment_id=bulk.id, invoice_id=invoices[1].id, amount=Decimal("12000")),
        PaymentAllocation(payment_id=bulk.id, invoice_id=invoices[2].id, amount=Decimal("16800")),
        PaymentAllocation(payment_id=withheld.id, invoice_id=invoices[3].id, amount=Decimal("90000")),
        Receipt(billing_account_id=bill.id, payment_id=bulk.id, receipt_number="RCT-DEV-0001", issued_date=date(2026, 9, 12)),
        Receipt(billing_account_id=bill.id, payment_id=withheld.id, receipt_number="RCT-DEV-0002", issued_date=date(2026, 9, 16)),
        Receipt(billing_account_id=bill.id, payment_id=credit.id, receipt_number="RCT-DEV-0003", issued_date=date(2026, 10, 3)),
        SecurityDeposit(billing_account_id=bill.id, tenancy_id=tenancies[1].id, amount=Decimal("36000"), held_status="HELD", refund_status="NOT_DUE"),
    ])
    db.commit()
    logger.info("Seeded guarded DEV Corporate Account fixture")


ZERO = Decimal("0.00")


def seed_prompt12_fixture(db: Session) -> None:
    if settings.app_env == "production":
        return
    apna = db.execute(select(Property).where(Property.name == "APNASTAY Indiranagar")).scalar_one_or_none()
    property_admin = db.execute(select(User).where(User.email == "property.admin.dev@apnastay.in")).scalar_one()
    if apna is not None and db.execute(select(PropertyAdminMembership).where(PropertyAdminMembership.user_id == property_admin.id, PropertyAdminMembership.property_id == apna.id)).scalar_one_or_none() is None:
        db.add(PropertyAdminMembership(property_id=apna.id, user_id=property_admin.id, status="ACTIVE"))
        db.commit()
    if db.execute(select(RoomOffering).limit(1)).scalar_one_or_none():
        return
    if apna is None:
        apna = Property(name="APNASTAY Indiranagar", city="Bengaluru")
        db.add(apna); db.flush()
    apna.slug = "apnastay-indiranagar"
    apna.ownership_type = "APNASTAY"
    apna.public_summary = "A calm, professionally managed stay near Indiranagar's business and transit links."
    apna.address_area = "Indiranagar"
    apna.public_listing_enabled = True
    apna.booking_cta_mode = "RESERVE"
    apna.payment_requirement_type = "RESERVATION_AMOUNT"
    apna.payment_requirement_amount = Decimal("5000")
    if db.execute(select(PropertyAdminMembership).where(PropertyAdminMembership.user_id == property_admin.id, PropertyAdminMembership.property_id == apna.id)).scalar_one_or_none() is None:
        db.add(PropertyAdminMembership(property_id=apna.id, user_id=property_admin.id, status="ACTIVE"))
    single = RoomOffering(property_id=apna.id, name="Private Studio", description="Private furnished room with attached bath.", monthly_rent=Decimal("18000"), active=True)
    twin = RoomOffering(property_id=apna.id, name="Twin Sharing", description="Two-person furnished room with managed common spaces.", monthly_rent=Decimal("12000"), active=True)
    db.add_all([single, twin]); db.flush()
    db.add_all([
        BedInventoryUnit(property_id=apna.id, room_offering_id=single.id, internal_label="DEV-I-101-A", status="AVAILABLE"),
        BedInventoryUnit(property_id=apna.id, room_offering_id=twin.id, internal_label="DEV-I-201-A", status="AVAILABLE"),
        BedInventoryUnit(property_id=apna.id, room_offering_id=twin.id, internal_label="DEV-I-201-B", status="AVAILABLE"),
    ])

    partner_property = Property(name="GreenNest Co-living", city="Bengaluru", slug="green-nest-koramangala", ownership_type="PARTNER", public_summary="A partner-operated co-living property accepting direct availability requests.", address_area="Koramangala", public_listing_enabled=True, booking_cta_mode="REQUEST_AVAILABILITY", payment_requirement_type="NONE")
    db.add(partner_property); db.flush()
    partner_offering = RoomOffering(property_id=partner_property.id, name="Managed Shared Room", description="Availability is confirmed directly by the partner property.", monthly_rent=Decimal("14500"), active=True)
    partner_org = PartnerOrganization(name="GreenNest Living")
    db.add_all([partner_offering, partner_org]); db.flush()
    partner_user = db.execute(select(User).where(User.email == "partner.demo@apnastay.in")).scalar_one()
    db.add_all([PartnerMembership(partner_organization_id=partner_org.id, user_id=partner_user.id, role="PARTNER_ADMIN", status="ACTIVE"), PartnerProperty(partner_organization_id=partner_org.id, property_id=partner_property.id)])

    booking_apna = BookingApplication(public_reference="BK-DEV1001", property_id=apna.id, room_offering_id=single.id, intended_check_in=date(2026, 11, 1), expected_checkout=date(2027, 4, 30), full_name="Neel Kapoor", email="neel.booking@apnastay.in", mobile="+91 90000 00101", message="Prefer a quiet floor.", status="SUBMITTED", source_ip_hash="fixture")
    booking_partner = BookingApplication(public_reference="BK-DEV1002", property_id=partner_property.id, room_offering_id=partner_offering.id, intended_check_in=date(2026, 11, 15), expected_checkout=None, full_name="Tara Iyer", email="tara.booking@apnastay.in", mobile="+91 90000 00102", message=None, status="UNDER_REVIEW", source_ip_hash="fixture")
    db.add_all([booking_apna, booking_partner]); db.flush()
    db.add_all([BookingStatusHistory(booking_application_id=booking_apna.id, from_status=None, to_status="SUBMITTED", note="Fictional development request"), BookingStatusHistory(booking_application_id=booking_partner.id, from_status=None, to_status="SUBMITTED", note="Fictional development request"), BookingStatusHistory(booking_application_id=booking_partner.id, from_status="SUBMITTED", to_status="UNDER_REVIEW", note="Partner reviewing")])

    tenant_user = db.execute(select(User).where(User.email == "tenant.demo@apnastay.in")).scalar_one()
    reviewer = Tenant(display_name="Mira Nair", user_id=tenant_user.id)
    pending_tenant = Tenant(display_name="Rohan Verma")
    db.add_all([reviewer, pending_tenant]); db.flush()
    completed = Tenancy(tenant_id=reviewer.id, property_id=apna.id, start_date=date(2026, 1, 1), expected_checkout=date(2026, 6, 30), monthly_rent=Decimal("18000"), status="CHECKED_OUT")
    completed_pending = Tenancy(tenant_id=pending_tenant.id, property_id=apna.id, start_date=date(2026, 2, 1), expected_checkout=date(2026, 7, 31), monthly_rent=Decimal("12000"), status="CHECKED_OUT")
    other_apna = db.execute(select(Property).where(Property.name == "APNASTAY HSR Layout")).scalar_one_or_none() or apna
    eligible_unreviewed = Tenancy(tenant_id=reviewer.id, property_id=other_apna.id, start_date=date(2026, 7, 15), expected_checkout=date(2026, 9, 30), monthly_rent=Decimal("16800"), status="CHECKED_OUT")
    db.add_all([completed, completed_pending, eligible_unreviewed]); db.flush()
    tenant_bill = BillingAccount(tenant_id=reviewer.id, account_reference="TEN-DEV-REVIEWER", currency="INR")
    db.add(tenant_bill); db.flush()
    db.add(Invoice(billing_account_id=tenant_bill.id, tenancy_id=completed.id, booking_application_id=None, purpose="ACCOMMODATION_ADJUSTMENT", invoice_number="TEN-DEV-0001", period_start=date(2026, 6, 1), period_end=date(2026, 6, 30), issued_date=date(2026, 7, 1), due_date=date(2026, 7, 10), corporate_responsibility=Decimal("3000"), adjustment_amount=ZERO, recognized_withholding=ZERO, amount_paid=ZERO, outstanding_amount=Decimal("3000"), status="DUE"))
    db.add_all([
        Review(tenancy_id=completed.id, tenant_id=reviewer.id, property_id=apna.id, rating=5, review_text="The stay was well managed, billing was clear, and the common areas were consistently maintained.", moderation_status="PUBLISHED"),
        Review(tenancy_id=completed_pending.id, tenant_id=pending_tenant.id, property_id=apna.id, rating=4, review_text="A comfortable stay with responsive on-site coordination and a convenient location.", moderation_status="PENDING"),
    ])
    db.commit()
    logger.info("Seeded guarded Prompt 12 booking and verified-review fixtures")
