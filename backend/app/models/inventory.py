from __future__ import annotations

from sqlalchemy import CheckConstraint, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin
from app.models.catalog import ProductVariant
from app.models.enums import InventoryReason, str_enum


class InventoryMovement(TimestampMixin, Base):
    """An append-only ledger of every stock change.

    `product_variants.stock_quantity` is the current balance; this table explains
    *why* it is what it is (like a bank statement explains your balance).
    """

    __tablename__ = "inventory_movements"
    __table_args__ = (CheckConstraint("quantity_change <> 0", name="change_non_zero"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    product_variant_id: Mapped[int] = mapped_column(
        ForeignKey("product_variants.id", ondelete="CASCADE"), index=True
    )
    quantity_change: Mapped[int] = mapped_column(Integer)  # negative = stock out
    stock_after: Mapped[int] = mapped_column(Integer)
    reason: Mapped[InventoryReason] = mapped_column(str_enum(InventoryReason, "inventory_reason"))
    order_id: Mapped[int | None] = mapped_column(ForeignKey("orders.id", ondelete="SET NULL"))
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    note: Mapped[str | None] = mapped_column(String(255))

    variant: Mapped[ProductVariant] = relationship()
