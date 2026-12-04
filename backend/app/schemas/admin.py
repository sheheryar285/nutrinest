from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field, model_validator

from app.models.enums import DiscountType, InventoryReason, OrderStatus
from app.schemas.common import ORMModel
from app.schemas.order import OrderSummary


class DailySales(BaseModel):
    day: date
    revenue: Decimal
    orders: int


class StatusCount(BaseModel):
    status: OrderStatus
    count: int


class TopProduct(BaseModel):
    product_id: int | None
    name: str
    units_sold: int
    revenue: Decimal


class CategorySales(BaseModel):
    category: str
    revenue: Decimal


class RecentOrder(OrderSummary):
    customer_name: str


class DashboardStats(BaseModel):
    total_sales: Decimal  # revenue from all non-cancelled orders
    total_orders: int
    total_customers: int
    active_products: int
    pending_orders: int
    low_stock_variants: int
    average_order_value: Decimal
    sales_last_30_days: list[DailySales]
    orders_by_status: list[StatusCount]
    top_products: list[TopProduct]
    sales_by_category: list[CategorySales]
    recent_orders: list[RecentOrder]


class CustomerOut(ORMModel):
    id: int
    full_name: str
    email: str
    phone: str | None
    is_active: bool
    created_at: datetime
    order_count: int = 0
    total_spent: Decimal = Decimal("0")


class CustomerUpdate(BaseModel):
    is_active: bool


class AdminOrderSummary(OrderSummary):
    customer_name: str
    customer_email: str
    shipping_city: str


class InventoryRow(BaseModel):
    variant_id: int
    product_id: int
    product_name: str
    product_is_active: bool
    image_url: str | None
    weight_label: str
    sku: str
    price: Decimal
    stock_quantity: int
    is_active: bool


class StockAdjustIn(BaseModel):
    quantity_change: int = Field(ge=-100_000, le=100_000)
    reason: InventoryReason = InventoryReason.RESTOCK
    note: str | None = Field(None, max_length=255)

    @model_validator(mode="after")
    def validate_change(self) -> "StockAdjustIn":
        if self.quantity_change == 0:
            raise ValueError("quantity_change cannot be zero")
        if self.reason not in (InventoryReason.RESTOCK, InventoryReason.ADJUSTMENT):
            raise ValueError("Manual changes must use reason 'restock' or 'adjustment'")
        if self.reason == InventoryReason.RESTOCK and self.quantity_change < 0:
            raise ValueError("A restock must add stock; use 'adjustment' to remove stock")
        return self


class InventoryMovementOut(ORMModel):
    id: int
    product_variant_id: int
    quantity_change: int
    stock_after: int
    reason: InventoryReason
    order_id: int | None
    note: str | None
    created_at: datetime


class CouponIn(BaseModel):
    code: str = Field(pattern=r"^[A-Za-z0-9_-]{3,40}$")
    description: str | None = Field(None, max_length=200)
    discount_type: DiscountType
    value: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    min_order_amount: Decimal = Field(Decimal("0"), ge=0, max_digits=10, decimal_places=2)
    max_discount_amount: Decimal | None = Field(None, gt=0, max_digits=10, decimal_places=2)
    usage_limit: int | None = Field(None, ge=1)
    expires_at: datetime | None = None
    is_active: bool = True

    @model_validator(mode="after")
    def percent_range(self) -> "CouponIn":
        if self.discount_type == DiscountType.PERCENT and self.value > 100:
            raise ValueError("A percentage discount cannot exceed 100")
        return self


class CouponOut(ORMModel):
    id: int
    code: str
    description: str | None
    discount_type: DiscountType
    value: Decimal
    min_order_amount: Decimal
    max_discount_amount: Decimal | None
    usage_limit: int | None
    times_used: int
    expires_at: datetime | None
    is_active: bool
    created_at: datetime


class NewsletterIn(BaseModel):
    email: EmailStr


class SubscriberOut(ORMModel):
    id: int
    email: str
    is_active: bool
    created_at: datetime


class UploadOut(BaseModel):
    url: str
