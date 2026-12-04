"""Order placement and the order lifecycle.

`place_order` is the most important function in the backend. It runs as ONE
database transaction: either every step succeeds and is saved together, or an
error rolls everything back and the database is left exactly as it was.
"""

from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError, ConflictError, NotFoundError
from app.models import (
    Address,
    CartItem,
    InventoryMovement,
    InventoryReason,
    Order,
    OrderItem,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ProductVariant,
    User,
    UserRole,
)
from app.schemas.order import OrderCreate, OrderOut
from app.services import coupon_service
from app.services.cart_service import line_issue, shipping_for
from app.services.payments import get_provider
from app.services.utils import generate_order_number, money

# Which status may follow which. Anything else is rejected.
ALLOWED_TRANSITIONS: dict[OrderStatus, set[OrderStatus]] = {
    OrderStatus.PENDING: {OrderStatus.CONFIRMED, OrderStatus.CANCELLED},
    OrderStatus.CONFIRMED: {OrderStatus.PROCESSING, OrderStatus.CANCELLED},
    OrderStatus.PROCESSING: {OrderStatus.SHIPPED, OrderStatus.CANCELLED},
    OrderStatus.SHIPPED: {OrderStatus.DELIVERED},
    OrderStatus.DELIVERED: set(),
    OrderStatus.CANCELLED: set(),
}
CUSTOMER_CANCELLABLE = {OrderStatus.PENDING, OrderStatus.CONFIRMED}


def place_order(db: Session, user: User, data: OrderCreate) -> Order:
    # Fail fast if the chosen payment method is not available (e.g. the online placeholder).
    provider = get_provider(data.payment_method)

    cart_items = db.scalars(
        select(CartItem).where(CartItem.user_id == user.id).order_by(CartItem.product_variant_id)
    ).all()
    if not cart_items:
        raise AppError("Your cart is empty")

    # 1. LOCK the stock rows we are about to change (SELECT ... FOR UPDATE).
    #    A second checkout buying the same item now waits until we commit, then sees
    #    the reduced stock. This is what prevents two customers buying the last pack.
    #    Locking in a consistent order (by id) avoids deadlocks between checkouts.
    variant_ids = [item.product_variant_id for item in cart_items]
    variants = {
        v.id: v
        for v in db.scalars(
            select(ProductVariant)
            .where(ProductVariant.id.in_(variant_ids))
            .order_by(ProductVariant.id)
            .with_for_update()
        ).all()
    }

    # 2. VALIDATE every line against the locked, current data.
    problems = []
    for item in cart_items:
        variant = variants.get(item.product_variant_id)
        issue = "no longer available" if variant is None else line_issue(variant, item.quantity)
        if issue:
            name = f"{variant.product.name} ({variant.weight_label})" if variant else "An item"
            problems.append(f"{name}: {issue}")
    if problems:
        raise ConflictError("Please review your cart. " + "; ".join(problems))

    # 3. PRICE the order from database prices only.
    subtotal = money(
        sum((variants[i.product_variant_id].price * i.quantity for i in cart_items), Decimal("0"))
    )
    discount = Decimal("0.00")
    coupon = None
    if data.coupon_code:
        coupon = coupon_service.find_coupon(db, data.coupon_code, for_update=True)
        discount = coupon_service.discount_for(coupon, subtotal)
    shipping = shipping_for(subtotal)
    total = money(subtotal - discount + shipping)

    # 4. CREATE the order with snapshots of the address and of each product line.
    s = data.shipping
    order = Order(
        user_id=user.id,
        order_number=generate_order_number(),
        subtotal=subtotal,
        shipping_fee=shipping,
        discount_amount=discount,
        total_amount=total,
        coupon_id=coupon.id if coupon else None,
        coupon_code=coupon.code if coupon else None,
        payment_method=data.payment_method,
        payment_status=PaymentStatus.PENDING,
        order_status=OrderStatus.PENDING,
        shipping_full_name=s.full_name,
        shipping_phone=s.phone,
        shipping_email=str(s.email).lower(),
        shipping_address=s.address,
        shipping_city=s.city,
        shipping_postal_code=s.postal_code,
        notes=(data.notes or "").strip() or None,
    )
    db.add(order)
    db.flush()  # assigns order.id

    for item in cart_items:
        variant = variants[item.product_variant_id]
        product = variant.product
        order.items.append(
            OrderItem(
                product_variant_id=variant.id,
                product_id_snapshot=product.id,
                product_name_snapshot=product.name,
                product_slug_snapshot=product.slug,
                image_url_snapshot=product.image_url,
                weight_snapshot=variant.weight_label,
                sku_snapshot=variant.sku,
                unit_price=variant.price,
                quantity=item.quantity,
                subtotal=money(variant.price * item.quantity),
            )
        )
        # 5. DECREMENT stock and write the inventory ledger entry.
        variant.stock_quantity -= item.quantity
        db.add(
            InventoryMovement(
                product_variant_id=variant.id,
                quantity_change=-item.quantity,
                stock_after=variant.stock_quantity,
                reason=InventoryReason.SALE,
                order_id=order.id,
                note=order.order_number,
            )
        )
        db.delete(item)  # 6. EMPTY the cart

    if coupon:
        coupon.times_used += 1

    if data.save_address and not db.scalar(
        select(func.count(Address.id)).where(
            Address.user_id == user.id, Address.address == s.address, Address.city == s.city
        )
    ):
        has_any = db.scalar(select(func.count(Address.id)).where(Address.user_id == user.id))
        db.add(
            Address(
                user_id=user.id,
                full_name=s.full_name,
                phone=s.phone,
                address=s.address,
                city=s.city,
                postal_code=s.postal_code,
                is_default=not has_any,
            )
        )

    # 7. Ask the payment provider to start payment (COD: nothing to charge now).
    initiation = provider.initiate(order)
    order.payment_status = initiation.payment_status

    # 8. COMMIT: all of the above becomes permanent at once.
    db.commit()
    return get_order(db, order.id)


def get_order(db: Session, order_id: int) -> Order:
    order = db.scalar(select(Order).where(Order.id == order_id).options(selectinload(Order.items)))
    if order is None:
        raise NotFoundError("Order not found")
    return order


def get_order_for_user(db: Session, user: User, id_or_number: str) -> Order:
    stmt = select(Order).options(selectinload(Order.items))
    stmt = (
        stmt.where(Order.id == int(id_or_number))
        if id_or_number.isdigit()
        else stmt.where(Order.order_number == id_or_number)
    )
    order = db.scalar(stmt)
    # Customers may only see their own orders; others get the same 404 as a missing order.
    if order is None or (user.role != UserRole.ADMIN and order.user_id != user.id):
        raise NotFoundError("Order not found")
    return order


def to_order_out(order: Order, viewer: User) -> OrderOut:
    out = OrderOut.model_validate(order)
    if viewer.role == UserRole.ADMIN:
        allowed = ALLOWED_TRANSITIONS[order.order_status]
        out.allowed_next_statuses = [s for s in OrderStatus if s in allowed]  # lifecycle order
    out.can_cancel = order.order_status in CUSTOMER_CANCELLABLE
    return out


def _restock(db: Session, order: Order, user: User) -> None:
    variant_ids = [i.product_variant_id for i in order.items if i.product_variant_id]
    variants = {
        v.id: v
        for v in db.scalars(
            select(ProductVariant)
            .where(ProductVariant.id.in_(variant_ids))
            .order_by(ProductVariant.id)
            .with_for_update()
        ).all()
    }
    for item in order.items:
        variant = variants.get(item.product_variant_id)
        if variant is None:
            continue
        variant.stock_quantity += item.quantity
        db.add(
            InventoryMovement(
                product_variant_id=variant.id,
                quantity_change=item.quantity,
                stock_after=variant.stock_quantity,
                reason=InventoryReason.CANCELLATION,
                order_id=order.id,
                created_by_id=user.id,
                note=order.order_number,
            )
        )


def change_status(db: Session, order_id: int, new_status: OrderStatus, admin: User) -> Order:
    # Lock the order row so two admins cannot change it at the same moment.
    order = db.scalar(select(Order).where(Order.id == order_id).with_for_update())
    if order is None:
        raise NotFoundError("Order not found")
    if new_status == order.order_status:
        return get_order(db, order.id)
    if new_status not in ALLOWED_TRANSITIONS[order.order_status]:
        raise AppError(
            f"An order that is '{order.order_status.value}' cannot be changed to "
            f"'{new_status.value}'"
        )

    order.order_status = new_status
    if new_status == OrderStatus.CANCELLED:
        _restock(db, order, admin)
        if order.payment_status == PaymentStatus.PAID:
            order.payment_status = PaymentStatus.REFUNDED
    elif new_status == OrderStatus.DELIVERED and order.payment_method == PaymentMethod.COD:
        order.payment_status = PaymentStatus.PAID  # cash collected on delivery

    db.commit()
    return get_order(db, order.id)


def cancel_by_customer(db: Session, user: User, order_id: int) -> Order:
    order = db.scalar(select(Order).where(Order.id == order_id).with_for_update())
    if order is None or order.user_id != user.id:
        raise NotFoundError("Order not found")
    if order.order_status not in CUSTOMER_CANCELLABLE:
        raise AppError("This order can no longer be cancelled. Please contact support.")
    order.order_status = OrderStatus.CANCELLED
    _restock(db, order, user)
    db.commit()
    return get_order(db, order.id)
