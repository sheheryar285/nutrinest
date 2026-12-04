from decimal import Decimal

from pydantic import BaseModel, Field


class CartItemAdd(BaseModel):
    variant_id: int
    quantity: int = Field(1, ge=1, le=100)


class CartItemUpdate(BaseModel):
    quantity: int | None = Field(None, ge=1, le=100)
    # Switch this line to another package size of the same product.
    variant_id: int | None = None


class CartMergeIn(BaseModel):
    """Items from the browser's guest cart, merged into the account cart on login."""

    items: list[CartItemAdd] = Field(default_factory=list, max_length=50)


class CartLineOut(BaseModel):
    id: int | None  # cart_items.id for saved carts; None for guest previews
    variant_id: int
    product_id: int
    product_name: str
    product_slug: str
    image_url: str | None
    weight_label: str
    unit_price: Decimal
    compare_at_price: Decimal | None
    quantity: int
    line_total: Decimal
    stock_quantity: int
    available_variants: list["VariantChoice"]
    # Set when the line cannot be ordered as-is (out of stock, discontinued...)
    issue: str | None = None


class VariantChoice(BaseModel):
    id: int
    weight_label: str
    price: Decimal
    stock_quantity: int


class CartOut(BaseModel):
    items: list[CartLineOut]
    item_count: int
    subtotal: Decimal
    shipping_fee: Decimal
    total: Decimal
    free_shipping_threshold: Decimal
    amount_to_free_shipping: Decimal
    has_issues: bool


CartLineOut.model_rebuild()
