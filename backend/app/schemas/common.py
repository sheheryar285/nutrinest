"""Shared schema helpers.

Schemas (Pydantic models) describe the JSON the API accepts and returns. They
are separate from ORM models on purpose: the database row for a user contains a
password hash, but the `UserOut` schema simply has no such field, so it can never
leak into a response.
"""

import re
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

PAKISTAN_MOBILE = re.compile(r"^(?:\+92|0092|92|0)?(3\d{9})$")


def normalize_pk_phone(value: str) -> str:
    """Accept 0300-1234567, +92 300 1234567, 923001234567 … → store as +923001234567."""
    digits = re.sub(r"[\s\-()]", "", value)
    match = PAKISTAN_MOBILE.match(digits)
    if not match:
        raise ValueError("Enter a valid Pakistani mobile number, e.g. 0300 1234567")
    return "+92" + match.group(1)


def normalize_postal_code(value: str | None) -> str | None:
    if value is None or value.strip() == "":
        return None
    value = value.strip()
    if not re.fullmatch(r"\d{5}", value):
        raise ValueError("Postal code must be 5 digits")
    return value


def strip_text(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("This field cannot be blank")
    return value


PhonePK = Annotated[str, AfterValidator(normalize_pk_phone)]
PostalCode = Annotated[str | None, AfterValidator(normalize_postal_code)]
NonBlankStr = Annotated[str, AfterValidator(strip_text)]


class ORMModel(BaseModel):
    """Base for response schemas that are built from SQLAlchemy objects."""

    model_config = ConfigDict(from_attributes=True)


class Page[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int
    pages: int


class Message(BaseModel):
    detail: str


class PaginationParams(BaseModel):
    page: int = Field(1, ge=1)
    page_size: int = Field(12, ge=1, le=100)
