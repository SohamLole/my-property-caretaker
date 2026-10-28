from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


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


class Lead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: EmailStr
    phone: str
    property_location: str
    property_type: str | None = None
    message: str | None = None
    status: str
    created_at: datetime


class LeadStats(BaseModel):
    total: int
    new: int
    contacted: int


class LeadStatusResponse(BaseModel):
    ok: bool
    status: str

