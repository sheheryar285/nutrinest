"""Test setup.

The tests run against a real PostgreSQL database (`nutrinest_test`), not SQLite
or mocks, because the features we most need to verify (row locks, CHECK
constraints, NUMERIC money, transactions) are database behaviour.

- Once per test run: the test database schema is rebuilt with our Alembic
  migrations (so the migrations themselves are tested too).
- After every test: all tables are emptied, so tests never affect each other.
"""

import os

import app.core.config as app_config

# Point the app at the TEST database *before* anything creates the database engine.
# Importing app.core.config already built a `settings` object from .env (dev database),
# so we rebuild it after overriding DATABASE_URL; modules imported afterwards see this one.
os.environ["DATABASE_URL"] = app_config.Settings().test_database_url
app_config.get_settings.cache_clear()
app_config.settings = app_config.get_settings()

from decimal import Decimal  # noqa: E402

import pytest  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from alembic import command  # noqa: E402
from app.api.routes.auth import auth_limiter  # noqa: E402
from app.api.routes.misc import newsletter_limiter  # noqa: E402
from app.core.security import create_access_token, hash_password  # noqa: E402
from app.database.base import Base  # noqa: E402
from app.database.session import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import (  # noqa: E402
    Category,
    Product,
    ProductVariant,
    User,
    UserRole,
)

TEST_DB_URL = os.environ["DATABASE_URL"]
# Safety net: check the database the engine is ACTUALLY connected to, not just a variable.
# Tests empty every table, so they must never touch the development database.
if not (engine.url.database or "").endswith("_test"):
    raise RuntimeError(f"Refusing to run tests against non-test database {engine.url.database!r}")


@pytest.fixture(scope="session", autouse=True)
def migrated_database():
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public;"))
    config = Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini"))
    config.set_main_option(
        "script_location", os.path.join(os.path.dirname(__file__), "..", "alembic")
    )
    config.cmd_opts = type("opts", (), {"x": [f"db_url={TEST_DB_URL}"]})()
    command.upgrade(config, "head")
    yield


@pytest.fixture(autouse=True)
def clean_tables():
    yield
    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    auth_limiter.reset()
    newsletter_limiter.reset()


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


# ----------------------------------------------------------------------- factories


def make_user(db, email="customer@example.com", role=UserRole.CUSTOMER, password="Passw0rd!"):
    user = User(
        full_name="Test " + role.value.title(),
        email=email,
        phone="+923001234567",
        hashed_password=hash_password(password),
        role=role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def auth_header(user: User) -> dict:
    return {"Authorization": f"Bearer {create_access_token(user.id, user.role.value)}"}


@pytest.fixture
def customer(db):
    return make_user(db)


@pytest.fixture
def admin(db):
    return make_user(db, email="admin@example.com", role=UserRole.ADMIN)


@pytest.fixture
def customer_headers(customer):
    return auth_header(customer)


@pytest.fixture
def admin_headers(admin):
    return auth_header(admin)


def make_category(db, name="Almonds", slug="almonds", local_name="Badam"):
    category = Category(name=name, slug=slug, local_name=local_name)
    db.add(category)
    db.commit()
    return category


def make_product(
    db,
    category,
    name="Mamra Almonds",
    slug="mamra-almonds",
    variants=((250, "2450.00", 10), (500, "4700.00", 5)),
    **fields,
):
    product = Product(category=category, name=name, slug=slug, image_url="/img.webp", **fields)
    db.add(product)
    db.flush()
    for grams, price, stock in variants:
        db.add(
            ProductVariant(
                product=product,
                weight_grams=grams,
                weight_label=f"{grams}g",
                price=Decimal(price),
                stock_quantity=stock,
                sku=f"T-{product.id}-{grams}",
            )
        )
    db.commit()
    db.refresh(product)
    return product


@pytest.fixture
def catalog(db):
    """Two categories and three products with known prices and stock."""
    almonds = make_category(db)
    dates = make_category(db, name="Dates", slug="dates", local_name="Khajoor")
    mamra = make_product(db, almonds, is_featured=True)
    california = make_product(
        db, almonds, name="California Almonds", slug="california-almonds",
        variants=((250, "1150.00", 50), (1000, "4250.00", 3)),
    )
    ajwa = make_product(
        db, dates, name="Ajwa Dates", slug="ajwa-dates", variants=((500, "3100.00", 1),)
    )
    return {"almonds": almonds, "dates": dates, "mamra": mamra,
            "california": california, "ajwa": ajwa}


SHIPPING = {
    "full_name": "Ayesha Khan",
    "phone": "0300 1234567",
    "email": "ayesha@example.com",
    "address": "House 12, Street 4, DHA Phase 5",
    "city": "Lahore",
    "postal_code": "54000",
}
