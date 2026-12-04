from dataclasses import dataclass
from typing import Protocol

from app.core.errors import AppError
from app.models import Order, PaymentMethod, PaymentStatus


class PaymentUnavailableError(AppError):
    status_code = 400


@dataclass
class PaymentInitiation:
    """What a provider returns when an order is placed."""

    payment_status: PaymentStatus
    # A real gateway would return a hosted-payment URL to send the customer to.
    redirect_url: str | None = None
    provider_reference: str | None = None


class PaymentProvider(Protocol):
    method: PaymentMethod
    label: str
    description: str

    def is_available(self) -> bool: ...

    def initiate(self, order: Order) -> PaymentInitiation: ...
