"""Catalog: categories → products → variants (package sizes) and images.

A *product* is what the customer thinks of ("Mamra Almonds"). A *variant* is
what is actually sold and stocked ("Mamra Almonds, 500g, Rs 4,700"). Price and
stock live on the variant, because each package size has its own.
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin

# NUMERIC(10, 2): exact decimal arithmetic, up to 99,999,999.99. Never use FLOAT for money:
# 0.1 + 0.2 == 0.30000000000000004 in floating point.
Money = Numeric(10, 2)


class Category(TimestampMixin, Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True)
    local_name: Mapped[str | None] = mapped_column(String(80))  # e.g. "Badam"
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    description: Mapped[str | None] = mapped_column(Text)
    image_url: Mapped[str | None] = mapped_column(String(500))
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    products: Mapped[list[Product]] = relationship(back_populates="category")


class Product(TimestampMixin, Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    # RESTRICT: a category that still has products cannot be deleted by accident.
    category_id: Mapped[int] = mapped_column(
        ForeignKey("categories.id", ondelete="RESTRICT"), index=True
    )
    name: Mapped[str] = mapped_column(String(150))
    slug: Mapped[str] = mapped_column(String(170), unique=True, index=True)
    short_description: Mapped[str | None] = mapped_column(String(300))
    description: Mapped[str | None] = mapped_column(Text)
    image_url: Mapped[str | None] = mapped_column(String(500))
    origin: Mapped[str | None] = mapped_column(String(120))
    ingredients: Mapped[str | None] = mapped_column(String(300))
    shelf_life: Mapped[str | None] = mapped_column(String(80))
    storage: Mapped[str | None] = mapped_column(String(300))
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    is_bestseller: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    # Deactivating hides a product from the shop but keeps it for order history.
    is_active: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default="true", index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    category: Mapped[Category] = relationship(back_populates="products")
    variants: Mapped[list[ProductVariant]] = relationship(
        back_populates="product",
        cascade="all, delete-orphan",
        order_by="ProductVariant.weight_grams",
    )
    images: Mapped[list[ProductImage]] = relationship(
        back_populates="product",
        cascade="all, delete-orphan",
        order_by="ProductImage.sort_order",
    )


class ProductImage(Base):
    __tablename__ = "product_images"

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"), index=True
    )
    url: Mapped[str] = mapped_column(String(500))
    alt_text: Mapped[str | None] = mapped_column(String(200))
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    product: Mapped[Product] = relationship(back_populates="images")


class ProductVariant(TimestampMixin, Base):
    __tablename__ = "product_variants"
    __table_args__ = (
        # Business rules enforced by the database itself, not only by Python code.
        CheckConstraint("price > 0", name="price_positive"),
        CheckConstraint(
            "compare_at_price IS NULL OR compare_at_price > price", name="compare_at_gt_price"
        ),
        CheckConstraint("stock_quantity >= 0", name="stock_non_negative"),
        CheckConstraint("weight_grams > 0", name="weight_positive"),
        UniqueConstraint("product_id", "weight_grams", name="uq_variant_product_weight"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"), index=True
    )
    weight_grams: Mapped[int] = mapped_column(Integer)
    weight_label: Mapped[str] = mapped_column(String(20))  # "250g", "1kg"
    price: Mapped[Decimal] = mapped_column(Money)
    # Optional "was" price, shown struck-through when a variant is on offer.
    compare_at_price: Mapped[Decimal | None] = mapped_column(Money)
    stock_quantity: Mapped[int] = mapped_column(Integer, default=0)
    sku: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")

    product: Mapped[Product] = relationship(back_populates="variants")
