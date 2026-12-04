"""Catalog queries and product management."""

from dataclasses import dataclass
from decimal import Decimal
from typing import Literal

from sqlalchemy import Select, and_, case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import ConflictError, NotFoundError
from app.models import (
    Category,
    InventoryMovement,
    InventoryReason,
    Order,
    OrderItem,
    OrderStatus,
    Product,
    ProductImage,
    ProductVariant,
    Review,
    User,
)
from app.schemas.catalog import (
    CategoryIn,
    CategoryOut,
    ProductDetail,
    ProductIn,
    ProductSummary,
)
from app.services.utils import slugify, weight_label

SortOption = Literal["featured", "newest", "price_asc", "price_desc", "name", "popular", "rating"]


@dataclass
class ProductFilters:
    q: str | None = None
    category: str | None = None  # category slug
    min_price: Decimal | None = None
    max_price: Decimal | None = None
    featured: bool | None = None
    bestseller: bool | None = None
    on_sale: bool | None = None
    in_stock: bool | None = None
    sort: SortOption = "featured"
    include_inactive: bool = False


# --------------------------------------------------------------------------------------
# Aggregate subqueries. Each is a small "virtual table" joined to products, so one SQL
# query can filter and sort by computed values such as the lowest price or the rating.
# --------------------------------------------------------------------------------------


def _variant_stats():
    return (
        select(
            ProductVariant.product_id.label("product_id"),
            func.min(ProductVariant.price).label("min_price"),
            func.sum(ProductVariant.stock_quantity).label("total_stock"),
            func.bool_or(ProductVariant.compare_at_price.is_not(None)).label("on_sale"),
        )
        .where(ProductVariant.is_active.is_(True))
        .group_by(ProductVariant.product_id)
        .subquery("variant_stats")
    )


def _rating_stats():
    return (
        select(
            Review.product_id.label("product_id"),
            func.avg(Review.rating).label("rating_average"),
            func.count(Review.id).label("rating_count"),
        )
        .group_by(Review.product_id)
        .subquery("rating_stats")
    )


def _sales_stats():
    return (
        select(
            OrderItem.product_id_snapshot.label("product_id"),
            func.sum(OrderItem.quantity).label("units_sold"),
        )
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.order_status != OrderStatus.CANCELLED)
        .group_by(OrderItem.product_id_snapshot)
        .subquery("sales_stats")
    )


def _apply_sort(stmt: Select, sort: SortOption, vs, rs, ss) -> Select:
    rating = func.coalesce(rs.c.rating_average, 0)
    match sort:
        case "newest":
            return stmt.order_by(Product.created_at.desc(), Product.id.desc())
        case "price_asc":
            return stmt.order_by(vs.c.min_price.asc().nulls_last(), Product.id)
        case "price_desc":
            return stmt.order_by(vs.c.min_price.desc().nulls_last(), Product.id)
        case "name":
            return stmt.order_by(Product.name.asc())
        case "rating":
            return stmt.order_by(rating.desc(), func.coalesce(rs.c.rating_count, 0).desc())
        case "popular":
            return stmt.order_by(
                func.coalesce(ss.c.units_sold, 0).desc(),
                Product.is_bestseller.desc(),
                rating.desc(),
                Product.id,
            )
        case _:  # "featured": curated items first, then best-sellers, then newest
            return stmt.order_by(
                Product.is_featured.desc(), Product.is_bestseller.desc(), Product.id
            )


def list_products(
    db: Session, filters: ProductFilters, page: int, page_size: int
) -> tuple[list[ProductSummary], int]:
    vs, rs, ss = _variant_stats(), _rating_stats(), _sales_stats()

    stmt = (
        select(Product, rs.c.rating_average, rs.c.rating_count)
        .join(Category, Category.id == Product.category_id)
        .outerjoin(vs, vs.c.product_id == Product.id)
        .outerjoin(rs, rs.c.product_id == Product.id)
        .outerjoin(ss, ss.c.product_id == Product.id)
    )

    conditions = []
    if not filters.include_inactive:
        conditions.append(Product.is_active.is_(True))
    if filters.q:
        # ILIKE = case-insensitive pattern match. SQLAlchemy sends the search text as a
        # bound parameter, never pasted into the SQL string, so it cannot inject SQL.
        pattern = f"%{filters.q.strip()}%"
        conditions.append(
            or_(
                Product.name.ilike(pattern),
                Product.short_description.ilike(pattern),
                Category.name.ilike(pattern),
                Category.local_name.ilike(pattern),
                Product.origin.ilike(pattern),
            )
        )
    if filters.category:
        conditions.append(Category.slug == filters.category)
    if filters.min_price is not None:
        conditions.append(vs.c.min_price >= filters.min_price)
    if filters.max_price is not None:
        conditions.append(vs.c.min_price <= filters.max_price)
    if filters.featured is not None:
        conditions.append(Product.is_featured.is_(filters.featured))
    if filters.bestseller is not None:
        conditions.append(Product.is_bestseller.is_(filters.bestseller))
    if filters.on_sale:
        conditions.append(vs.c.on_sale.is_(True))
    if filters.in_stock:
        conditions.append(vs.c.total_stock > 0)
    if conditions:
        stmt = stmt.where(and_(*conditions))

    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0

    stmt = _apply_sort(stmt, filters.sort, vs, rs, ss)
    stmt = stmt.options(selectinload(Product.variants), selectinload(Product.category))
    stmt = stmt.limit(page_size).offset((page - 1) * page_size)

    rows = db.execute(stmt).all()
    items = [_to_summary(product, avg, count) for product, avg, count in rows]
    return items, total


def _visible_variants(product: Product, include_inactive: bool) -> list[ProductVariant]:
    return [v for v in product.variants if include_inactive or v.is_active]


def _to_summary(
    product: Product, avg: Decimal | None, count: int | None, include_inactive: bool = False
) -> ProductSummary:
    summary = ProductSummary.model_validate(product)
    summary.variants = [v for v in summary.variants if include_inactive or v.is_active]
    summary.rating_average = round(float(avg), 1) if avg is not None else None
    summary.rating_count = count or 0
    return summary


def _rating_for(db: Session, product_id: int) -> tuple[Decimal | None, int]:
    row = db.execute(
        select(func.avg(Review.rating), func.count(Review.id)).where(
            Review.product_id == product_id
        )
    ).one()
    return row[0], row[1]


def _load_product(db: Session, *, product_id: int | None = None, slug: str | None = None):
    stmt = select(Product).options(
        selectinload(Product.variants),
        selectinload(Product.images),
        selectinload(Product.category),
    )
    stmt = stmt.where(Product.id == product_id) if product_id else stmt.where(Product.slug == slug)
    return db.scalars(stmt).first()


def get_product_detail(
    db: Session, id_or_slug: str, include_inactive: bool = False
) -> ProductDetail:
    product = (
        _load_product(db, product_id=int(id_or_slug))
        if id_or_slug.isdigit()
        else _load_product(db, slug=id_or_slug)
    )
    if product is None or (not product.is_active and not include_inactive):
        raise NotFoundError("Product not found")
    avg, count = _rating_for(db, product.id)
    detail = ProductDetail.model_validate(product)
    detail.variants = [v for v in detail.variants if include_inactive or v.is_active]
    detail.rating_average = round(float(avg), 1) if avg is not None else None
    detail.rating_count = count
    return detail


def related_products(db: Session, product_id: int, limit: int = 4) -> list[ProductSummary]:
    product = db.get(Product, product_id)
    if product is None:
        raise NotFoundError("Product not found")
    rs = _rating_stats()
    stmt = (
        select(Product, rs.c.rating_average, rs.c.rating_count)
        .outerjoin(rs, rs.c.product_id == Product.id)
        .where(Product.is_active.is_(True), Product.id != product_id)
        # Same category first, then best-sellers from other categories.
        .order_by(
            case((Product.category_id == product.category_id, 0), else_=1),
            Product.is_bestseller.desc(),
            Product.id,
        )
        .options(selectinload(Product.variants), selectinload(Product.category))
        .limit(limit)
    )
    return [_to_summary(p, a, c) for p, a, c in db.execute(stmt).all()]


# --------------------------------------------------------------------------------------
# Categories
# --------------------------------------------------------------------------------------


def list_categories(db: Session) -> list[CategoryOut]:
    count_sq = (
        select(Product.category_id, func.count(Product.id).label("n"))
        .where(Product.is_active.is_(True))
        .group_by(Product.category_id)
        .subquery()
    )
    rows = db.execute(
        select(Category, func.coalesce(count_sq.c.n, 0))
        .outerjoin(count_sq, count_sq.c.category_id == Category.id)
        .order_by(Category.sort_order, Category.name)
    ).all()
    result = []
    for category, n in rows:
        out = CategoryOut.model_validate(category)
        out.product_count = n
        result.append(out)
    return result


def _unique_slug(db: Session, model, base: str, exclude_id: int | None = None) -> str:
    slug, n = base, 2
    while True:
        stmt = select(model.id).where(model.slug == slug)
        if exclude_id:
            stmt = stmt.where(model.id != exclude_id)
        if db.scalar(stmt) is None:
            return slug
        slug, n = f"{base}-{n}", n + 1


def save_category(db: Session, data: CategoryIn, category: Category | None = None) -> Category:
    name_clash = db.scalar(
        select(Category.id).where(
            func.lower(Category.name) == data.name.lower(),
            Category.id != (category.id if category else -1),
        )
    )
    if name_clash:
        raise ConflictError("A category with this name already exists")
    if category is None:
        category = Category()
        db.add(category)
    slug_base = data.slug or slugify(data.name)
    if data.slug and db.scalar(
        select(Category.id).where(Category.slug == data.slug, Category.id != (category.id or -1))
    ):
        raise ConflictError("This slug is already used by another category")
    category.slug = _unique_slug(db, Category, slug_base, category.id)
    for field in ("name", "local_name", "description", "image_url", "sort_order"):
        setattr(category, field, getattr(data, field))
    db.commit()
    db.refresh(category)
    return category


def delete_category(db: Session, category_id: int) -> None:
    category = db.get(Category, category_id)
    if category is None:
        raise NotFoundError("Category not found")
    in_use = db.scalar(select(func.count(Product.id)).where(Product.category_id == category_id))
    if in_use:
        raise ConflictError(
            f"This category still contains {in_use} product(s). Move or delete them first."
        )
    db.delete(category)
    db.commit()


# --------------------------------------------------------------------------------------
# Product create / update (admin)
# --------------------------------------------------------------------------------------


def _record_movement(
    db: Session,
    variant: ProductVariant,
    change: int,
    reason: InventoryReason,
    user: User | None = None,
    note: str | None = None,
    order_id: int | None = None,
) -> None:
    db.add(
        InventoryMovement(
            variant=variant,
            quantity_change=change,
            stock_after=variant.stock_quantity,
            reason=reason,
            created_by_id=user.id if user else None,
            order_id=order_id,
            note=note,
        )
    )


def save_product(
    db: Session, data: ProductIn, admin: User, product: Product | None = None
) -> ProductDetail:
    if db.get(Category, data.category_id) is None:
        raise NotFoundError("Category not found")

    if data.slug and db.scalar(
        select(Product.id).where(
            Product.slug == data.slug, Product.id != (product.id if product else -1)
        )
    ):
        raise ConflictError("This slug is already used by another product")

    is_new = product is None
    if product is None:
        product = Product()
        db.add(product)

    product.slug = _unique_slug(
        db, Product, data.slug or slugify(data.name), None if is_new else product.id
    )
    for field in (
        "category_id",
        "name",
        "short_description",
        "description",
        "image_url",
        "origin",
        "ingredients",
        "shelf_life",
        "storage",
        "is_featured",
        "is_bestseller",
        "is_active",
    ):
        setattr(product, field, getattr(data, field))

    # Gallery images: replace the list.
    product.images.clear()
    for index, url in enumerate(data.gallery):
        product.images.append(ProductImage(url=url, alt_text=data.name, sort_order=index))

    existing = {v.id: v for v in product.variants}
    seen_ids: set[int] = set()
    db.flush()  # gives a new product its id, needed for SKUs

    by_weight = {v.weight_grams: v for v in product.variants}
    for v_in in data.variants:
        if v_in.id is None and v_in.weight_grams in by_weight:
            # Re-adding a size that exists (perhaps deactivated): reuse that row,
            # since (product_id, weight_grams) must stay unique.
            v_in = v_in.model_copy(update={"id": by_weight[v_in.weight_grams].id})
        label = v_in.weight_label or weight_label(v_in.weight_grams)
        sku = (v_in.sku or f"NN-{product.id}-{v_in.weight_grams}").upper()
        sku_clash = db.scalar(
            select(ProductVariant.id).where(
                ProductVariant.sku == sku, ProductVariant.id != (v_in.id or -1)
            )
        )
        if sku_clash:
            raise ConflictError(f"SKU {sku} is already in use")

        if v_in.id is not None:
            variant = existing.get(v_in.id)
            if variant is None:
                raise NotFoundError(f"Variant {v_in.id} does not belong to this product")
            seen_ids.add(variant.id)
            stock_change = v_in.stock_quantity - variant.stock_quantity
            variant.stock_quantity = v_in.stock_quantity
            if stock_change:
                _record_movement(
                    db,
                    variant,
                    stock_change,
                    InventoryReason.ADJUSTMENT,
                    admin,
                    "Edited in product form",
                )
        else:
            variant = ProductVariant(product=product, stock_quantity=v_in.stock_quantity)
            db.add(variant)
            if v_in.stock_quantity:
                _record_movement(db, variant, v_in.stock_quantity, InventoryReason.INITIAL, admin)
        variant.weight_grams = v_in.weight_grams
        variant.weight_label = label
        variant.price = v_in.price
        variant.compare_at_price = v_in.compare_at_price
        variant.sku = sku
        variant.is_active = v_in.is_active

    # Variants left out of the form are deactivated, not deleted, so past orders
    # and inventory history keep pointing at a real row.
    for variant_id, variant in existing.items():
        if variant_id not in seen_ids:
            variant.is_active = False

    db.commit()
    return get_product_detail(db, str(product.id), include_inactive=True)


def deactivate_product(db: Session, product_id: int) -> None:
    product = db.get(Product, product_id)
    if product is None:
        raise NotFoundError("Product not found")
    product.is_active = False
    db.commit()
