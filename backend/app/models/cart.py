from __future__ import annotations

from sqlalchemy import CheckConstraint, ForeignKey, Integer, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, TimestampMixin
from app.models.catalog import ProductVariant
from app.models.user import User


class CartItem(TimestampMixin, Base):
    """One line in a logged-in customer's saved cart.

    Note there is no price column: the cart always shows the *current* price
    from product_variants, so price changes are reflected automatically.
    """

    __tablename__ = "cart_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="quantity_positive"),
        # The same variant appears at most once per cart; adding again increases quantity.
        UniqueConstraint("user_id", "product_variant_id", name="uq_cart_user_variant"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    product_variant_id: Mapped[int] = mapped_column(
        ForeignKey("product_variants.id", ondelete="CASCADE")
    )
    quantity: Mapped[int] = mapped_column(Integer)

    user: Mapped[User] = relationship(back_populates="cart_items")
    variant: Mapped[ProductVariant] = relationship()
