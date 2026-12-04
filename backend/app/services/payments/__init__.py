"""Payment provider architecture.

Every payment method implements the same small interface (`PaymentProvider`).
The order service only talks to that interface, so adding a real gateway later
(a card processor, JazzCash, Easypaisa...) means writing one new class and
registering it here, without touching the checkout logic.

Currently:
- Cash on Delivery is fully working. Nothing is charged online; payment is
  marked "paid" when an admin marks the order as delivered.
- "Online payment" is a placeholder. It is reported as unavailable and refuses
  to start a payment. Nothing pretends to charge a card.
"""

from app.services.payments.base import PaymentInitiation, PaymentProvider, PaymentUnavailableError
from app.services.payments.registry import get_provider, payment_options

__all__ = [
    "PaymentInitiation",
    "PaymentProvider",
    "PaymentUnavailableError",
    "get_provider",
    "payment_options",
]
