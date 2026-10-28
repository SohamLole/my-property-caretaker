from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field, field_validator


class RoomOfferingPublic(BaseModel):
    id: str
    name: str
    description: str | None
    monthly_rent: Decimal
    availability: str


class ReviewPublic(BaseModel):
    id: str
    author_display: str
    rating: int
    review_text: str
    created_at: datetime
    verified_stay: bool = True


class PropertyListItem(BaseModel):
    slug: str
    name: str
    city: str
    area: str | None
    summary: str | None
    ownership_type: str
    starting_rent: Decimal | None
    average_rating: float | None
    review_count: int
    booking_cta: str


class PropertyDetail(PropertyListItem):
    offerings: list[RoomOfferingPublic]
    reviews: list[ReviewPublic]
    payment_requirement_type: str


class BookingApplicationCreate(BaseModel):
    property_slug: str = Field(min_length=2, max_length=180)
    room_offering_id: str
    intended_check_in: date
    expected_checkout: date | None = None
    full_name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    mobile: str = Field(min_length=8, max_length=20, pattern=r"^[0-9+() -]+$")
    message: str | None = Field(default=None, max_length=1000)

    @field_validator("expected_checkout")
    @classmethod
    def checkout_after_checkin(cls, value: date | None, info):
        check_in = info.data.get("intended_check_in")
        if value and check_in and value <= check_in:
            raise ValueError("Expected checkout must be after intended check-in")
        return value


class BookingSubmitted(BaseModel):
    reference: str
    status: str
    message: str


class BookingAdminProjection(BaseModel):
    id: str
    reference: str
    property_name: str
    ownership_type: str
    offering_name: str
    intended_check_in: date
    expected_checkout: date | None
    full_name: str
    email: EmailStr
    mobile: str
    message: str | None
    status: str
    created_at: datetime
    history: list[dict]


class BookingDecision(BaseModel):
    action: str
    room_offering_id: str | None = None
    note: str | None = Field(default=None, max_length=500)


class InvitationInfo(BaseModel):
    property_name: str
    offering_name: str
    applicant_name: str
    expires_at: datetime
    valid: bool


class InvitationActivate(BaseModel):
    password: str = Field(min_length=8, max_length=128)


class CheckoutOrderProjection(BaseModel):
    configured: bool
    message: str
    gateway_order_id: str | None = None
    provider_order_id: str | None = None
    key_id: str | None = None
    amount_subunits: int | None = None
    currency: str | None = None
    invoice_number: str | None = None
    purpose: str | None = None
    provider: str = "RAZORPAY"


class CheckoutVerification(BaseModel):
    gateway_order_id: str = Field(min_length=1, max_length=100)
    razorpay_order_id: str = Field(min_length=1, max_length=100)
    razorpay_payment_id: str = Field(min_length=1, max_length=100)
    razorpay_signature: str = Field(min_length=1, max_length=256)


class PaymentVerificationResult(BaseModel):
    status: str
    message: str
    receipt_number: str | None = None


class TenantInvoiceProjection(BaseModel):
    id: str
    invoice_number: str
    purpose: str
    property_name: str
    issued_date: date
    due_date: date
    amount_due: Decimal
    amount_paid: Decimal
    outstanding: Decimal
    status: str
    online_payment_configured: bool
    latest_gateway_status: str | None
    receipt_number: str | None


class EligibleStayProjection(BaseModel):
    tenancy_id: str
    property_name: str
    stay_start: date
    stay_end: date
    review_id: str | None
    rating: int | None
    review_text: str | None
    moderation_status: str | None


class ReviewCreate(BaseModel):
    tenancy_id: str
    rating: int = Field(ge=1, le=5)
    review_text: str = Field(min_length=10, max_length=3000)


class ReviewAdminProjection(BaseModel):
    id: str
    property_name: str
    rating: int
    author_display: str
    review_text: str
    verified_stay: bool
    created_at: datetime
    moderation_status: str


class ReviewModerationInput(BaseModel):
    status: str
    reason: str = Field(min_length=3, max_length=500)
