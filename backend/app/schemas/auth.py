from datetime import datetime

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.enums import UserRole
from app.schemas.common import NonBlankStr, ORMModel, PhonePK, PostalCode


def check_password_strength(value: str) -> str:
    if len(value) < 8:
        raise ValueError("Password must be at least 8 characters")
    if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
        raise ValueError("Password must contain at least one letter and one number")
    return value


class RegisterIn(BaseModel):
    full_name: NonBlankStr = Field(max_length=120)
    email: EmailStr
    phone: PhonePK | None = None
    password: str = Field(max_length=128)

    _strong = field_validator("password")(check_password_strength)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserOut(ORMModel):
    id: int
    full_name: str
    email: str
    phone: str | None
    role: UserRole
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ProfileUpdate(BaseModel):
    full_name: NonBlankStr | None = Field(None, max_length=120)
    phone: PhonePK | None = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(max_length=128)

    _strong = field_validator("new_password")(check_password_strength)


class AddressIn(BaseModel):
    label: NonBlankStr = Field("Home", max_length=40)
    full_name: NonBlankStr = Field(max_length=120)
    phone: PhonePK
    address: NonBlankStr = Field(max_length=500)
    city: NonBlankStr = Field(max_length=80)
    postal_code: PostalCode = None
    is_default: bool = False


class AddressOut(ORMModel):
    id: int
    label: str
    full_name: str
    phone: str
    address: str
    city: str
    postal_code: str | None
    is_default: bool
