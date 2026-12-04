from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.common import NonBlankStr, ORMModel

# Money in requests: positive, at most 2 decimal places, below 100 million.
PriceIn = Annotated[Decimal, Field(gt=0, max_digits=10, decimal_places=2)]
SlugStr = Annotated[str, Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=170)]


# ---------- Categories ----------


class CategoryOut(ORMModel):
    id: int
    name: str
    local_name: str | None
    slug: str
    description: str | None
    image_url: str | None
    sort_order: int
    product_count: int = 0


class CategoryIn(BaseModel):
    name: NonBlankStr = Field(max_length=80)
    local_name: str | None = Field(None, max_length=80)
    slug: SlugStr | None = None  # generated from the name when omitted
    description: str | None = Field(None, max_length=2000)
    image_url: str | None = Field(None, max_length=500)
    sort_order: int = 0


class CategoryRef(ORMModel):
    id: int
    name: str
    slug: str


# ---------- Variants & images ----------


class VariantOut(ORMModel):
    id: int
    weight_grams: int
    weight_label: str
    price: Decimal
    compare_at_price: Decimal | None
    stock_quantity: int
    sku: str
    is_active: bool


class VariantIn(BaseModel):
    id: int | None = None  # present when updating an existing variant
    weight_grams: int = Field(gt=0, le=100_000)
    weight_label: NonBlankStr | None = Field(None, max_length=20)
    price: PriceIn
    compare_at_price: PriceIn | None = None
    stock_quantity: int = Field(0, ge=0, le=1_000_000)
    sku: NonBlankStr | None = Field(None, max_length=40)
    is_active: bool = True

    @model_validator(mode="after")
    def compare_at_above_price(self) -> "VariantIn":
        if self.compare_at_price is not None and self.compare_at_price <= self.price:
            raise ValueError("compare_at_price must be greater than price")
        return self


class ProductImageOut(ORMModel):
    id: int
    url: str
    alt_text: str | None
    sort_order: int


# ---------- Products ----------


class ProductSummary(ORMModel):
    id: int
    name: str
    slug: str
    short_description: str | None
    image_url: str | None
    category: CategoryRef
    is_featured: bool
    is_bestseller: bool
    is_active: bool
    variants: list[VariantOut]
    rating_average: float | None = None
    rating_count: int = 0


class ProductDetail(ProductSummary):
    description: str | None
    origin: str | None
    ingredients: str | None
    shelf_life: str | None
    storage: str | None
    images: list[ProductImageOut]
    created_at: datetime


class ProductIn(BaseModel):
    category_id: int
    name: NonBlankStr = Field(max_length=150)
    slug: SlugStr | None = None
    short_description: str | None = Field(None, max_length=300)
    description: str | None = Field(None, max_length=5000)
    image_url: str | None = Field(None, max_length=500)
    gallery: list[Annotated[str, Field(max_length=500)]] = Field(default_factory=list, max_length=8)
    origin: str | None = Field(None, max_length=120)
    ingredients: str | None = Field(None, max_length=300)
    shelf_life: str | None = Field(None, max_length=80)
    storage: str | None = Field(None, max_length=300)
    is_featured: bool = False
    is_bestseller: bool = False
    is_active: bool = True
    variants: list[VariantIn] = Field(min_length=1, max_length=10)

    @field_validator("variants")
    @classmethod
    def unique_weights(cls, variants: list[VariantIn]) -> list[VariantIn]:
        weights = [v.weight_grams for v in variants]
        if len(weights) != len(set(weights)):
            raise ValueError("Each package size may appear only once")
        return variants


# ---------- Reviews ----------


class ReviewOut(ORMModel):
    id: int
    product_id: int
    author_name: str
    city: str | None
    rating: int
    title: str | None
    body: str
    is_verified_purchase: bool
    is_sample: bool
    created_at: datetime


class ReviewHighlight(ReviewOut):
    product_name: str
    product_slug: str


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    title: str | None = Field(None, max_length=120)
    body: NonBlankStr = Field(max_length=2000)
