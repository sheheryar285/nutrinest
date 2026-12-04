from tests.conftest import auth_header, make_user


def variant_id(client, slug, index=0):
    return client.get(f"/api/products/{slug}").json()["variants"][index]["id"]


def test_cart_requires_login(client):
    assert client.get("/api/cart").status_code == 401
    assert client.post("/api/cart/items", json={"variant_id": 1}).status_code == 401


def test_add_item_and_totals(client, catalog, customer_headers):
    vid = variant_id(client, "mamra-almonds")  # Rs 2,450
    r = client.post("/api/cart/items", json={"variant_id": vid, "quantity": 1},
                    headers=customer_headers)
    assert r.status_code == 201
    cart = r.json()
    assert cart["item_count"] == 1
    assert cart["subtotal"] == "2450.00"
    assert cart["shipping_fee"] == "250.00"  # below the Rs 5,000 free-shipping threshold
    assert cart["total"] == "2700.00"
    assert cart["amount_to_free_shipping"] == "2550.00"


def test_adding_same_variant_increases_quantity(client, catalog, customer_headers):
    vid = variant_id(client, "mamra-almonds")
    client.post("/api/cart/items", json={"variant_id": vid, "quantity": 1}, headers=customer_headers)
    cart = client.post("/api/cart/items", json={"variant_id": vid, "quantity": 2},
                       headers=customer_headers).json()
    assert len(cart["items"]) == 1 and cart["items"][0]["quantity"] == 3
    assert cart["subtotal"] == "7350.00"
    assert cart["shipping_fee"] == "0.00"  # free shipping above Rs 5,000


def test_cannot_add_more_than_stock(client, catalog, customer_headers):
    vid = variant_id(client, "ajwa-dates")  # stock 1
    r = client.post("/api/cart/items", json={"variant_id": vid, "quantity": 2},
                    headers=customer_headers)
    assert r.status_code == 409
    assert "Only 1" in r.json()["detail"]


def test_invalid_quantities_rejected(client, catalog, customer_headers):
    vid = variant_id(client, "mamra-almonds")
    for qty in (0, -1, 1000):
        r = client.post("/api/cart/items", json={"variant_id": vid, "quantity": qty},
                        headers=customer_headers)
        assert r.status_code == 422
    unknown = client.post("/api/cart/items", json={"variant_id": 99999, "quantity": 1},
                          headers=customer_headers)
    assert unknown.status_code == 404


def test_update_quantity_switch_size_and_remove(client, catalog, customer_headers):
    small, large = variant_id(client, "mamra-almonds", 0), variant_id(client, "mamra-almonds", 1)
    cart = client.post("/api/cart/items", json={"variant_id": small, "quantity": 1},
                       headers=customer_headers).json()
    item_id = cart["items"][0]["id"]

    cart = client.put(f"/api/cart/items/{item_id}", json={"quantity": 3},
                      headers=customer_headers).json()
    assert cart["items"][0]["quantity"] == 3

    cart = client.put(f"/api/cart/items/{item_id}", json={"variant_id": large, "quantity": 1},
                      headers=customer_headers).json()
    assert cart["items"][0]["weight_label"] == "500g"
    assert cart["subtotal"] == "4700.00"  # price follows the new size

    cart = client.delete(f"/api/cart/items/{item_id}", headers=customer_headers).json()
    assert cart["items"] == [] and cart["shipping_fee"] == "0.00" and cart["total"] == "0.00"


def test_cannot_switch_to_another_products_variant(client, catalog, customer_headers):
    mamra, ajwa = variant_id(client, "mamra-almonds"), variant_id(client, "ajwa-dates")
    cart = client.post("/api/cart/items", json={"variant_id": mamra},
                       headers=customer_headers).json()
    r = client.put(f"/api/cart/items/{cart['items'][0]['id']}", json={"variant_id": ajwa},
                   headers=customer_headers)
    assert r.status_code == 400


def test_cannot_touch_another_customers_cart(client, db, catalog, customer_headers):
    vid = variant_id(client, "mamra-almonds")
    cart = client.post("/api/cart/items", json={"variant_id": vid},
                       headers=customer_headers).json()
    item_id = cart["items"][0]["id"]
    intruder = auth_header(make_user(db, email="intruder@example.com"))
    assert client.put(f"/api/cart/items/{item_id}", json={"quantity": 5},
                      headers=intruder).status_code == 404
    assert client.delete(f"/api/cart/items/{item_id}", headers=intruder).status_code == 404
    assert client.get("/api/cart", headers=intruder).json()["items"] == []


def test_guest_preview_prices_from_database(client, catalog):
    vid = variant_id(client, "california-almonds")  # Rs 1,150
    r = client.post("/api/cart/preview", json={"items": [{"variant_id": vid, "quantity": 2}]})
    assert r.status_code == 200
    assert r.json()["subtotal"] == "2300.00"


def test_merge_guest_cart_clamps_to_stock(client, catalog, customer_headers):
    ajwa = variant_id(client, "ajwa-dates")  # stock 1
    mamra = variant_id(client, "mamra-almonds")
    r = client.post("/api/cart/merge", json={"items": [
        {"variant_id": ajwa, "quantity": 5}, {"variant_id": mamra, "quantity": 2},
        {"variant_id": 99999, "quantity": 1},  # unknown ids are ignored
    ]}, headers=customer_headers)
    assert r.status_code == 200
    quantities = {i["variant_id"]: i["quantity"] for i in r.json()["items"]}
    assert quantities == {ajwa: 1, mamra: 2}


def test_cart_flags_items_that_became_unavailable(client, db, catalog, customer_headers):
    vid = variant_id(client, "california-almonds")
    client.post("/api/cart/items", json={"variant_id": vid}, headers=customer_headers)
    catalog["california"].is_active = False
    db.commit()
    cart = client.get("/api/cart", headers=customer_headers).json()
    assert cart["has_issues"] is True
    assert cart["items"][0]["issue"] == "This item is no longer available"
    assert cart["subtotal"] == "0.00"
