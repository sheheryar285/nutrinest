import threading
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient

from app.main import app
from app.models import Coupon, DiscountType, InventoryMovement, Order, ProductVariant
from tests.conftest import SHIPPING, auth_header, make_user


def variant(db, catalog, key, index=0) -> ProductVariant:
    db.expire_all()
    return sorted(catalog[key].variants, key=lambda v: v.weight_grams)[index]


def add(client, headers, variant_id, quantity=1):
    r = client.post("/api/cart/items", json={"variant_id": variant_id, "quantity": quantity},
                    headers=headers)
    assert r.status_code == 201, r.text


def place(client, headers, **extra):
    return client.post("/api/orders", json={"shipping": SHIPPING, **extra}, headers=headers)


def test_place_order_full_flow(client, db, catalog, customer_headers):
    v250 = variant(db, catalog, "mamra", 0)  # Rs 2,450, stock 10
    add(client, customer_headers, v250.id, 2)

    r = place(client, customer_headers, notes="Please call before delivery")
    assert r.status_code == 201, r.text
    order = r.json()
    assert order["order_number"].startswith("NN-")
    assert order["subtotal"] == "4900.00"
    assert order["shipping_fee"] == "250.00"
    assert order["total_amount"] == "5150.00"
    assert order["order_status"] == "pending"
    assert order["payment_method"] == "cod" and order["payment_status"] == "pending"
    assert order["shipping_phone"] == "+923001234567"
    item = order["items"][0]
    assert item["product_name_snapshot"] == "Mamra Almonds"
    assert item["weight_snapshot"] == "250g" and item["unit_price"] == "2450.00"

    # Stock decreased and the ledger records why.
    assert variant(db, catalog, "mamra", 0).stock_quantity == 8
    movement = db.query(InventoryMovement).filter_by(order_id=order["id"]).one()
    assert movement.quantity_change == -2 and movement.stock_after == 8
    # Cart was emptied.
    assert client.get("/api/cart", headers=customer_headers).json()["items"] == []


def test_client_cannot_set_prices_or_totals(client, db, catalog, customer_headers):
    add(client, customer_headers, variant(db, catalog, "mamra").id, 1)
    r = place(client, customer_headers, total_amount="1.00", subtotal="1.00",
              items=[{"variant_id": 1, "unit_price": "1.00", "quantity": 1}])
    assert r.status_code == 201
    assert r.json()["total_amount"] == "2700.00"  # computed by the server from the DB


def test_order_keeps_historic_price(client, db, catalog, customer_headers):
    v = variant(db, catalog, "mamra")
    add(client, customer_headers, v.id, 1)
    order = place(client, customer_headers).json()
    v.price = Decimal("9999.00")  # price rises later
    db.commit()
    again = client.get(f"/api/orders/{order['id']}", headers=customer_headers).json()
    assert again["items"][0]["unit_price"] == "2450.00"
    assert again["total_amount"] == order["total_amount"]


def test_empty_cart_cannot_be_ordered(client, customer_headers):
    r = place(client, customer_headers)
    assert r.status_code == 400 and r.json()["detail"] == "Your cart is empty"


def test_checkout_validation(client, db, catalog, customer_headers):
    add(client, customer_headers, variant(db, catalog, "mamra").id)
    for field, bad in [("phone", "123"), ("email", "nope"), ("address", "short"),
                       ("postal_code", "ABC12"), ("full_name", "  ")]:
        r = client.post("/api/orders", json={"shipping": {**SHIPPING, field: bad}},
                        headers=customer_headers)
        assert r.status_code == 422, field
    missing = {k: v for k, v in SHIPPING.items() if k != "city"}
    assert client.post("/api/orders", json={"shipping": missing},
                       headers=customer_headers).status_code == 422


def test_insufficient_stock_rolls_back_everything(client, db, catalog, customer_headers):
    ajwa = variant(db, catalog, "ajwa")  # stock 1
    mamra = variant(db, catalog, "mamra")
    add(client, customer_headers, mamra.id, 2)
    add(client, customer_headers, ajwa.id, 1)
    # Someone else buys the last Ajwa pack after it was added to our cart.
    ajwa.stock_quantity = 0
    db.commit()

    r = place(client, customer_headers)
    assert r.status_code == 409
    assert "Ajwa Dates" in r.json()["detail"]
    # Nothing changed: no order, Mamra stock untouched, cart intact.
    assert db.query(Order).count() == 0
    assert variant(db, catalog, "mamra").stock_quantity == 10
    assert len(client.get("/api/cart", headers=customer_headers).json()["items"]) == 2


def test_online_payment_placeholder_is_not_accepted(client, db, catalog, customer_headers):
    add(client, customer_headers, variant(db, catalog, "mamra").id)
    r = place(client, customer_headers, payment_method="online")
    assert r.status_code == 400
    assert "not available" in r.json()["detail"]
    assert db.query(Order).count() == 0
    options = {o["method"]: o["available"] for o in
               client.get("/api/checkout/payment-options").json()}
    assert options == {"cod": True, "online": False}


def test_coupon_discount(client, db, catalog, customer_headers):
    db.add(Coupon(code="SAVE10", discount_type=DiscountType.PERCENT, value=Decimal("10"),
                  min_order_amount=Decimal("1000"), max_discount_amount=Decimal("300")))
    db.add(Coupon(code="OLD", discount_type=DiscountType.FIXED, value=Decimal("100"),
                  expires_at=datetime.now(UTC) - timedelta(days=1)))
    db.commit()
    add(client, customer_headers, variant(db, catalog, "mamra").id, 1)  # 2,450

    check = client.post("/api/checkout/coupon", json={"code": "save10"},
                        headers=customer_headers).json()
    assert check["discount_amount"] == "245.00"
    expired = client.post("/api/checkout/coupon", json={"code": "OLD"}, headers=customer_headers)
    assert expired.status_code == 400 and "expired" in expired.json()["detail"]
    unknown = client.post("/api/checkout/coupon", json={"code": "FAKE"}, headers=customer_headers)
    assert unknown.status_code == 400

    order = place(client, customer_headers, coupon_code="SAVE10").json()
    assert order["discount_amount"] == "245.00"
    assert order["total_amount"] == "2455.00"  # 2450 - 245 + 250 shipping
    db.expire_all()
    assert db.query(Coupon).filter_by(code="SAVE10").one().times_used == 1


def test_customers_only_see_their_own_orders(client, db, catalog, customer_headers):
    add(client, customer_headers, variant(db, catalog, "mamra").id)
    order = place(client, customer_headers).json()

    mine = client.get("/api/orders", headers=customer_headers).json()
    assert mine["total"] == 1 and mine["items"][0]["item_count"] == 1

    other = auth_header(make_user(db, email="other@example.com"))
    assert client.get("/api/orders", headers=other).json()["total"] == 0
    assert client.get(f"/api/orders/{order['id']}", headers=other).status_code == 404
    assert client.get(f"/api/orders/{order['order_number']}", headers=other).status_code == 404
    assert client.get(f"/api/orders/{order['order_number']}",
                      headers=customer_headers).status_code == 200


def test_admin_status_lifecycle(client, db, catalog, customer_headers, admin_headers):
    add(client, customer_headers, variant(db, catalog, "mamra").id)
    oid = place(client, customer_headers).json()["id"]

    def set_status(status, headers=admin_headers):
        return client.put(f"/api/orders/{oid}/status", json={"status": status}, headers=headers)

    assert set_status("confirmed", customer_headers).status_code == 403
    assert set_status("delivered").status_code == 400  # cannot skip steps
    for status in ("confirmed", "processing", "shipped"):
        assert set_status(status).status_code == 200
    delivered = set_status("delivered").json()
    assert delivered["order_status"] == "delivered"
    assert delivered["payment_status"] == "paid"  # COD collected on delivery
    assert set_status("cancelled").status_code == 400  # delivered orders are final


def test_cancellation_restores_stock(client, db, catalog, customer_headers, admin_headers):
    add(client, customer_headers, variant(db, catalog, "mamra").id, 3)
    oid = place(client, customer_headers).json()["id"]
    assert variant(db, catalog, "mamra").stock_quantity == 7

    r = client.post(f"/api/orders/{oid}/cancel", headers=customer_headers)
    assert r.status_code == 200 and r.json()["order_status"] == "cancelled"
    assert variant(db, catalog, "mamra").stock_quantity == 10
    reasons = [m.reason.value for m in db.query(InventoryMovement).filter_by(order_id=oid)]
    assert sorted(reasons) == ["cancellation", "sale"]
    # Cannot cancel twice (stock must not be restored twice).
    assert client.post(f"/api/orders/{oid}/cancel", headers=customer_headers).status_code == 400


def test_customer_cannot_cancel_shipped_order(client, db, catalog, customer_headers,
                                              admin_headers):
    add(client, customer_headers, variant(db, catalog, "mamra").id)
    oid = place(client, customer_headers).json()["id"]
    for status in ("confirmed", "processing", "shipped"):
        client.put(f"/api/orders/{oid}/status", json={"status": status}, headers=admin_headers)
    assert client.post(f"/api/orders/{oid}/cancel", headers=customer_headers).status_code == 400


def test_two_customers_racing_for_the_last_item(db, catalog):
    """Both customers have the last Ajwa pack in their cart and check out at the same
    moment. The row lock must let exactly one order through and keep stock at 0."""
    ajwa = variant(db, catalog, "ajwa")  # stock 1
    headers = []
    for n in range(2):
        user = make_user(db, email=f"racer{n}@example.com")
        headers.append(auth_header(user))
    with TestClient(app) as c:
        for h in headers:
            add(c, h, ajwa.id, 1)

    results: list[int] = []
    barrier = threading.Barrier(2)

    def checkout(h):
        with TestClient(app) as c:
            barrier.wait()
            results.append(place(c, h).status_code)

    threads = [threading.Thread(target=checkout, args=(h,)) for h in headers]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert sorted(results) == [201, 409]
    assert variant(db, catalog, "ajwa").stock_quantity == 0
    assert db.query(Order).count() == 1
