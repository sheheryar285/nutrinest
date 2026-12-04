"""Admin dashboard statistics and management queries.

Every number on the dashboard is computed here with SQL aggregates (SUM, COUNT,
GROUP BY) over real rows. Nothing is hard-coded.
"""

from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import Date, cast, func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError, NotFoundError
from app.models import (
    Category,
    InventoryMovement,
    Order,
    OrderItem,
    OrderStatus,
    Product,
    ProductVariant,
    User,
    UserRole,
)
from app.schemas.admin import (
    AdminOrderSummary,
    CategorySales,
    CustomerOut,
    DailySales,
    DashboardStats,
    InventoryRow,
    RecentOrder,
    StatusCount,
    StockAdjustIn,
    TopProduct,
)
from app.services.utils import money

LOW_STOCK_THRESHOLD = 10
PAKISTAN_UTC_OFFSET = timedelta(hours=5)  # PKT has no daylight saving


def _not_cancelled():
    return Order.order_status != OrderStatus.CANCELLED


def _summary_fields(order: Order) -> dict:
    return {
        "id": order.id,
        "order_number": order.order_number,
        "order_status": order.order_status,
        "payment_method": order.payment_method,
        "payment_status": order.payment_status,
        "total_amount": order.total_amount,
        "created_at": order.created_at,
    }


def _item_counts(db: Session, order_ids: list[int]) -> dict[int, int]:
    if not order_ids:
        return {}
    rows = db.execute(
        select(OrderItem.order_id, func.sum(OrderItem.quantity))
        .where(OrderItem.order_id.in_(order_ids))
        .group_by(OrderItem.order_id)
    ).all()
    return {order_id: int(n) for order_id, n in rows}


def dashboard_stats(db: Session) -> DashboardStats:
    total_sales = db.scalar(
        select(func.coalesce(func.sum(Order.total_amount), 0)).where(_not_cancelled())
    )
    valid_orders = db.scalar(select(func.count(Order.id)).where(_not_cancelled())) or 0
    total_orders = db.scalar(select(func.count(Order.id))) or 0
    total_customers = db.scalar(select(func.count(User.id)).where(User.role == UserRole.CUSTOMER))
    active_products = db.scalar(select(func.count(Product.id)).where(Product.is_active.is_(True)))
    pending_orders = db.scalar(
        select(func.count(Order.id)).where(Order.order_status == OrderStatus.PENDING)
    )
    low_stock = db.scalar(
        select(func.count(ProductVariant.id))
        .join(Product)
        .where(
            ProductVariant.is_active.is_(True),
            Product.is_active.is_(True),
            ProductVariant.stock_quantity <= LOW_STOCK_THRESHOLD,
        )
    )

    # Revenue per day for the last 30 days, in Pakistan time. Days with no orders are
    # filled with zero so the chart has a continuous axis.
    today = (datetime.now(UTC) + PAKISTAN_UTC_OFFSET).date()
    start = today - timedelta(days=29)
    local_day = cast(func.timezone("Asia/Karachi", Order.created_at), Date)
    rows = db.execute(
        select(local_day, func.sum(Order.total_amount), func.count(Order.id))
        .where(_not_cancelled(), local_day >= start)
        .group_by(local_day)
    ).all()
    by_day = {day: (revenue, count) for day, revenue, count in rows}
    sales_30 = []
    for offset in range(30):
        day: date = start + timedelta(days=offset)
        revenue, count = by_day.get(day, (Decimal("0"), 0))
        sales_30.append(DailySales(day=day, revenue=money(revenue), orders=count))

    status_rows = db.execute(
        select(Order.order_status, func.count(Order.id)).group_by(Order.order_status)
    ).all()
    counts = dict(status_rows)
    by_status = [StatusCount(status=s, count=counts.get(s, 0)) for s in OrderStatus]

    top_rows = db.execute(
        select(
            OrderItem.product_id_snapshot,
            func.max(OrderItem.product_name_snapshot),
            func.sum(OrderItem.quantity),
            func.sum(OrderItem.subtotal),
        )
        .join(Order)
        .where(_not_cancelled())
        .group_by(OrderItem.product_id_snapshot)
        .order_by(func.sum(OrderItem.subtotal).desc())
        .limit(5)
    ).all()
    top_products = [
        TopProduct(product_id=pid, name=name, units_sold=int(units), revenue=money(revenue))
        for pid, name, units, revenue in top_rows
    ]

    category_rows = db.execute(
        select(Category.name, func.sum(OrderItem.subtotal))
        .select_from(OrderItem)
        .join(Order, Order.id == OrderItem.order_id)
        .join(Product, Product.id == OrderItem.product_id_snapshot)
        .join(Category, Category.id == Product.category_id)
        .where(_not_cancelled())
        .group_by(Category.name)
        .order_by(func.sum(OrderItem.subtotal).desc())
    ).all()
    sales_by_category = [CategorySales(category=n, revenue=money(r)) for n, r in category_rows]

    recent = db.execute(
        select(Order, User.full_name).join(User).order_by(Order.created_at.desc()).limit(6)
    ).all()
    item_counts = _item_counts(db, [o.id for o, _ in recent])
    recent_orders = []
    for order, customer_name in recent:
        recent_orders.append(
            RecentOrder(
                **_summary_fields(order),
                item_count=item_counts.get(order.id, 0),
                customer_name=customer_name,
            )
        )

    return DashboardStats(
        total_sales=money(total_sales),
        total_orders=total_orders,
        total_customers=total_customers or 0,
        active_products=active_products or 0,
        pending_orders=pending_orders or 0,
        low_stock_variants=low_stock or 0,
        average_order_value=money(Decimal(total_sales) / valid_orders)
        if valid_orders
        else money(0),
        sales_last_30_days=sales_30,
        orders_by_status=by_status,
        top_products=top_products,
        sales_by_category=sales_by_category,
        recent_orders=recent_orders,
    )


# ------------------------------------------------------------------------------ orders


def list_orders(
    db: Session, status: OrderStatus | None, q: str | None, page: int, page_size: int
) -> tuple[list[AdminOrderSummary], int]:
    stmt = select(Order, User).join(User)
    if status:
        stmt = stmt.where(Order.order_status == status)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Order.order_number.ilike(pattern),
                Order.shipping_full_name.ilike(pattern),
                Order.shipping_phone.ilike(pattern),
                User.email.ilike(pattern),
            )
        )
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(
        stmt.order_by(Order.created_at.desc()).limit(page_size).offset((page - 1) * page_size)
    ).all()
    counts = _item_counts(db, [o.id for o, _ in rows])
    items = []
    for order, user in rows:
        items.append(
            AdminOrderSummary(
                **_summary_fields(order),
                shipping_city=order.shipping_city,
                item_count=counts.get(order.id, 0),
                customer_name=user.full_name,
                customer_email=user.email,
            )
        )
    return items, total


# --------------------------------------------------------------------------- customers


def list_customers(
    db: Session, q: str | None, page: int, page_size: int
) -> tuple[list[CustomerOut], int]:
    order_stats = (
        select(
            Order.user_id,
            func.count(Order.id).label("order_count"),
            func.coalesce(func.sum(Order.total_amount), 0).label("total_spent"),
        )
        .where(_not_cancelled())
        .group_by(Order.user_id)
        .subquery()
    )
    stmt = (
        select(User, order_stats.c.order_count, order_stats.c.total_spent)
        .outerjoin(order_stats, order_stats.c.user_id == User.id)
        .where(User.role == UserRole.CUSTOMER)
    )
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(User.full_name.ilike(pattern), User.email.ilike(pattern), User.phone.ilike(pattern))
        )
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(
        stmt.order_by(User.created_at.desc()).limit(page_size).offset((page - 1) * page_size)
    ).all()
    result = []
    for user, order_count, spent in rows:
        out = CustomerOut.model_validate(user)
        out.order_count = order_count or 0
        out.total_spent = money(spent or 0)
        result.append(out)
    return result, total


def set_customer_active(db: Session, customer_id: int, is_active: bool) -> CustomerOut:
    user = db.get(User, customer_id)
    if user is None or user.role != UserRole.CUSTOMER:
        raise NotFoundError("Customer not found")
    user.is_active = is_active
    db.commit()
    return CustomerOut.model_validate(user)


# --------------------------------------------------------------------------- inventory


def list_inventory(
    db: Session, q: str | None, low_stock_only: bool, page: int, page_size: int
) -> tuple[list[InventoryRow], int]:
    stmt = select(ProductVariant, Product).join(Product)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(or_(Product.name.ilike(pattern), ProductVariant.sku.ilike(pattern)))
    if low_stock_only:
        stmt = stmt.where(
            ProductVariant.stock_quantity <= LOW_STOCK_THRESHOLD,
            ProductVariant.is_active.is_(True),
        )
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.execute(
        stmt.order_by(
            ProductVariant.stock_quantity.asc(), Product.name, ProductVariant.weight_grams
        )
        .limit(page_size)
        .offset((page - 1) * page_size)
    ).all()
    return [
        InventoryRow(
            variant_id=v.id,
            product_id=p.id,
            product_name=p.name,
            product_is_active=p.is_active,
            image_url=p.image_url,
            weight_label=v.weight_label,
            sku=v.sku,
            price=v.price,
            stock_quantity=v.stock_quantity,
            is_active=v.is_active,
        )
        for v, p in rows
    ], total


def adjust_stock(db: Session, variant_id: int, data: StockAdjustIn, admin: User) -> InventoryRow:
    variant = db.scalar(
        select(ProductVariant).where(ProductVariant.id == variant_id).with_for_update()
    )
    if variant is None:
        raise NotFoundError("Variant not found")
    new_stock = variant.stock_quantity + data.quantity_change
    if new_stock < 0:
        raise AppError(f"Stock cannot go below zero (currently {variant.stock_quantity})")
    variant.stock_quantity = new_stock
    db.add(
        InventoryMovement(
            product_variant_id=variant.id,
            quantity_change=data.quantity_change,
            stock_after=new_stock,
            reason=data.reason,
            created_by_id=admin.id,
            note=data.note,
        )
    )
    db.commit()
    product = variant.product
    return InventoryRow(
        variant_id=variant.id,
        product_id=product.id,
        product_name=product.name,
        product_is_active=product.is_active,
        image_url=product.image_url,
        weight_label=variant.weight_label,
        sku=variant.sku,
        price=variant.price,
        stock_quantity=variant.stock_quantity,
        is_active=variant.is_active,
    )


def list_movements(db: Session, variant_id: int, limit: int = 50) -> list[InventoryMovement]:
    return list(
        db.scalars(
            select(InventoryMovement)
            .where(InventoryMovement.product_variant_id == variant_id)
            .order_by(InventoryMovement.created_at.desc(), InventoryMovement.id.desc())
            .limit(limit)
        ).all()
    )
