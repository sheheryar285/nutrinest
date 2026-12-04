"""Fixed sets of allowed values.

They are stored as short strings with a CHECK constraint (`native_enum=False`),
which is easier to evolve with migrations than PostgreSQL ENUM types.
"""

import enum

from sqlalchemy import Enum


class UserRole(enum.StrEnum):
    CUSTOMER = "customer"
    ADMIN = "admin"


class OrderStatus(enum.StrEnum):
    PENDING = "pending"
    CONFIRMED = "confirmed"
    PROCESSING = "processing"
    SHIPPED = "shipped"
    DELIVERED = "delivered"
    CANCELLED = "cancelled"


class PaymentMethod(enum.StrEnum):
    COD = "cod"  # Cash on Delivery
    ONLINE = "online"  # placeholder for a future card/wallet gateway


class PaymentStatus(enum.StrEnum):
    PENDING = "pending"
    PAID = "paid"
    FAILED = "failed"
    REFUNDED = "refunded"


class DiscountType(enum.StrEnum):
    PERCENT = "percent"
    FIXED = "fixed"


class InventoryReason(enum.StrEnum):
    INITIAL = "initial"  # opening stock when a variant is created
    SALE = "sale"  # stock leaves because an order was placed
    CANCELLATION = "cancellation"  # stock returns because an order was cancelled
    RESTOCK = "restock"  # new stock received
    ADJUSTMENT = "adjustment"  # manual correction (damage, recount...)


def str_enum(enum_cls: type[enum.Enum], name: str) -> Enum:
    """SQLAlchemy column type storing the enum's *value* (e.g. "cod")."""
    return Enum(
        enum_cls,
        name=name,
        native_enum=False,
        length=20,
        create_constraint=True,
        validate_strings=True,
        values_callable=lambda cls: [member.value for member in cls],
    )
