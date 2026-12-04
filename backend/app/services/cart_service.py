"""Cart logic: the one place where cart lines are priced.

Both the saved (logged-in) cart and the guest-cart preview go through
`build_cart`, so a customer always sees prices calculated by the server from
the current database values.
"""

from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import settings
from app.core.errors import AppError, ConflictError, NotFoundError
from app.models import CartItem, Product, ProductVariant, User
from app.schemas.cart import CartLineOut, CartOut, VariantChoice
from app.services.utils import money


@dataclass
class RawLine:
    variant_id: int
    quantity: int
    cart_item_id: int | None = None


def shipping_for(subtotal: Decimal) -> Decimal:
    if subtotal <= 0 or subtotal >= settings.free_shipping_threshold:
        return money(0)
    return money(settings.shipping_fee)


def _load_variants(db: Session, variant_ids: list[int]) -> dict[int, ProductVariant]:
    if not variant_ids:
        return {}
    variants = db.scalars(
        select(ProductVariant)
        .where(ProductVariant.id.in_(variant_ids))
        .options(selectinload(ProductVariant.product).selectinload(Product.variants))
    ).all()
    return {v.id: v for v in variants}


def line_issue(variant: ProductVariant, quantity: int) -> str | None:
    """Why this line cannot be ordered as-is (None when it can)."""
    if not variant.is_active or not variant.product.is_active:
        return "This item is no longer available"
    if variant.stock_quantity <= 0:
        return "Out of stock"
    if quantity > variant.stock_quantity:
        return f"Only {variant.stock_quantity} left in stock"
    return None


def build_cart(db: Session, lines: list[RawLine]) -> CartOut:
    variants = _load_variants(db, [line.variant_id for line in lines])
    out_lines: list[CartLineOut] = []
    subtotal = Decimal("0")

    for line in lines:
        variant = variants.get(line.variant_id)
        if variant is None:
            continue  # variant was deleted; silently drop the line
        product = variant.product
        issue = line_issue(variant, line.quantity)
        line_total = money(variant.price * line.quantity)
        if issue is None or issue.startswith("Only"):
            subtotal += line_total
        out_lines.append(
            CartLineOut(
                id=line.cart_item_id,
                variant_id=variant.id,
                product_id=product.id,
                product_name=product.name,
                product_slug=product.slug,
                image_url=product.image_url,
                weight_label=variant.weight_label,
                unit_price=variant.price,
                compare_at_price=variant.compare_at_price,
                quantity=line.quantity,
                line_total=line_total,
                stock_quantity=variant.stock_quantity,
                available_variants=[
                    VariantChoice(
                        id=v.id,
                        weight_label=v.weight_label,
                        price=v.price,
                        stock_quantity=v.stock_quantity,
                    )
                    for v in product.variants
                    if v.is_active
                ],
                issue=issue,
            )
        )

    subtotal = money(subtotal)
    shipping = shipping_for(subtotal)
    remaining = max(Decimal("0"), settings.free_shipping_threshold - subtotal)
    return CartOut(
        items=out_lines,
        item_count=sum(line.quantity for line in out_lines),
        subtotal=subtotal,
        shipping_fee=shipping,
        total=money(subtotal + shipping),
        free_shipping_threshold=money(settings.free_shipping_threshold),
        amount_to_free_shipping=money(remaining) if subtotal > 0 else money(0),
        has_issues=any(line.issue for line in out_lines),
    )


# ---------------------------------------------------------------- saved (account) cart


def _user_items(db: Session, user: User) -> list[CartItem]:
    return list(
        db.scalars(select(CartItem).where(CartItem.user_id == user.id).order_by(CartItem.id)).all()
    )


def get_cart(db: Session, user: User) -> CartOut:
    items = _user_items(db, user)
    return build_cart(
        db, [RawLine(i.product_variant_id, i.quantity, cart_item_id=i.id) for i in items]
    )


def _sellable_variant(db: Session, variant_id: int) -> ProductVariant:
    variant = db.get(ProductVariant, variant_id)
    if variant is None or not variant.is_active or not variant.product.is_active:
        raise NotFoundError("This product is not available")
    return variant


def _check_quantity(variant: ProductVariant, quantity: int) -> None:
    limit = settings.max_quantity_per_item
    if quantity > limit:
        raise AppError(f"You can order at most {limit} of each item")
    if variant.stock_quantity <= 0:
        raise ConflictError(f"{variant.product.name} ({variant.weight_label}) is out of stock")
    if quantity > variant.stock_quantity:
        raise ConflictError(
            f"Only {variant.stock_quantity} of {variant.product.name} "
            f"({variant.weight_label}) left in stock"
        )


def add_item(db: Session, user: User, variant_id: int, quantity: int) -> CartOut:
    variant = _sellable_variant(db, variant_id)
    item = db.scalar(
        select(CartItem).where(
            CartItem.user_id == user.id, CartItem.product_variant_id == variant_id
        )
    )
    new_quantity = quantity + (item.quantity if item else 0)
    _check_quantity(variant, new_quantity)
    if item:
        item.quantity = new_quantity
    else:
        db.add(CartItem(user_id=user.id, product_variant_id=variant_id, quantity=quantity))
    db.commit()
    return get_cart(db, user)


def _own_item(db: Session, user: User, item_id: int) -> CartItem:
    item = db.get(CartItem, item_id)
    # Someone else's cart item is reported as "not found", which reveals nothing.
    if item is None or item.user_id != user.id:
        raise NotFoundError("Cart item not found")
    return item


def update_item(
    db: Session, user: User, item_id: int, quantity: int | None, variant_id: int | None
) -> CartOut:
    item = _own_item(db, user, item_id)
    quantity = quantity or item.quantity

    if variant_id is not None and variant_id != item.product_variant_id:
        new_variant = _sellable_variant(db, variant_id)
        if new_variant.product_id != item.variant.product_id:
            raise AppError("You can only switch between sizes of the same product")
        # If that size is already in the cart, combine the two lines.
        twin = db.scalar(
            select(CartItem).where(
                CartItem.user_id == user.id, CartItem.product_variant_id == variant_id
            )
        )
        if twin:
            quantity += twin.quantity
            db.delete(twin)
            db.flush()
        _check_quantity(new_variant, quantity)
        item.product_variant_id = variant_id
    else:
        _check_quantity(item.variant, quantity)

    item.quantity = quantity
    db.commit()
    return get_cart(db, user)


def remove_item(db: Session, user: User, item_id: int) -> CartOut:
    db.delete(_own_item(db, user, item_id))
    db.commit()
    return get_cart(db, user)


def clear_cart(db: Session, user: User) -> None:
    for item in _user_items(db, user):
        db.delete(item)
    db.commit()


def merge_guest_cart(db: Session, user: User, guest_items: list[tuple[int, int]]) -> CartOut:
    """Combine a guest cart into the account cart, clamping to what is in stock."""
    existing = {i.product_variant_id: i for i in _user_items(db, user)}
    variants = _load_variants(db, [variant_id for variant_id, _ in guest_items])
    for variant_id, quantity in guest_items:
        variant = variants.get(variant_id)
        if variant is None or not variant.is_active or not variant.product.is_active:
            continue
        current = existing.get(variant_id)
        wanted = quantity + (current.quantity if current else 0)
        allowed = min(wanted, variant.stock_quantity, settings.max_quantity_per_item)
        if allowed <= 0:
            continue
        if current:
            current.quantity = allowed
        else:
            item = CartItem(user_id=user.id, product_variant_id=variant_id, quantity=allowed)
            db.add(item)
            existing[variant_id] = item
    db.commit()
    return get_cart(db, user)
