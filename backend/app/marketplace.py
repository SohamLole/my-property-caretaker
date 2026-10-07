import hashlib
import json
import secrets
import uuid
from collections import defaultdict, deque
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from threading import Lock
from typing import Callable

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query, Request
from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import settings
from app.corporate_schemas import InvoiceProjection
from app.database import get_db
from app.marketplace_schemas import (
    BookingAdminProjection, BookingApplicationCreate, BookingDecision, BookingSubmitted,
    CheckoutOrderProjection, CheckoutVerification, EligibleStayProjection, InvitationActivate,
    InvitationInfo, PaymentVerificationResult, PropertyDetail, PropertyListItem,
    ReviewAdminProjection, ReviewCreate, ReviewModerationInput, ReviewPublic,
    RoomOfferingPublic, TenantInvoiceProjection,
)
from app.models import (
    AuditEvent, BedInventoryUnit, BillingAccount, BookingApplication, BookingStatusHistory,
    CorporateMembership, GatewayEvent, GatewayOrder, GatewayPaymentAttempt, InventoryHold,
    Invoice, PartnerMembership, PartnerProperty, Payment, PaymentAllocation, Property,
    PropertyAdminMembership, Receipt, Reservation, Review, ReviewModerationHistory,
    RoomOffering, Tenant, TenantInvitation, Tenancy, User,
)
from app.payment_gateway import GatewayConfigurationError, GatewayRequestError, get_payment_provider
from app.schemas import AuthResponse, UserPublic
from app.security import create_access_token, hash_password
from app.services import send_tenant_invitation_email

BOOKING_STATES = {"SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "REJECTED", "INVITATION_SENT", "AWAITING_ACTIVATION", "AWAITING_PAYMENT", "CONFIRMED", "CANCELLED", "EXPIRED"}
TERMINAL_GATEWAY_STATES = {"PAID", "REFUND_REPORTED"}
_rate_buckets: dict[str, deque[datetime]] = defaultdict(deque)
_rate_lock = Lock()


def create_marketplace_router(current_user_dependency: Callable) -> APIRouter:
    router = APIRouter(prefix="/api", tags=["Booking, payments and reviews"])
    provider = get_payment_provider()

    def as_utc(value: datetime) -> datetime:
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)

    def add_audit(db: Session, event_type: str, entity_type: str, entity_id: str, detail: str, actor_id: str | None = None) -> None:
        db.add(AuditEvent(actor_user_id=actor_id, event_type=event_type, entity_type=entity_type, entity_id=entity_id, detail=detail))

    def public_author(name: str) -> str:
        parts = [part for part in name.strip().split() if part]
        return parts[0] if len(parts) == 1 else f"{parts[0]} {parts[-1][0]}."

    def rating_for(db: Session, property_id: str) -> tuple[float | None, int]:
        row = db.execute(
            select(func.avg(Review.rating), func.count(Review.id))
            .join(Tenancy, and_(Tenancy.id == Review.tenancy_id, Tenancy.tenant_id == Review.tenant_id, Tenancy.property_id == Review.property_id))
            .where(Review.property_id == property_id, Review.moderation_status == "PUBLISHED", Tenancy.status == "CHECKED_OUT")
        ).one()
        return (round(float(row[0]), 1) if row[0] is not None else None, int(row[1] or 0))

    def offering_public(db: Session, offering: RoomOffering) -> RoomOfferingPublic:
        available = db.scalar(select(func.count()).select_from(BedInventoryUnit).where(BedInventoryUnit.room_offering_id == offering.id, BedInventoryUnit.status == "AVAILABLE")) or 0
        return RoomOfferingPublic(id=offering.id, name=offering.name, description=offering.description, monthly_rent=offering.monthly_rent, availability="AVAILABLE" if available > 0 else "REQUEST_ONLY")

    def property_item(db: Session, prop: Property) -> PropertyListItem:
        rent = db.scalar(select(func.min(RoomOffering.monthly_rent)).where(RoomOffering.property_id == prop.id, RoomOffering.active.is_(True)))
        average, count = rating_for(db, prop.id)
        cta = "Request Availability" if prop.ownership_type == "PARTNER" else ("Reserve Your Stay" if prop.booking_cta_mode == "RESERVE" else "Request to Book")
        return PropertyListItem(slug=prop.slug, name=prop.name, city=prop.city, area=prop.address_area, summary=prop.public_summary, ownership_type=prop.ownership_type, starting_rent=rent, average_rating=average, review_count=count, booking_cta=cta)

    @router.get("/public/pgs", response_model=list[PropertyListItem])
    def public_properties(
        city: str | None = None, min_rating: int | None = Query(default=None, ge=1, le=5),
        sort: str = Query(default="name", pattern="^(name|rent_asc|rating_desc)$"), db: Session = Depends(get_db),
    ):
        query = select(Property).where(Property.public_listing_enabled.is_(True), Property.slug.is_not(None))
        if city:
            query = query.where(func.lower(Property.city) == city.lower().strip())
        items = [property_item(db, prop) for prop in db.execute(query).scalars().all()]
        if min_rating is not None:
            items = [item for item in items if item.average_rating is not None and item.average_rating >= min_rating]
        if sort == "rent_asc": items.sort(key=lambda item: (item.starting_rent is None, item.starting_rent or 0))
        elif sort == "rating_desc": items.sort(key=lambda item: (item.average_rating is None, -(item.average_rating or 0), item.name))
        else: items.sort(key=lambda item: item.name)
        return items

    @router.get("/public/pgs/{slug}", response_model=PropertyDetail)
    def public_property(slug: str, db: Session = Depends(get_db)):
        prop = db.execute(select(Property).where(Property.slug == slug, Property.public_listing_enabled.is_(True))).scalar_one_or_none()
        if prop is None: raise HTTPException(status_code=404, detail="PG not found")
        base = property_item(db, prop)
        offerings = db.execute(select(RoomOffering).where(RoomOffering.property_id == prop.id, RoomOffering.active.is_(True)).order_by(RoomOffering.monthly_rent)).scalars().all()
        review_rows = db.execute(
            select(Review, Tenant).join(Tenant, Tenant.id == Review.tenant_id)
            .join(Tenancy, and_(Tenancy.id == Review.tenancy_id, Tenancy.tenant_id == Review.tenant_id, Tenancy.property_id == prop.id))
            .where(Review.property_id == prop.id, Review.moderation_status == "PUBLISHED", Tenancy.status == "CHECKED_OUT")
            .order_by(Review.created_at.desc()).limit(20)
        ).all()
        reviews = [ReviewPublic(id=review.id, author_display=public_author(tenant.display_name), rating=review.rating, review_text=review.review_text, created_at=review.created_at) for review, tenant in review_rows]
        return PropertyDetail(**base.model_dump(), offerings=[offering_public(db, item) for item in offerings], reviews=reviews, payment_requirement_type=prop.payment_requirement_type)

    def check_public_rate_limit(request: Request, email: str) -> str:
        ip = request.client.host if request.client else "unknown"
        raw = f"{ip}|{email.lower()}"
        key = hashlib.sha256(f"{settings.jwt_secret}|{raw}".encode()).hexdigest()
        throttle_keys = [
            hashlib.sha256(f"{settings.jwt_secret}|ip|{ip}".encode()).hexdigest(),
            hashlib.sha256(f"{settings.jwt_secret}|email|{email.lower()}".encode()).hexdigest(),
        ]
        now = datetime.now(timezone.utc); cutoff = now - timedelta(hours=1)
        with _rate_lock:
            for throttle_key in throttle_keys:
                bucket = _rate_buckets[throttle_key]
                while bucket and bucket[0] < cutoff: bucket.popleft()
                if len(bucket) >= settings.public_booking_rate_limit:
                    raise HTTPException(status_code=429, detail="Too many booking requests. Please try again later.")
            for throttle_key in throttle_keys: _rate_buckets[throttle_key].append(now)
        return key

    @router.post("/public/booking-applications", response_model=BookingSubmitted, status_code=201)
    def submit_booking(body: BookingApplicationCreate, request: Request, db: Session = Depends(get_db)):
        if body.intended_check_in < date.today(): raise HTTPException(status_code=400, detail="Check-in date cannot be in the past")
        prop = db.execute(select(Property).where(Property.slug == body.property_slug, Property.public_listing_enabled.is_(True))).scalar_one_or_none()
        offering = db.execute(select(RoomOffering).where(RoomOffering.id == body.room_offering_id, RoomOffering.property_id == (prop.id if prop else ""), RoomOffering.active.is_(True))).scalar_one_or_none()
        if prop is None or offering is None: raise HTTPException(status_code=404, detail="Property or room offering not available")
        source_hash = check_public_rate_limit(request, str(body.email))
        recent = db.scalar(select(func.count()).select_from(BookingApplication).where(BookingApplication.source_ip_hash == source_hash, BookingApplication.created_at >= datetime.now(timezone.utc) - timedelta(hours=1))) or 0
        if recent >= settings.public_booking_rate_limit: raise HTTPException(status_code=429, detail="Too many booking requests. Please try again later.")
        booking = BookingApplication(public_reference=f"BK-{secrets.token_hex(4).upper()}", property_id=prop.id, room_offering_id=offering.id, intended_check_in=body.intended_check_in, expected_checkout=body.expected_checkout, full_name=body.full_name.strip(), email=str(body.email).lower(), mobile=body.mobile.strip(), message=body.message.strip() if body.message else None, status="SUBMITTED", source_ip_hash=source_hash)
        db.add(booking); db.flush()
        db.add(BookingStatusHistory(booking_application_id=booking.id, from_status=None, to_status="SUBMITTED", note="Public booking request submitted"))
        add_audit(db, "PUBLIC_BOOKING_SUBMITTED", "BookingApplication", booking.id, f"Booking {booking.public_reference} submitted for property {prop.id}")
        db.commit()
        message = "The partner property will review your availability request." if prop.ownership_type == "PARTNER" else "APNASTAY will review availability and contact you. No tenant account has been created."
        return BookingSubmitted(reference=booking.public_reference, status=booking.status, message=message)

    def allowed_property_ids(db: Session, user: User) -> set[str] | None:
        if user.role == "admin": return None
        if user.role == "property_admin":
            ids = set(db.execute(select(PropertyAdminMembership.property_id).where(PropertyAdminMembership.user_id == user.id, PropertyAdminMembership.status == "ACTIVE")).scalars().all())
            if len(ids) != 1: raise HTTPException(status_code=403, detail="Property Admin must have exactly one active property assignment")
            return ids
        if user.role == "partner":
            org_ids = select(PartnerMembership.partner_organization_id).where(PartnerMembership.user_id == user.id, PartnerMembership.status == "ACTIVE")
            return set(db.execute(select(PartnerProperty.property_id).where(PartnerProperty.partner_organization_id.in_(org_ids))).scalars().all())
        raise HTTPException(status_code=403, detail="Booking operations access required")

    def booking_projection(db: Session, row) -> BookingAdminProjection:
        booking, prop, offering = row
        history = db.execute(select(BookingStatusHistory).where(BookingStatusHistory.booking_application_id == booking.id).order_by(BookingStatusHistory.created_at)).scalars().all()
        return BookingAdminProjection(id=booking.id, reference=booking.public_reference, property_name=prop.name, ownership_type=prop.ownership_type, offering_name=offering.name, intended_check_in=booking.intended_check_in, expected_checkout=booking.expected_checkout, full_name=booking.full_name, email=booking.email, mobile=booking.mobile, message=booking.message, status=booking.status, created_at=booking.created_at, history=[{"status": item.to_status, "at": item.created_at.isoformat(), "note": item.note} for item in history])

    def scoped_booking_rows(db: Session, user: User, booking_id: str | None = None):
        ids = allowed_property_ids(db, user)
        query = select(BookingApplication, Property, RoomOffering).join(Property, Property.id == BookingApplication.property_id).join(RoomOffering, RoomOffering.id == BookingApplication.room_offering_id)
        if ids is not None: query = query.where(BookingApplication.property_id.in_(ids))
        if booking_id: query = query.where(BookingApplication.id == booking_id)
        return db.execute(query.order_by(BookingApplication.created_at.desc())).all()

    @router.get("/operations/booking-applications", response_model=list[BookingAdminProjection])
    def operation_bookings(user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        return [booking_projection(db, row) for row in scoped_booking_rows(db, user)]

    def change_booking_status(db: Session, booking: BookingApplication, new_status: str, actor: User | None, note: str | None = None) -> None:
        if new_status not in BOOKING_STATES: raise HTTPException(status_code=400, detail="Invalid booking status")
        old = booking.status; booking.status = new_status
        db.add(BookingStatusHistory(booking_application_id=booking.id, from_status=old, to_status=new_status, actor_user_id=actor.id if actor else None, note=note))

    def release_expired_holds(db: Session, offering_id: str) -> None:
        now = datetime.now(timezone.utc)
        expired = db.execute(select(InventoryHold, BedInventoryUnit).join(BedInventoryUnit, BedInventoryUnit.id == InventoryHold.bed_inventory_unit_id).where(BedInventoryUnit.room_offering_id == offering_id, InventoryHold.status == "ACTIVE", InventoryHold.expires_at < now).with_for_update()).all()
        for hold, bed in expired:
            hold.status = "EXPIRED"; bed.status = "AVAILABLE"
            booking = db.get(BookingApplication, hold.booking_application_id)
            if booking and booking.status not in {"CONFIRMED", "CANCELLED", "REJECTED"}: change_booking_status(db, booking, "EXPIRED", None, "Inventory hold expired")

    @router.patch("/operations/booking-applications/{booking_id}", response_model=BookingAdminProjection)
    def decide_booking(booking_id: str, body: BookingDecision, background: BackgroundTasks, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        rows = scoped_booking_rows(db, user, booking_id)
        if not rows: raise HTTPException(status_code=404, detail="Booking application not found")
        booking, prop, current_offering = rows[0]; action = body.action.upper()
        if action not in {"UNDER_REVIEW", "ACCEPT", "REJECT", "CANCEL"}: raise HTTPException(status_code=400, detail="Unsupported booking action")
        allowed_from = {"UNDER_REVIEW": {"SUBMITTED"}, "ACCEPT": {"SUBMITTED", "UNDER_REVIEW"}, "REJECT": {"SUBMITTED", "UNDER_REVIEW"}, "CANCEL": {"ACCEPTED", "INVITATION_SENT", "AWAITING_ACTIVATION", "AWAITING_PAYMENT"}}
        if booking.status not in allowed_from[action]: raise HTTPException(status_code=409, detail=f"Cannot {action.lower()} a booking in {booking.status} state")
        if user.role == "partner" and prop.ownership_type != "PARTNER": raise HTTPException(status_code=403, detail="Partner access is limited to partner properties")
        if action == "UNDER_REVIEW": change_booking_status(db, booking, "UNDER_REVIEW", user, body.note)
        elif action == "REJECT": change_booking_status(db, booking, "REJECTED", user, body.note); add_audit(db, "BOOKING_REJECTED", "BookingApplication", booking.id, f"Booking {booking.public_reference} rejected", user.id)
        elif action == "CANCEL":
            hold = db.execute(select(InventoryHold).where(InventoryHold.booking_application_id == booking.id, InventoryHold.status == "ACTIVE").with_for_update()).scalar_one_or_none()
            if hold:
                hold.status = "RELEASED"; db.get(BedInventoryUnit, hold.bed_inventory_unit_id).status = "AVAILABLE"
            reservation = db.execute(select(Reservation).where(Reservation.booking_application_id == booking.id)).scalar_one_or_none()
            if reservation: reservation.status = "CANCELLED"
            change_booking_status(db, booking, "CANCELLED", user, body.note); add_audit(db, "BOOKING_CANCELLED", "BookingApplication", booking.id, f"Booking {booking.public_reference} cancelled and active hold released", user.id)
        elif prop.ownership_type == "PARTNER":
            change_booking_status(db, booking, "ACCEPTED", user, body.note or "Partner acknowledged request")
            add_audit(db, "PARTNER_BOOKING_ACCEPTED", "BookingApplication", booking.id, f"Partner accepted request {booking.public_reference}; no APNASTAY occupancy guarantee or payment", user.id)
        else:
            if user.role == "partner": raise HTTPException(status_code=403, detail="Partner cannot process APNASTAY inventory")
            offering_id = body.room_offering_id or current_offering.id
            offering = db.execute(select(RoomOffering).where(RoomOffering.id == offering_id, RoomOffering.property_id == prop.id, RoomOffering.active.is_(True))).scalar_one_or_none()
            if offering is None: raise HTTPException(status_code=400, detail="Selected room offering is not eligible")
            release_expired_holds(db, offering.id)
            bed = db.execute(select(BedInventoryUnit).where(BedInventoryUnit.room_offering_id == offering.id, BedInventoryUnit.status == "AVAILABLE").order_by(BedInventoryUnit.id).with_for_update(skip_locked=True).limit(1)).scalar_one_or_none()
            if bed is None: raise HTTPException(status_code=409, detail="No eligible inventory is currently available")
            if db.execute(select(TenantInvitation).where(TenantInvitation.booking_application_id == booking.id)).scalar_one_or_none(): raise HTTPException(status_code=409, detail="Invitation already created")
            booking.room_offering_id = offering.id; bed.status = "HELD"
            hold = InventoryHold(booking_application_id=booking.id, bed_inventory_unit_id=bed.id, status="ACTIVE", expires_at=datetime.now(timezone.utc) + timedelta(hours=settings.booking_hold_hours))
            raw_token = secrets.token_urlsafe(32)
            invitation = TenantInvitation(booking_application_id=booking.id, email=booking.email, token_hash=hashlib.sha256(raw_token.encode()).hexdigest(), invited_by_user_id=user.id, expires_at=hold.expires_at)
            db.add_all([hold, invitation]); change_booking_status(db, booking, "ACCEPTED", user, body.note or "Eligible inventory held")
            change_booking_status(db, booking, "INVITATION_SENT", user, "Secure tenant invitation sent")
            add_audit(db, "BOOKING_ACCEPTED", "BookingApplication", booking.id, f"Booking {booking.public_reference} accepted with server-controlled inventory hold", user.id)
            add_audit(db, "TENANT_INVITATION_CREATED", "BookingApplication", booking.id, f"Invitation created for booking {booking.public_reference}", user.id)
            background.add_task(send_tenant_invitation_email, booking.email, booking.full_name, prop.name, raw_token)
        db.commit()
        return booking_projection(db, scoped_booking_rows(db, user, booking_id)[0])

    @router.get("/tenant-invitations/{token}", response_model=InvitationInfo)
    def invitation_info(token: str, db: Session = Depends(get_db)):
        invite = db.execute(select(TenantInvitation).where(TenantInvitation.token_hash == hashlib.sha256(token.encode()).hexdigest())).scalar_one_or_none()
        if invite is None: raise HTTPException(status_code=404, detail="Invitation not found")
        booking, prop, offering = db.execute(select(BookingApplication, Property, RoomOffering).join(Property, Property.id == BookingApplication.property_id).join(RoomOffering, RoomOffering.id == BookingApplication.room_offering_id).where(BookingApplication.id == invite.booking_application_id)).one()
        valid = invite.activated_at is None and as_utc(invite.expires_at) > datetime.now(timezone.utc) and booking.status == "INVITATION_SENT"
        return InvitationInfo(property_name=prop.name, offering_name=offering.name, applicant_name=booking.full_name, expires_at=invite.expires_at, valid=valid)

    @router.post("/tenant-invitations/{token}/activate", response_model=AuthResponse)
    def activate_invitation(token: str, body: InvitationActivate, db: Session = Depends(get_db)):
        invite = db.execute(select(TenantInvitation).where(TenantInvitation.token_hash == hashlib.sha256(token.encode()).hexdigest()).with_for_update()).scalar_one_or_none()
        if invite is None or invite.activated_at is not None or as_utc(invite.expires_at) <= datetime.now(timezone.utc): raise HTTPException(status_code=400, detail="Invitation is invalid or expired")
        booking = db.execute(select(BookingApplication).where(BookingApplication.id == invite.booking_application_id).with_for_update()).scalar_one()
        if db.execute(select(User).where(User.email == invite.email)).scalar_one_or_none(): raise HTTPException(status_code=409, detail="An account already exists for this email; contact APNASTAY support")
        hold = db.execute(select(InventoryHold).where(InventoryHold.booking_application_id == booking.id, InventoryHold.status == "ACTIVE").with_for_update()).scalar_one_or_none()
        if hold is None or as_utc(hold.expires_at) <= datetime.now(timezone.utc):
            change_booking_status(db, booking, "EXPIRED", None, "Invitation inventory hold expired"); db.commit(); raise HTTPException(status_code=409, detail="The inventory hold expired; contact APNASTAY to review availability")
        user = User(email=invite.email, password_hash=hash_password(body.password), name=booking.full_name, role="tenant")
        db.add(user); db.flush()
        tenant = Tenant(display_name=booking.full_name, user_id=user.id); db.add(tenant); db.flush()
        bill = BillingAccount(tenant_id=tenant.id, corporate_account_id=None, account_reference=f"TEN-{booking.public_reference}", currency="INR"); db.add(bill); db.flush()
        reservation = Reservation(booking_application_id=booking.id, bed_inventory_unit_id=hold.bed_inventory_unit_id, tenant_id=tenant.id, status="AWAITING_PAYMENT")
        db.add(reservation)
        prop = db.get(Property, booking.property_id); amount = prop.payment_requirement_amount or Decimal("0")
        if prop.payment_requirement_type != "NONE" and amount > 0:
            invoice = Invoice(billing_account_id=bill.id, tenancy_id=None, booking_application_id=booking.id, purpose=prop.payment_requirement_type, invoice_number=f"BOOK-{booking.public_reference}", period_start=booking.intended_check_in, period_end=booking.expected_checkout or booking.intended_check_in, issued_date=date.today(), due_date=date.today() + timedelta(days=1), corporate_responsibility=amount, adjustment_amount=Decimal("0"), recognized_withholding=Decimal("0"), amount_paid=Decimal("0"), outstanding_amount=amount, status="DUE")
            db.add(invoice); change_booking_status(db, booking, "AWAITING_PAYMENT", user, "Tenant activated; payment required")
        else:
            reservation.status = "CONFIRMED"; hold.status = "CONVERTED"; db.get(BedInventoryUnit, hold.bed_inventory_unit_id).status = "RESERVED"
            change_booking_status(db, booking, "CONFIRMED", user, "Tenant activated; no upfront payment configured")
        invite.activated_at = datetime.now(timezone.utc)
        add_audit(db, "TENANT_INVITATION_ACTIVATED", "BookingApplication", booking.id, f"Invitation activated for booking {booking.public_reference}", user.id)
        db.commit(); db.refresh(user)
        return AuthResponse(token=create_access_token(user.id, user.email, user.role), user=UserPublic.model_validate(user))

    def current_tenant(db: Session, user: User) -> Tenant:
        if user.role != "tenant": raise HTTPException(status_code=403, detail="Tenant access required")
        tenant = db.execute(select(Tenant).where(Tenant.user_id == user.id)).scalar_one_or_none()
        if tenant is None: raise HTTPException(status_code=403, detail="Tenant profile not linked")
        return tenant

    def tenant_invoice_row(db: Session, tenant: Tenant, invoice_id: str | None = None):
        query = select(Invoice, BillingAccount).join(BillingAccount, BillingAccount.id == Invoice.billing_account_id).where(BillingAccount.tenant_id == tenant.id)
        if invoice_id: query = query.where(Invoice.id == invoice_id)
        return db.execute(query.order_by(Invoice.issued_date.desc())).all()

    def invoice_property_name(db: Session, invoice: Invoice) -> str:
        if invoice.booking_application_id:
            return db.execute(select(Property.name).join(BookingApplication, BookingApplication.property_id == Property.id).where(BookingApplication.id == invoice.booking_application_id)).scalar_one()
        if invoice.tenancy_id:
            return db.execute(select(Property.name).join(Tenancy, Tenancy.property_id == Property.id).where(Tenancy.id == invoice.tenancy_id)).scalar_one()
        return "APNASTAY"

    @router.get("/tenant/invoices", response_model=list[TenantInvoiceProjection])
    def tenant_invoices(user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        tenant = current_tenant(db, user); rows = tenant_invoice_row(db, tenant)
        result = []
        for invoice, _ in rows:
            gateway = db.execute(select(GatewayOrder).where(GatewayOrder.invoice_id == invoice.id).order_by(GatewayOrder.created_at.desc()).limit(1)).scalar_one_or_none()
            receipt_number = db.execute(select(Receipt.receipt_number).join(Payment, Payment.id == Receipt.payment_id).join(PaymentAllocation, PaymentAllocation.payment_id == Payment.id).where(PaymentAllocation.invoice_id == invoice.id).order_by(Receipt.issued_date.desc()).limit(1)).scalar_one_or_none()
            result.append(TenantInvoiceProjection(id=invoice.id, invoice_number=invoice.invoice_number, purpose=invoice.purpose, property_name=invoice_property_name(db, invoice), issued_date=invoice.issued_date, due_date=invoice.due_date, amount_due=invoice.corporate_responsibility, amount_paid=invoice.amount_paid, outstanding=invoice.outstanding_amount, status=invoice.status, online_payment_configured=provider.configured, latest_gateway_status=gateway.status if gateway else None, receipt_number=receipt_number))
        return result

    def scoped_invoice_for_payer(db: Session, user: User, invoice_id: str) -> tuple[Invoice, BillingAccount]:
        if user.role == "tenant":
            rows = tenant_invoice_row(db, current_tenant(db, user), invoice_id)
        elif user.role == "corporate":
            membership = db.execute(select(CorporateMembership).where(CorporateMembership.user_id == user.id, CorporateMembership.status == "ACTIVE")).scalar_one_or_none()
            rows = db.execute(select(Invoice, BillingAccount).join(BillingAccount, BillingAccount.id == Invoice.billing_account_id).where(Invoice.id == invoice_id, BillingAccount.corporate_account_id == (membership.corporate_account_id if membership else ""))).all()
        else: raise HTTPException(status_code=403, detail="Billing payer access required")
        if not rows: raise HTTPException(status_code=404, detail="Invoice not found")
        return rows[0]

    def checkout_order(db: Session, user: User, invoice_id: str) -> CheckoutOrderProjection:
        if not provider.configured: return CheckoutOrderProjection(configured=False, message="Online payments are not configured. Please use the payment instructions shown in your portal.")
        invoice, bill = scoped_invoice_for_payer(db, user, invoice_id)
        if invoice.outstanding_amount <= 0: raise HTTPException(status_code=409, detail="Invoice has no outstanding amount")
        amount_subunits_decimal = invoice.outstanding_amount * 100
        if amount_subunits_decimal != amount_subunits_decimal.to_integral_value(): raise HTTPException(status_code=500, detail="Invoice amount has unsupported precision")
        amount_subunits = int(amount_subunits_decimal)
        existing = db.execute(select(GatewayOrder).where(GatewayOrder.invoice_id == invoice.id, GatewayOrder.amount_subunits == amount_subunits, GatewayOrder.status.in_(["CREATED", "PENDING_VERIFICATION"])).order_by(GatewayOrder.created_at.desc())).scalars().first()
        if existing:
            return CheckoutOrderProjection(configured=True, message="Checkout order ready", gateway_order_id=existing.id, provider_order_id=existing.provider_order_id, key_id=settings.razorpay_key_id, amount_subunits=existing.amount_subunits, currency=existing.currency, invoice_number=invoice.invoice_number, purpose=invoice.purpose)
        local_id = str(uuid.uuid4()); idempotency = f"{invoice.id}:{amount_subunits}"
        prior = db.execute(select(GatewayOrder).where(GatewayOrder.idempotency_key == idempotency)).scalar_one_or_none()
        if prior and prior.status == "PAID": raise HTTPException(status_code=409, detail="This invoice payment is already confirmed")
        order = GatewayOrder(id=local_id, billing_account_id=bill.id, invoice_id=invoice.id, provider="RAZORPAY", provider_order_id=f"pending_{local_id}", idempotency_key=idempotency if prior is None else f"{idempotency}:{secrets.token_hex(4)}", amount_subunits=amount_subunits, currency=bill.currency, purpose=invoice.purpose, status="CREATING")
        db.add(order); db.commit()
        try:
            created = provider.create_order(amount_subunits=amount_subunits, currency=bill.currency, receipt=f"gw_{local_id.replace('-', '')}"[:40], notes={"invoice": invoice.invoice_number, "gateway_order": local_id})
        except (GatewayConfigurationError, GatewayRequestError):
            order.status = "CREATE_FAILED"; db.commit(); raise HTTPException(status_code=503, detail="Payment provider is temporarily unavailable")
        if created.amount != amount_subunits or created.currency != bill.currency:
            order.status = "PROVIDER_MISMATCH"; db.commit(); raise HTTPException(status_code=502, detail="Payment provider order mismatch")
        order.provider_order_id = created.id; order.status = "CREATED"; db.commit()
        return CheckoutOrderProjection(configured=True, message="Checkout order ready", gateway_order_id=order.id, provider_order_id=order.provider_order_id, key_id=settings.razorpay_key_id, amount_subunits=order.amount_subunits, currency=order.currency, invoice_number=invoice.invoice_number, purpose=invoice.purpose)

    @router.post("/tenant/invoices/{invoice_id}/checkout", response_model=CheckoutOrderProjection)
    def tenant_checkout(invoice_id: str, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        return checkout_order(db, user, invoice_id)

    @router.post("/corporate/invoices/{invoice_id}/checkout", response_model=CheckoutOrderProjection)
    def corporate_checkout(invoice_id: str, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        return checkout_order(db, user, invoice_id)

    def authorize_gateway_order(db: Session, user: User, order: GatewayOrder) -> None:
        invoice, _ = scoped_invoice_for_payer(db, user, order.invoice_id)
        if invoice.billing_account_id != order.billing_account_id: raise HTTPException(status_code=404, detail="Payment order not found")

    def confirm_captured(db: Session, order: GatewayOrder, payment_entity: dict) -> Receipt | None:
        if order.ledger_payment_id:
            return db.execute(select(Receipt).where(Receipt.payment_id == order.ledger_payment_id)).scalar_one_or_none()
        if payment_entity.get("order_id") != order.provider_order_id or int(payment_entity.get("amount", -1)) != order.amount_subunits or payment_entity.get("currency") != order.currency or payment_entity.get("status") != "captured":
            return None
        provider_payment_id = payment_entity.get("id")
        if not provider_payment_id: return None
        attempt = db.execute(select(GatewayPaymentAttempt).where(GatewayPaymentAttempt.provider_payment_id == provider_payment_id)).scalar_one_or_none()
        if attempt is None:
            attempt = GatewayPaymentAttempt(gateway_order_id=order.id, provider_payment_id=provider_payment_id, status="CAPTURED", signature_verified=True)
            db.add(attempt); db.flush()
        elif attempt.status == "CAPTURED" and order.ledger_payment_id:
            return db.execute(select(Receipt).where(Receipt.payment_id == order.ledger_payment_id)).scalar_one_or_none()
        attempt.status = "CAPTURED"
        invoice = db.execute(select(Invoice).where(Invoice.id == order.invoice_id).with_for_update()).scalar_one()
        amount = Decimal(order.amount_subunits) / Decimal(100)
        if invoice.outstanding_amount != amount: return None
        payment = Payment(billing_account_id=order.billing_account_id, payment_date=date.today(), amount=amount, method="RAZORPAY", reference=provider_payment_id, status="CONFIRMED", unallocated_amount=Decimal("0"), gateway_attempt_id=attempt.id)
        db.add(payment); db.flush(); db.add(PaymentAllocation(payment_id=payment.id, invoice_id=invoice.id, amount=amount))
        invoice.amount_paid += amount; invoice.outstanding_amount = Decimal("0"); invoice.status = "PAID"
        receipt = Receipt(billing_account_id=order.billing_account_id, payment_id=payment.id, receipt_number=f"RCT-{payment.id[:8].upper()}", issued_date=date.today())
        db.add(receipt); order.status = "PAID"; order.ledger_payment_id = payment.id
        if invoice.booking_application_id:
            booking = db.get(BookingApplication, invoice.booking_application_id)
            reservation = db.execute(select(Reservation).where(Reservation.booking_application_id == booking.id)).scalar_one_or_none()
            hold = db.execute(select(InventoryHold).where(InventoryHold.booking_application_id == booking.id)).scalar_one_or_none()
            if booking and reservation and hold:
                reservation.status = "CONFIRMED"; hold.status = "CONVERTED"; db.get(BedInventoryUnit, hold.bed_inventory_unit_id).status = "RESERVED"
                change_booking_status(db, booking, "CONFIRMED", None, "Verified captured online payment")
        add_audit(db, "GATEWAY_PAYMENT_CONFIRMED", "GatewayOrder", order.id, f"Verified captured payment linked to invoice {invoice.id}")
        db.flush(); return receipt

    @router.post("/payments/razorpay/verify", response_model=PaymentVerificationResult)
    def verify_checkout(body: CheckoutVerification, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        order = db.execute(select(GatewayOrder).where(GatewayOrder.id == body.gateway_order_id).with_for_update()).scalar_one_or_none()
        if order is None: raise HTTPException(status_code=404, detail="Payment order not found")
        authorize_gateway_order(db, user, order)
        if body.razorpay_order_id != order.provider_order_id: raise HTTPException(status_code=400, detail="Payment order mismatch")
        if not provider.verify_checkout_signature(stored_order_id=order.provider_order_id, payment_id=body.razorpay_payment_id, signature=body.razorpay_signature): raise HTTPException(status_code=400, detail="Invalid payment signature")
        attempt = db.execute(select(GatewayPaymentAttempt).where(GatewayPaymentAttempt.provider_payment_id == body.razorpay_payment_id)).scalar_one_or_none()
        if attempt is None:
            attempt = GatewayPaymentAttempt(gateway_order_id=order.id, provider_payment_id=body.razorpay_payment_id, status="PENDING_VERIFICATION", signature_verified=True); db.add(attempt)
        try: payment_entity = provider.fetch_payment(body.razorpay_payment_id)
        except GatewayRequestError:
            order.status = "PENDING_VERIFICATION"; db.commit(); return PaymentVerificationResult(status="PENDING_VERIFICATION", message="Payment is processing while provider verification completes.")
        receipt = confirm_captured(db, order, payment_entity)
        if receipt:
            db.commit(); return PaymentVerificationResult(status="CONFIRMED", message="Payment confirmed by the provider and posted to your ledger.", receipt_number=receipt.receipt_number)
        order.status = "PENDING_VERIFICATION"; attempt.status = str(payment_entity.get("status", "PENDING")).upper(); db.commit()
        return PaymentVerificationResult(status="PENDING_VERIFICATION", message="Payment received and pending captured-state verification.")

    @router.post("/webhooks/razorpay")
    async def razorpay_webhook(request: Request, db: Session = Depends(get_db), x_razorpay_signature: str | None = Header(default=None), x_razorpay_event_id: str | None = Header(default=None)):
        raw = await request.body()
        if not x_razorpay_signature or not provider.verify_webhook_signature(raw, x_razorpay_signature): raise HTTPException(status_code=400, detail="Invalid webhook signature")
        event_id = x_razorpay_event_id or hashlib.sha256(raw).hexdigest()
        try: payload = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError): raise HTTPException(status_code=400, detail="Invalid webhook payload")
        event_type = str(payload.get("event", "unknown"))
        event = GatewayEvent(provider="RAZORPAY", provider_event_id=event_id, event_type=event_type, payload_sha256=hashlib.sha256(raw).hexdigest(), processing_status="RECEIVED")
        db.add(event)
        try: db.flush()
        except IntegrityError:
            db.rollback(); return {"ok": True, "duplicate": True}
        payment_entity = (((payload.get("payload") or {}).get("payment") or {}).get("entity") or {})
        if event_type in {"payment.captured", "order.paid"} and payment_entity:
            order = db.execute(select(GatewayOrder).where(GatewayOrder.provider_order_id == payment_entity.get("order_id")).with_for_update()).scalar_one_or_none()
            if order: confirm_captured(db, order, payment_entity)
        elif event_type == "payment.failed" and payment_entity:
            order = db.execute(select(GatewayOrder).where(GatewayOrder.provider_order_id == payment_entity.get("order_id")).with_for_update()).scalar_one_or_none()
            if order and order.status not in TERMINAL_GATEWAY_STATES:
                order.status = "FAILED"
                attempt = db.execute(select(GatewayPaymentAttempt).where(GatewayPaymentAttempt.provider_payment_id == payment_entity.get("id"))).scalar_one_or_none()
                if attempt is None: db.add(GatewayPaymentAttempt(gateway_order_id=order.id, provider_payment_id=payment_entity.get("id"), status="FAILED", failure_code=(payment_entity.get("error_code") or "PROVIDER_FAILED")[:80]))
        elif event_type in {"refund.processed", "payment.refunded"}:
            refund_entity = (((payload.get("payload") or {}).get("refund") or {}).get("entity") or {})
            payment_id = refund_entity.get("payment_id") or payment_entity.get("id")
            attempt = db.execute(select(GatewayPaymentAttempt).where(GatewayPaymentAttempt.provider_payment_id == payment_id)).scalar_one_or_none()
            if attempt:
                order = db.get(GatewayOrder, attempt.gateway_order_id); order.status = "REFUND_REPORTED"
                if order.ledger_payment_id:
                    payment = db.get(Payment, order.ledger_payment_id); payment.reversal_status = "REFUND_PENDING_RECONCILIATION"
                add_audit(db, "GATEWAY_REFUND_REPORTED", "GatewayOrder", order.id, "Provider refund reported; accounting reconciliation required")
        event.processing_status = "PROCESSED"; event.processed_at = datetime.now(timezone.utc); db.commit()
        return {"ok": True}

    @router.get("/tenant/review-eligibility", response_model=list[EligibleStayProjection])
    def review_eligibility(user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        tenant = current_tenant(db, user)
        rows = db.execute(select(Tenancy, Property, Review).join(Property, Property.id == Tenancy.property_id).outerjoin(Review, Review.tenancy_id == Tenancy.id).where(Tenancy.tenant_id == tenant.id, Tenancy.status == "CHECKED_OUT").order_by(Tenancy.expected_checkout.desc())).all()
        return [EligibleStayProjection(tenancy_id=tenancy.id, property_name=prop.name, stay_start=tenancy.start_date, stay_end=tenancy.expected_checkout, review_id=review.id if review else None, rating=review.rating if review else None, review_text=review.review_text if review else None, moderation_status=review.moderation_status if review else None) for tenancy, prop, review in rows if tenancy.expected_checkout]

    @router.post("/tenant/reviews", response_model=EligibleStayProjection, status_code=201)
    def submit_review(body: ReviewCreate, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        tenant = current_tenant(db, user)
        tenancy = db.execute(select(Tenancy).where(Tenancy.id == body.tenancy_id, Tenancy.tenant_id == tenant.id, Tenancy.status == "CHECKED_OUT")).scalar_one_or_none()
        if tenancy is None or tenancy.expected_checkout is None or tenancy.expected_checkout > date.today(): raise HTTPException(status_code=403, detail="This stay is not eligible for review")
        if db.execute(select(Review).where(Review.tenancy_id == tenancy.id)).scalar_one_or_none(): raise HTTPException(status_code=409, detail="A review already exists for this stay")
        review = Review(tenancy_id=tenancy.id, tenant_id=tenant.id, property_id=tenancy.property_id, rating=body.rating, review_text=body.review_text.strip(), moderation_status="PENDING")
        db.add(review); db.flush(); add_audit(db, "REVIEW_SUBMITTED", "Review", review.id, f"Verified-stay review submitted for tenancy {tenancy.id}", user.id); db.commit()
        prop = db.get(Property, tenancy.property_id)
        return EligibleStayProjection(tenancy_id=tenancy.id, property_name=prop.name, stay_start=tenancy.start_date, stay_end=tenancy.expected_checkout, review_id=review.id, rating=review.rating, review_text=review.review_text, moderation_status=review.moderation_status)

    @router.get("/admin/reviews", response_model=list[ReviewAdminProjection])
    def admin_reviews(user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        if user.role != "admin": raise HTTPException(status_code=403, detail="Super Admin access required")
        rows = db.execute(select(Review, Tenant, Property, Tenancy).join(Tenant, Tenant.id == Review.tenant_id).join(Property, Property.id == Review.property_id).join(Tenancy, Tenancy.id == Review.tenancy_id).order_by(Review.created_at.desc())).all()
        return [ReviewAdminProjection(id=r.id, property_name=p.name, rating=r.rating, author_display=public_author(t.display_name), review_text=r.review_text, verified_stay=tenancy.status == "CHECKED_OUT" and tenancy.tenant_id == r.tenant_id and tenancy.property_id == r.property_id, created_at=r.created_at, moderation_status=r.moderation_status) for r, t, p, tenancy in rows]

    @router.patch("/admin/reviews/{review_id}", response_model=ReviewAdminProjection)
    def moderate_review(review_id: str, body: ReviewModerationInput, user: User = Depends(current_user_dependency), db: Session = Depends(get_db)):
        if user.role != "admin": raise HTTPException(status_code=403, detail="Super Admin access required")
        if body.status not in {"PUBLISHED", "REJECTED"}: raise HTTPException(status_code=400, detail="Invalid moderation state")
        row = db.execute(select(Review, Tenant, Property, Tenancy).join(Tenant, Tenant.id == Review.tenant_id).join(Property, Property.id == Review.property_id).join(Tenancy, Tenancy.id == Review.tenancy_id).where(Review.id == review_id)).one_or_none()
        if row is None: raise HTTPException(status_code=404, detail="Review not found")
        review, tenant, prop, tenancy = row; old = review.moderation_status; review.moderation_status = body.status
        db.add(ReviewModerationHistory(review_id=review.id, moderator_user_id=user.id, from_status=old, to_status=body.status, reason=body.reason.strip()))
        add_audit(db, "REVIEW_MODERATED", "Review", review.id, f"Review moderation changed from {old} to {body.status}", user.id); db.commit()
        return ReviewAdminProjection(id=review.id, property_name=prop.name, rating=review.rating, author_display=public_author(tenant.display_name), review_text=review.review_text, verified_stay=tenancy.status == "CHECKED_OUT" and tenancy.tenant_id == review.tenant_id and tenancy.property_id == review.property_id, created_at=review.created_at, moderation_status=review.moderation_status)

    return router
