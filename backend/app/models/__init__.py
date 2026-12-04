"""Import every model here so `Base.metadata` knows all tables (needed by Alembic)."""

from app.models.cart import CartItem
from app.models.catalog import Category, Product, ProductImage, ProductVariant
from app.models.enums import (
    DiscountType,
    InventoryReason,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    UserRole,
)
from app.models.inventory import InventoryMovement
from app.models.marketing import Coupon, NewsletterSubscriber, Review
from app.models.order import Order, OrderItem
from app.models.user import Address, User

__all__ = [
    "Address",
    "CartItem",
    "Category",
    "Coupon",
    "DiscountType",
    "InventoryMovement",
    "InventoryReason",
    "NewsletterSubscriber",
    "Order",
    "OrderItem",
    "OrderStatus",
    "PaymentMethod",
    "PaymentStatus",
    "Product",
    "ProductImage",
    "ProductVariant",
    "Review",
    "User",
    "UserRole",
]
