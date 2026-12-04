from app.core.config import settings
from app.models import Order, PaymentMethod, PaymentStatus
from app.schemas.order import PaymentOptionOut
from app.services.payments.base import PaymentInitiation, PaymentProvider, PaymentUnavailableError


class CashOnDeliveryProvider:
    method = PaymentMethod.COD
    label = "Cash on Delivery"
    description = "Pay in cash when your order arrives."

    def is_available(self) -> bool:
        return True

    def initiate(self, order: Order) -> PaymentInitiation:
        # Nothing to charge now; payment is collected at the door.
        return PaymentInitiation(payment_status=PaymentStatus.PENDING)


class OnlinePaymentPlaceholder:
    """Placeholder for a future card / mobile-wallet gateway.

    To integrate a real provider:
      1. Add its credentials to .env and set ONLINE_PAYMENTS_ENABLED=true.
      2. Implement `initiate` to create a payment session with the provider's API
         and return its redirect URL.
      3. Add a webhook endpoint that verifies the provider's signature and marks
         the order's payment_status as PAID (never trust the browser for this).
    """

    method = PaymentMethod.ONLINE
    label = "Card / Mobile Wallet"
    description = "Online payment is coming soon. Not yet available."

    def is_available(self) -> bool:
        return settings.online_payments_enabled and bool(settings.payment_provider_api_key)

    def initiate(self, order: Order) -> PaymentInitiation:
        raise PaymentUnavailableError(
            "Online payment is not available yet. Please choose Cash on Delivery."
        )


_PROVIDERS: dict[PaymentMethod, PaymentProvider] = {
    PaymentMethod.COD: CashOnDeliveryProvider(),
    PaymentMethod.ONLINE: OnlinePaymentPlaceholder(),
}


def get_provider(method: PaymentMethod) -> PaymentProvider:
    provider = _PROVIDERS[method]
    if not provider.is_available():
        raise PaymentUnavailableError(
            f"{provider.label} is not available yet. Please choose Cash on Delivery."
        )
    return provider


def payment_options() -> list[PaymentOptionOut]:
    return [
        PaymentOptionOut(
            method=p.method, label=p.label, description=p.description, available=p.is_available()
        )
        for p in _PROVIDERS.values()
    ]
