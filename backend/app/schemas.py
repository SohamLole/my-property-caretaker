from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, ValidationInfo, field_validator


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: EmailStr
    name: str
    role: str


class RegisterInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    name: str = Field(min_length=1, max_length=255)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 UTF-8 bytes")
        return value


class LoginInput(BaseModel):
    # Accepts an email in normal use; development also supports the guarded "5" alias.
    email: str = Field(min_length=1)
    password: str = Field(min_length=1, max_length=128)


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class LeadCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    email: EmailStr
    phone: str = Field(min_length=4, max_length=64)
    property_location: str = Field(min_length=1, max_length=255)
    property_type: str | None = Field(default=None, max_length=120)
    message: str | None = Field(default=None, max_length=4000)
    services_requested: list[str] = Field(default_factory=list, max_length=20)
    current_stage: str | None = Field(default=None, max_length=120)
    preferred_timing: str | None = Field(default=None, max_length=120)
    priorities: list[str] = Field(default_factory=list, max_length=20)
    preferred_contact: str | None = Field(default=None, max_length=32)

    @field_validator("services_requested", "priorities")
    @classmethod
    def clean_choices(cls, values: list[str]) -> list[str]:
        cleaned = [value.strip() for value in values]
        if any(not value or len(value) > 120 for value in cleaned):
            raise ValueError("Each choice must contain 1 to 120 characters")
        if len(cleaned) != len(set(cleaned)):
            raise ValueError("Choices must not be repeated")
        return cleaned


class Lead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: EmailStr
    phone: str
    property_location: str
    property_type: str | None = None
    message: str | None = None
    services_requested: list[str] = Field(default_factory=list)
    current_stage: str | None = None
    preferred_timing: str | None = None
    priorities: list[str] = Field(default_factory=list)
    preferred_contact: str | None = None
    status: str
    created_at: datetime


class LeadStats(BaseModel):
    total: int
    new: int
    contacted: int


class LeadStatusResponse(BaseModel):
    ok: bool
    status: str


class LeadMessageCreate(BaseModel):
    subject: str = Field(min_length=1, max_length=200)
    body: str = Field(min_length=1, max_length=4000)

    @field_validator("subject", "body")
    @classmethod
    def nonempty_message(cls, value: str, info: ValidationInfo) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message content is required")
        if info.field_name == "subject" and ("\r" in cleaned or "\n" in cleaned):
            raise ValueError("Subject must be a single line")
        return cleaned


class LeadOutboundMessagePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    lead_id: str
    sender_user_id: str | None
    recipient_email: EmailStr
    subject: str
    body: str
    delivery_status: str
    created_at: datetime
    sent_at: datetime | None

