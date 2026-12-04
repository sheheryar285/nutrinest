"""Seed the database with the demonstration catalogue, an admin, demo customers,
sample reviews and demo orders.

    uv run python -m app.database.seed            # only seeds an empty database
    uv run python -m app.database.seed --reset    # WIPES all data first (development only)

Demo orders are placed through the real order service (cart → place_order), so
stock levels, the inventory ledger and the dashboard figures are all genuine
results of those orders.
"""

import argparse
import random
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.errors import AppError
from app.core.security import hash_password
from app.database import seed_data as data
from app.database.base import Base
from app.database.session import SessionLocal
from app.models import (
    Address,
    CartItem,
    Category,
    Coupon,
    DiscountType,
    InventoryMovement,
    InventoryReason,
    OrderStatus,
    PaymentMethod,
    Product,
    ProductImage,
    ProductVariant,
    Review,
    User,
    UserRole,
)
from app.schemas.order import OrderCreate, ShippingDetails
from app.services import order_service
from app.services.utils import weight_label

DEMO_CUSTOMER_PASSWORD = "Customer@123"


def reset_database(db: Session) -> None:
    if settings.is_production:
        raise SystemExit("Refusing to reset a production database.")
    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    db.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    db.commit()
    print("All tables emptied.")


def seed_catalog(db: Session) -> None:
    categories = {}
    for order, (name, local, slug, description) in enumerate(data.CATEGORIES):
        category = Category(
            name=name, local_name=local, slug=slug, description=description,
            image_url=f"{data.C}{slug}.webp", sort_order=order,
        )
        db.add(category)
        categories[slug] = category
    db.flush()

    for p in data.PRODUCTS:
        images = [f"{data.P}{name}.webp" for name in p["images"]]
        product = Product(
            category=categories[p["category"]],
            name=p["name"], slug=p["slug"],
            short_description=p["short"], description=p["description"],
            image_url=images[0], origin=p["origin"], ingredients=p["ingredients"],
            shelf_life=p["shelf_life"], storage=data.STORAGE,
            is_featured=p.get("featured", False), is_bestseller=p.get("bestseller", False),
        )
        for index, url in enumerate(images):
            product.images.append(ProductImage(url=url, alt_text=p["name"], sort_order=index))
        db.add(product)
        db.flush()
        for spec in p["variants"]:
            variant = ProductVariant(
                product=product,
                weight_grams=spec["grams"],
                weight_label=weight_label(spec["grams"]),
                price=Decimal(spec["price"]),
                compare_at_price=Decimal(spec["compare_at"]) if spec["compare_at"] else None,
                stock_quantity=spec["stock"],
                sku=f"NN-{product.id:03d}-{spec['grams']}",
            )
            db.add(variant)
            if spec["stock"]:
                db.add(InventoryMovement(
                    variant=variant, quantity_change=spec["stock"], stock_after=spec["stock"],
                    reason=InventoryReason.INITIAL, note="Opening stock (demo data)",
                ))
    db.commit()
    print(f"Seeded {len(data.CATEGORIES)} categories and {len(data.PRODUCTS)} products.")


def seed_people(db: Session) -> list[User]:
    db.add(User(
        full_name="Store Admin", email=settings.seed_admin_email.lower(),
        hashed_password=hash_password(settings.seed_admin_password), role=UserRole.ADMIN,
    ))
    customers = []
    password_hash = hash_password(DEMO_CUSTOMER_PASSWORD)
    for name, email, phone, city, address, postal in data.DEMO_CUSTOMERS:
        user = User(
            full_name=name, email=email, phone="+92" + phone[1:],
            hashed_password=password_hash, role=UserRole.CUSTOMER,
        )
        user.addresses.append(Address(
            label="Home", full_name=name, phone="+92" + phone[1:], address=address,
            city=city, postal_code=postal, is_default=True,
        ))
        db.add(user)
        customers.append(user)
    for coupon in data.COUPONS:
        db.add(Coupon(**{**coupon, "discount_type": DiscountType(coupon["discount_type"])}))
    db.commit()
    print(f"Seeded admin ({settings.seed_admin_email}), {len(customers)} demo customers, coupons.")
    return customers


def seed_reviews(db: Session) -> None:
    products = {p.slug: p for p in db.scalars(select(Product)).all()}
    now = datetime.now(UTC)
    for i, (slug, author, city, rating, title, body) in enumerate(data.SAMPLE_REVIEWS):
        db.add(Review(
            product_id=products[slug].id, author_name=author, city=city, rating=rating,
            title=title, body=body, is_sample=True, created_at=now - timedelta(days=3 + i * 4),
        ))
    db.commit()
    print(f"Seeded {len(data.SAMPLE_REVIEWS)} sample reviews.")


def seed_orders(db: Session, customers: list[User], count: int = 38) -> None:
    rng = random.Random(2026)  # fixed seed → the same demo data every time
    admin = db.scalar(select(User).where(User.role == UserRole.ADMIN))
    variants = db.scalars(
        select(ProductVariant).where(ProductVariant.stock_quantity > 10)
    ).all()
    now = datetime.now(UTC)
    # Older orders are mostly delivered; recent ones are still in progress.
    created = 0
    for n in range(count):
        customer = rng.choice(customers)
        address = customer.addresses[0]
        for variant in rng.sample(variants, rng.randint(1, 4)):
            db.add(CartItem(
                user_id=customer.id, product_variant_id=variant.id, quantity=rng.randint(1, 3)
            ))
        db.commit()
        try:
            order = order_service.place_order(db, customer, OrderCreate(
                shipping=ShippingDetails(
                    full_name=customer.full_name, phone=address.phone, email=customer.email,
                    address=address.address, city=address.city, postal_code=address.postal_code,
                ),
                payment_method=PaymentMethod.COD,
                coupon_code="WELCOME10" if n % 9 == 0 else None,
            ))
        except AppError as exc:
            db.rollback()
            db.query(CartItem).filter(CartItem.user_id == customer.id).delete()
            db.commit()
            print(f"  skipped a demo order: {exc.detail}")
            continue

        days_ago = rng.uniform(0.1, 29.5) if n < count - 4 else rng.uniform(0, 1.5)
        if days_ago > 6:
            path = [OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.SHIPPED,
                    OrderStatus.DELIVERED]
            if rng.random() < 0.1:
                path = [OrderStatus.CANCELLED]
        elif days_ago > 2:
            path = rng.choice([[OrderStatus.CONFIRMED, OrderStatus.PROCESSING],
                               [OrderStatus.CONFIRMED, OrderStatus.PROCESSING,
                                OrderStatus.SHIPPED]])
        else:
            path = rng.choice([[], [], [OrderStatus.CONFIRMED]])
        for status in path:
            order_service.change_status(db, order.id, status, admin)

        placed_at = now - timedelta(days=days_ago)
        # Keep the human-readable date inside the order number consistent with the
        # backdated timestamp (the random suffix stays the same).
        suffix = order.order_number.rsplit("-", 1)[1]
        number = f"NN-{placed_at.astimezone(ZoneInfo('Asia/Karachi')):%y%m%d}-{suffix}"
        db.execute(
            text(
                "UPDATE orders SET created_at = :t, updated_at = :t, order_number = :n "
                "WHERE id = :id"
            ),
            {"t": placed_at, "n": number, "id": order.id},
        )
        db.execute(
            text("UPDATE inventory_movements SET created_at = :t WHERE order_id = :id"),
            {"t": placed_at, "id": order.id},
        )
        db.commit()
        created += 1
    print(f"Placed {created} demo orders through the order service.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reset", action="store_true", help="wipe all data first (dev only)")
    parser.add_argument("--no-orders", action="store_true", help="skip demo orders")
    args = parser.parse_args()

    with SessionLocal() as db:
        if args.reset:
            reset_database(db)
        elif db.scalar(select(func.count(Category.id))):
            print("Database already contains data. Use --reset to wipe and re-seed.")
            return
        seed_catalog(db)
        customers = seed_people(db)
        seed_reviews(db)
        if not args.no_orders:
            seed_orders(db, customers)
    print("Done. Demo customer password:", DEMO_CUSTOMER_PASSWORD)


if __name__ == "__main__":
    main()
