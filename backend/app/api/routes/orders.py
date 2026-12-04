from typing import Annotated

from fastapi import APIRouter, Query, status
from sqlalchemy import func, select

from app.api.deps import AdminUser, CurrentUser, DbSession
from app.models import Order, OrderItem
from app.schemas.common import Page
from app.schemas.order import (
    CouponCheckIn,
    CouponCheckOut,
    OrderCreate,
    OrderOut,
    OrderStatusUpdate,
    OrderSummary,
    PaymentOptionOut,
)
from app.services import cart_service, coupon_service, order_service
from app.services.payments import payment_options
from app.services.utils import money, page_count

router = APIRouter(tags=["Orders & checkout"])


@router.get("/checkout/payment-options", response_model=list[PaymentOptionOut])
def get_payment_options() -> list[PaymentOptionOut]:
    return payment_options()


@router.post("/checkout/coupon", response_model=CouponCheckOut)
def check_coupon(data: CouponCheckIn, db: DbSession, user: CurrentUser) -> CouponCheckOut:
    """Preview a coupon against the customer's current cart (nothing is saved)."""
    cart = cart_service.get_cart(db, user)
    coupon = coupon_service.find_coupon(db, data.code)
    discount = coupon_service.discount_for(coupon, cart.subtotal)
    return CouponCheckOut(
        code=coupon.code,
        description=coupon.description,
        discount_amount=discount,
        subtotal=cart.subtotal,
        shipping_fee=cart.shipping_fee,
        total=money(cart.subtotal - discount + cart.shipping_fee),
    )


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def place_order(data: OrderCreate, db: DbSession, user: CurrentUser) -> OrderOut:
    order = order_service.place_order(db, user, data)
    return order_service.to_order_out(order, user)


@router.get("/orders", response_model=Page[OrderSummary])
def my_orders(
    db: DbSession,
    user: CurrentUser,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
) -> Page[OrderSummary]:
    """The logged-in customer's own orders (admins use /admin/orders for everyone's)."""
    base = select(Order).where(Order.user_id == user.id)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    orders = db.scalars(
        base.order_by(Order.created_at.desc()).limit(page_size).offset((page - 1) * page_size)
    ).all()
    counts = dict(
        db.execute(
            select(OrderItem.order_id, func.sum(OrderItem.quantity))
            .where(OrderItem.order_id.in_([o.id for o in orders]))
            .group_by(OrderItem.order_id)
        ).all()
    )
    items = []
    for order in orders:
        summary = OrderSummary.model_validate(order)
        summary.item_count = int(counts.get(order.id, 0))
        items.append(summary)
    return Page(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=page_count(total, page_size),
    )


@router.get("/orders/{id_or_number}", response_model=OrderOut)
def get_order(id_or_number: str, db: DbSession, user: CurrentUser) -> OrderOut:
    order = order_service.get_order_for_user(db, user, id_or_number)
    return order_service.to_order_out(order, user)


@router.post("/orders/{order_id}/cancel", response_model=OrderOut)
def cancel_order(order_id: int, db: DbSession, user: CurrentUser) -> OrderOut:
    order = order_service.cancel_by_customer(db, user, order_id)
    return order_service.to_order_out(order, user)


@router.put("/orders/{order_id}/status", response_model=OrderOut)
def update_status(
    order_id: int, data: OrderStatusUpdate, db: DbSession, admin: AdminUser
) -> OrderOut:
    order = order_service.change_status(db, order_id, data.status, admin)
    return order_service.to_order_out(order, admin)
