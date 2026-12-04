from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.api.deps import AdminUser, CurrentUser, DbSession, OptionalUser
from app.core.errors import ConflictError, NotFoundError
from app.models import Order, OrderItem, OrderStatus, Product, Review, UserRole
from app.schemas.catalog import (
    ProductDetail,
    ProductIn,
    ProductSummary,
    ReviewHighlight,
    ReviewIn,
    ReviewOut,
)
from app.schemas.common import Page
from app.services import catalog_service
from app.services.catalog_service import ProductFilters, SortOption
from app.services.utils import page_count

router = APIRouter(tags=["Products"])


@router.get("/products", response_model=Page[ProductSummary])
def list_products(
    db: DbSession,
    user: OptionalUser,
    q: Annotated[str | None, Query(max_length=100, description="Search text")] = None,
    category: Annotated[str | None, Query(description="Category slug")] = None,
    min_price: Annotated[Decimal | None, Query(ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(ge=0)] = None,
    featured: bool | None = None,
    bestseller: bool | None = None,
    on_sale: bool | None = None,
    in_stock: bool | None = None,
    sort: SortOption = "featured",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=48)] = 12,
    include_inactive: bool = False,
) -> Page[ProductSummary]:
    filters = ProductFilters(
        q=q,
        category=category,
        min_price=min_price,
        max_price=max_price,
        featured=featured,
        bestseller=bestseller,
        on_sale=on_sale,
        in_stock=in_stock,
        sort=sort,
        # Only admins may see deactivated products.
        include_inactive=include_inactive and user is not None and user.role == UserRole.ADMIN,
    )
    items, total = catalog_service.list_products(db, filters, page, page_size)
    return Page(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=page_count(total, page_size),
    )


@router.get("/products/{id_or_slug}", response_model=ProductDetail)
def get_product(id_or_slug: str, db: DbSession, user: OptionalUser) -> ProductDetail:
    is_admin = user is not None and user.role == UserRole.ADMIN
    return catalog_service.get_product_detail(db, id_or_slug, include_inactive=is_admin)


@router.get("/products/{product_id}/related", response_model=list[ProductSummary])
def related(product_id: int, db: DbSession) -> list[ProductSummary]:
    return catalog_service.related_products(db, product_id)


@router.post("/products", response_model=ProductDetail, status_code=status.HTTP_201_CREATED)
def create_product(data: ProductIn, db: DbSession, admin: AdminUser) -> ProductDetail:
    return catalog_service.save_product(db, data, admin)


@router.put("/products/{product_id}", response_model=ProductDetail)
def update_product(
    product_id: int, data: ProductIn, db: DbSession, admin: AdminUser
) -> ProductDetail:
    product = db.get(Product, product_id)
    if product is None:
        raise NotFoundError("Product not found")
    return catalog_service.save_product(db, data, admin, product)


@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: DbSession, _: AdminUser) -> None:
    """Soft delete: the product is deactivated (hidden from the shop) but kept for
    order history and reporting. It can be re-activated from the admin panel."""
    catalog_service.deactivate_product(db, product_id)


# ------------------------------------------------------------------------- reviews


@router.get("/products/{product_id}/reviews", response_model=list[ReviewOut])
def list_reviews(product_id: int, db: DbSession) -> list[Review]:
    return list(
        db.scalars(
            select(Review)
            .where(Review.product_id == product_id)
            .order_by(Review.created_at.desc())
            .limit(50)
        ).all()
    )


@router.post(
    "/products/{product_id}/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED
)
def add_review(product_id: int, data: ReviewIn, db: DbSession, user: CurrentUser) -> Review:
    product = db.get(Product, product_id)
    if product is None or not product.is_active:
        raise NotFoundError("Product not found")
    delivered = db.scalar(
        select(OrderItem.id)
        .join(Order)
        .where(
            Order.user_id == user.id,
            Order.order_status == OrderStatus.DELIVERED,
            OrderItem.product_id_snapshot == product_id,
        )
        .limit(1)
    )
    review = Review(
        product_id=product_id,
        user_id=user.id,
        author_name=user.full_name,
        rating=data.rating,
        title=(data.title or "").strip() or None,
        body=data.body,
        is_verified_purchase=delivered is not None,
    )
    db.add(review)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("You have already reviewed this product") from exc
    return review


@router.get("/reviews/highlights", response_model=list[ReviewHighlight])
def review_highlights(db: DbSession, limit: Annotated[int, Query(ge=1, le=12)] = 6):
    """Top-rated reviews with written text, used for homepage testimonials."""
    rows = db.execute(
        select(Review, Product.name, Product.slug)
        .join(Product)
        .where(Review.rating >= 4, Product.is_active.is_(True))
        .order_by(Review.rating.desc(), Review.created_at.desc())
        .limit(limit)
    ).all()
    return [
        ReviewHighlight(
            **ReviewOut.model_validate(review).model_dump(), product_name=name, product_slug=slug
        )
        for review, name, slug in rows
    ]
