from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: EmailStr
    name: str
    role: str


class RegisterInput(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)


class LoginInput(BaseModel):
    # Accepts an email in normal use; development also supports the guarded "5" alias.
    email: str = Field(min_length=1)
    password: str


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class LeadCreate(BaseModel):
    name: str = Field(min_length=1)
    email: EmailStr
    phone: str = Field(min_length=4)
    property_location: str = Field(min_length=1)
    property_type: str | None = None
    message: str | None = None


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

