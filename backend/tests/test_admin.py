import io

import pytest
from PIL import Image

from tests.conftest import SHIPPING

ADMIN_ENDPOINTS = [
    ("get", "/api/admin/stats"),
    ("get", "/api/admin/orders"),
    ("get", "/api/admin/customers"),
    ("get", "/api/admin/inventory"),
    ("get", "/api/admin/products"),
    ("get", "/api/admin/coupons"),
    ("get", "/api/admin/newsletter"),
]


@pytest.mark.parametrize(("method", "url"), ADMIN_ENDPOINTS)
def test_admin_endpoints_reject_visitors_and_customers(client, customer_headers, method, url):
    assert getattr(client, method)(url).status_code == 401
    assert getattr(client, method)(url, headers=customer_headers).status_code == 403


def test_forged_admin_token_is_rejected(client, customer):
    import jwt

    forged = jwt.encode({"sub": str(customer.id), "role": "admin"}, "wrong-secret",
                        algorithm="HS256")
    r = client.get("/api/admin/stats", headers={"Authorization": f"Bearer {forged}"})
    assert r.status_code == 401


def test_customer_role_claim_in_token_is_not_trusted(client, customer):
    """Even a correctly signed token claiming 'admin' fails: the role is read from the DB."""
    from app.core.security import create_access_token

    token = create_access_token(customer.id, "admin")
    r = client.get("/api/admin/stats", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 403


def test_dashboard_stats_come_from_database(client, db, catalog, customer_headers,
                                            admin_headers):
    empty = client.get("/api/admin/stats", headers=admin_headers).json()
    assert empty["total_sales"] == "0.00" and empty["total_orders"] == 0
    assert empty["active_products"] == 3
    assert empty["total_customers"] == 1
    assert len(empty["sales_last_30_days"]) == 30

    vid = client.get("/api/products/mamra-almonds").json()["variants"][0]["id"]
    client.post("/api/cart/items", json={"variant_id": vid, "quantity": 2},
                headers=customer_headers)
    order = client.post("/api/orders", json={"shipping": SHIPPING},
                        headers=customer_headers).json()

    stats = client.get("/api/admin/stats", headers=admin_headers).json()
    assert stats["total_sales"] == order["total_amount"] == "5150.00"
    assert stats["total_orders"] == 1 and stats["pending_orders"] == 1
    assert stats["top_products"][0]["name"] == "Mamra Almonds"
    assert stats["top_products"][0]["units_sold"] == 2
    assert stats["sales_last_30_days"][-1]["revenue"] == "5150.00"
    assert stats["recent_orders"][0]["order_number"] == order["order_number"]

    # Cancelled orders do not count as sales.
    client.put(f"/api/orders/{order['id']}/status", json={"status": "cancelled"},
               headers=admin_headers)
    after = client.get("/api/admin/stats", headers=admin_headers).json()
    assert after["total_sales"] == "0.00"


def test_admin_order_list_filters(client, db, catalog, customer_headers, admin_headers):
    vid = client.get("/api/products/mamra-almonds").json()["variants"][0]["id"]
    client.post("/api/cart/items", json={"variant_id": vid}, headers=customer_headers)
    order = client.post("/api/orders", json={"shipping": SHIPPING},
                        headers=customer_headers).json()
    all_orders = client.get("/api/admin/orders", headers=admin_headers).json()
    assert all_orders["total"] == 1
    assert all_orders["items"][0]["customer_email"] == "customer@example.com"
    by_status = client.get("/api/admin/orders", params={"status": "shipped"},
                           headers=admin_headers).json()
    assert by_status["total"] == 0
    by_number = client.get("/api/admin/orders", params={"q": order["order_number"][-6:]},
                           headers=admin_headers).json()
    assert by_number["total"] == 1


def test_inventory_adjustments(client, db, catalog, admin_headers):
    vid = client.get("/api/products/ajwa-dates").json()["variants"][0]["id"]  # stock 1
    low = client.get("/api/admin/inventory", params={"low_stock": True},
                     headers=admin_headers).json()
    assert any(row["variant_id"] == vid for row in low["items"])

    r = client.post(f"/api/admin/inventory/{vid}/adjust",
                    json={"quantity_change": 24, "reason": "restock", "note": "New shipment"},
                    headers=admin_headers)
    assert r.status_code == 200 and r.json()["stock_quantity"] == 25

    too_much = client.post(f"/api/admin/inventory/{vid}/adjust",
                           json={"quantity_change": -30, "reason": "adjustment"},
                           headers=admin_headers)
    assert too_much.status_code == 400
    bad_reason = client.post(f"/api/admin/inventory/{vid}/adjust",
                             json={"quantity_change": 5, "reason": "sale"}, headers=admin_headers)
    assert bad_reason.status_code == 422

    history = client.get(f"/api/admin/inventory/{vid}/movements", headers=admin_headers).json()
    assert history[0]["quantity_change"] == 24 and history[0]["stock_after"] == 25


def test_customer_management(client, db, customer, admin_headers):
    listing = client.get("/api/admin/customers", headers=admin_headers).json()
    assert listing["total"] == 1 and listing["items"][0]["email"] == customer.email
    r = client.patch(f"/api/admin/customers/{customer.id}", json={"is_active": False},
                     headers=admin_headers)
    assert r.status_code == 200 and r.json()["is_active"] is False


def test_coupon_management(client, admin_headers):
    payload = {"code": "summer15", "discount_type": "percent", "value": "15"}
    r = client.post("/api/admin/coupons", json=payload, headers=admin_headers)
    assert r.status_code == 201 and r.json()["code"] == "SUMMER15"
    assert client.post("/api/admin/coupons", json=payload, headers=admin_headers).status_code == 409
    too_big = {"code": "BIG", "discount_type": "percent", "value": "150"}
    assert client.post("/api/admin/coupons", json=too_big, headers=admin_headers).status_code == 422


def _png_bytes() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (10, 10), "green").save(buffer, "PNG")
    return buffer.getvalue()


def test_image_upload_accepts_real_images_only(client, admin_headers, customer_headers):
    ok = client.post("/api/admin/uploads", files={"file": ("a.png", _png_bytes(), "image/png")},
                     headers=admin_headers)
    assert ok.status_code == 201 and ok.json()["url"].startswith("/media/uploads/")
    assert ok.json()["url"].endswith(".png")
    served = client.get(ok.json()["url"])
    assert served.status_code == 200

    fake = client.post("/api/admin/uploads",
                       files={"file": ("evil.png", b"<script>alert(1)</script>", "image/png")},
                       headers=admin_headers)
    assert fake.status_code == 400
    denied = client.post("/api/admin/uploads",
                         files={"file": ("a.png", _png_bytes(), "image/png")},
                         headers=customer_headers)
    assert denied.status_code == 403


def test_newsletter_subscription(client, admin_headers):
    first = client.post("/api/newsletter/subscribe", json={"email": "Fan@Example.com"})
    assert first.status_code == 201
    again = client.post("/api/newsletter/subscribe", json={"email": "fan@example.com"})
    assert again.status_code == 200
    assert client.post("/api/newsletter/subscribe", json={"email": "bad"}).status_code == 422
    subs = client.get("/api/admin/newsletter", headers=admin_headers).json()
    assert [s["email"] for s in subs] == ["fan@example.com"]


def test_errors_do_not_leak_internals(client):
    r = client.get("/api/products/999999")
    assert r.status_code == 404 and r.json() == {"detail": "Product not found"}
    r = client.get("/api/health")
    assert r.json() == {"status": "ok", "database": "ok"}
    assert r.headers["x-content-type-options"] == "nosniff"
