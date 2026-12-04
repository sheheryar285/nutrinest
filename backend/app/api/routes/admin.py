"""Admin-only endpoints. The router-level dependency rejects non-admins with 403
for every route below, so no endpoint can forget the check."""

import uuid
from io import BytesIO
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.api.deps import AdminUser, DbSession, require_admin
from app.core.config import settings
from app.core.errors import AppError, ConflictError, NotFoundError
from app.models import Coupon, NewsletterSubscriber, OrderStatus
from app.schemas.admin import (
    AdminOrderSummary,
    CouponIn,
    CouponOut,
    CustomerOut,
    CustomerUpdate,
    DashboardStats,
    InventoryMovementOut,
    InventoryRow,
    StockAdjustIn,
    SubscriberOut,
    UploadOut,
)
from app.schemas.catalog import ProductSummary
from app.schemas.common import Page
from app.services import admin_service, catalog_service
from app.services.catalog_service import ProductFilters
from app.services.utils import page_count

router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(require_admin)])

PageNo = Annotated[int, Query(ge=1)]
PageSize = Annotated[int, Query(ge=1, le=100)]


def _page(items, total, page, page_size):
    return Page(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=page_count(total, page_size),
    )


@router.get("/stats", response_model=DashboardStats)
def stats(db: DbSession) -> DashboardStats:
    return admin_service.dashboard_stats(db)


@router.get("/products", response_model=Page[ProductSummary])
def admin_products(
    db: DbSession,
    q: str | None = None,
    category: str | None = None,
    page: PageNo = 1,
    page_size: PageSize = 20,
):
    filters = ProductFilters(q=q, category=category, sort="newest", include_inactive=True)
    items, total = catalog_service.list_products(db, filters, page, page_size)
    for item in items:  # admins also see deactivated sizes
        item.variants = catalog_service.get_product_detail(
            db, str(item.id), include_inactive=True
        ).variants
    return _page(items, total, page, page_size)


@router.get("/orders", response_model=Page[AdminOrderSummary])
def admin_orders(
    db: DbSession,
    status_filter: Annotated[OrderStatus | None, Query(alias="status")] = None,
    q: str | None = None,
    page: PageNo = 1,
    page_size: PageSize = 20,
):
    items, total = admin_service.list_orders(db, status_filter, q, page, page_size)
    return _page(items, total, page, page_size)


@router.get("/customers", response_model=Page[CustomerOut])
def customers(db: DbSession, q: str | None = None, page: PageNo = 1, page_size: PageSize = 20):
    items, total = admin_service.list_customers(db, q, page, page_size)
    return _page(items, total, page, page_size)


@router.patch("/customers/{customer_id}", response_model=CustomerOut)
def update_customer(customer_id: int, data: CustomerUpdate, db: DbSession) -> CustomerOut:
    return admin_service.set_customer_active(db, customer_id, data.is_active)


@router.get("/inventory", response_model=Page[InventoryRow])
def inventory(
    db: DbSession,
    q: str | None = None,
    low_stock: bool = False,
    page: PageNo = 1,
    page_size: PageSize = 25,
):
    items, total = admin_service.list_inventory(db, q, low_stock, page, page_size)
    return _page(items, total, page, page_size)


@router.post("/inventory/{variant_id}/adjust", response_model=InventoryRow)
def adjust_stock(
    variant_id: int, data: StockAdjustIn, db: DbSession, admin: AdminUser
) -> InventoryRow:
    return admin_service.adjust_stock(db, variant_id, data, admin)


@router.get("/inventory/{variant_id}/movements", response_model=list[InventoryMovementOut])
def movements(variant_id: int, db: DbSession):
    return admin_service.list_movements(db, variant_id)


# ------------------------------------------------------------------------- coupons


@router.get("/coupons", response_model=list[CouponOut])
def list_coupons(db: DbSession):
    return db.scalars(select(Coupon).order_by(Coupon.created_at.desc())).all()


def _apply_coupon(coupon: Coupon, data: CouponIn) -> None:
    for key, value in data.model_dump().items():
        setattr(coupon, key, value)
    coupon.code = data.code.upper()


@router.post("/coupons", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def create_coupon(data: CouponIn, db: DbSession):
    coupon = Coupon()
    _apply_coupon(coupon, data)
    db.add(coupon)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("A coupon with this code already exists") from exc
    return coupon


@router.put("/coupons/{coupon_id}", response_model=CouponOut)
def update_coupon(coupon_id: int, data: CouponIn, db: DbSession):
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise NotFoundError("Coupon not found")
    _apply_coupon(coupon, data)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("A coupon with this code already exists") from exc
    return coupon


@router.delete("/coupons/{coupon_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_coupon(coupon_id: int, db: DbSession) -> None:
    coupon = db.get(Coupon, coupon_id)
    if coupon is None:
        raise NotFoundError("Coupon not found")
    db.delete(coupon)  # orders keep coupon_code; their coupon_id becomes NULL
    db.commit()


@router.get("/newsletter", response_model=list[SubscriberOut])
def subscribers(db: DbSession):
    return db.scalars(
        select(NewsletterSubscriber).order_by(NewsletterSubscriber.created_at.desc())
    ).all()


# ------------------------------------------------------------------------- uploads

ALLOWED_FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}


@router.post("/uploads", response_model=UploadOut, status_code=status.HTTP_201_CREATED)
async def upload_image(file: Annotated[UploadFile, File()]) -> UploadOut:
    """Upload a product image. The file is verified by actually decoding it with Pillow
    (not by trusting its name or Content-Type), and saved under a random name."""
    data = await file.read(settings.max_upload_bytes + 1)
    if len(data) > settings.max_upload_bytes:
        raise AppError("Image is too large (maximum 5 MB)", status_code=413)
    try:
        with Image.open(BytesIO(data)) as image:
            image.verify()
            image_format = image.format
    except (UnidentifiedImageError, OSError) as exc:
        raise AppError("The file is not a valid image") from exc
    if image_format not in ALLOWED_FORMATS:
        raise AppError("Only JPEG, PNG and WebP images are allowed")

    upload_dir = Path(settings.media_dir) / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid.uuid4().hex}.{ALLOWED_FORMATS[image_format]}"
    (upload_dir / filename).write_bytes(data)
    return UploadOut(url=f"/media/uploads/{filename}")
