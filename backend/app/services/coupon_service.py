from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models import Coupon, DiscountType
from app.services.utils import money


def find_coupon(db: Session, code: str, *, for_update: bool = False) -> Coupon:
    stmt = select(Coupon).where(func.upper(Coupon.code) == code.strip().upper())
    if for_update:
        stmt = stmt.with_for_update()
    coupon = db.scalar(stmt)
    if coupon is None or not coupon.is_active:
        raise AppError("This coupon code is not valid")
    return coupon


def discount_for(coupon: Coupon, subtotal: Decimal) -> Decimal:
    """Validate the coupon against a subtotal and return the discount amount."""
    if coupon.expires_at and coupon.expires_at < datetime.now(UTC):
        raise AppError("This coupon has expired")
    if coupon.usage_limit is not None and coupon.times_used >= coupon.usage_limit:
        raise AppError("This coupon has reached its usage limit")
    if subtotal < coupon.min_order_amount:
        raise AppError(f"This coupon needs a minimum order of Rs {coupon.min_order_amount:,.0f}")

    if coupon.discount_type == DiscountType.PERCENT:
        discount = subtotal * coupon.value / Decimal(100)
    else:
        discount = coupon.value
    if coupon.max_discount_amount is not None:
        discount = min(discount, coupon.max_discount_amount)
    return money(min(discount, subtotal))  # never more than the goods themselves
