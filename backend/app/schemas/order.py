from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, EmailStr, Field

from app.models.enums import OrderStatus, PaymentMethod, PaymentStatus
from app.schemas.common import NonBlankStr, ORMModel, PhonePK, PostalCode


class ShippingDetails(BaseModel):
    full_name: NonBlankStr = Field(max_length=120)
    phone: PhonePK
    email: EmailStr
    address: NonBlankStr = Field(min_length=10, max_length=500)
    city: NonBlankStr = Field(max_length=80)
    postal_code: PostalCode = None


class OrderCreate(BaseModel):
    """What the browser sends at checkout.

    Notice what is *missing*: there are no items, prices or totals here. The
    server builds the order from the customer's saved cart and the current
    database prices, so a tampered request cannot change what anything costs.
    """

    shipping: ShippingDetails
    payment_method: PaymentMethod = PaymentMethod.COD
    coupon_code: str | None = Field(None, max_length=40)
    notes: str | None = Field(None, max_length=1000)
    save_address: bool = False


class OrderItemOut(ORMModel):
    id: int
    product_variant_id: int | None
    product_id_snapshot: int | None
    product_name_snapshot: str
    product_slug_snapshot: str | None
    image_url_snapshot: str | None
    weight_snapshot: str
    sku_snapshot: str | None
    unit_price: Decimal
    quantity: int
    subtotal: Decimal


class OrderSummary(ORMModel):
    id: int
    order_number: str
    order_status: OrderStatus
    payment_method: PaymentMethod
    payment_status: PaymentStatus
    total_amount: Decimal
    item_count: int = 0
    created_at: datetime


class OrderOut(ORMModel):
    id: int
    order_number: str
    subtotal: Decimal
    shipping_fee: Decimal
    discount_amount: Decimal
    total_amount: Decimal
    coupon_code: str | None
    payment_method: PaymentMethod
    payment_status: PaymentStatus
    order_status: OrderStatus
    shipping_full_name: str
    shipping_phone: str
    shipping_email: str
    shipping_address: str
    shipping_city: str
    shipping_postal_code: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    items: list[OrderItemOut]
    allowed_next_statuses: list[OrderStatus] = []
    can_cancel: bool = False


class OrderStatusUpdate(BaseModel):
    status: OrderStatus


class CouponCheckIn(BaseModel):
    code: str = Field(min_length=1, max_length=40)


class CouponCheckOut(BaseModel):
    code: str
    description: str | None
    discount_amount: Decimal
    subtotal: Decimal
    shipping_fee: Decimal
    total: Decimal


class PaymentOptionOut(BaseModel):
    method: PaymentMethod
    label: str
    description: str
    available: bool
