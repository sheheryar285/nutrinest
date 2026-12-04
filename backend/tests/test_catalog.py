from app.models import Product
from tests.conftest import make_category, make_product

NEW_PRODUCT = {
    "name": "Hunza Apricots",
    "short_description": "Sun-dried",
    "variants": [
        {"weight_grams": 250, "price": "650.00", "stock_quantity": 20},
        {"weight_grams": 1000, "price": "2400.00", "compare_at_price": "2600.00",
         "stock_quantity": 5},
    ],
}


# ------------------------------------------------------------------- public catalogue


def test_list_products_returns_database_rows(client, catalog):
    r = client.get("/api/products")
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 3
    names = [p["name"] for p in body["items"]]
    assert names[0] == "Mamra Almonds"  # featured first by default
    mamra = body["items"][0]
    assert [v["price"] for v in mamra["variants"]] == ["2450.00", "4700.00"]  # exact decimals


def test_filter_by_category_search_and_price(client, catalog):
    by_cat = client.get("/api/products", params={"category": "dates"}).json()
    assert [p["slug"] for p in by_cat["items"]] == ["ajwa-dates"]

    search = client.get("/api/products", params={"q": "california"}).json()
    assert [p["slug"] for p in search["items"]] == ["california-almonds"]
    urdu = client.get("/api/products", params={"q": "badam"}).json()  # category local name
    assert urdu["total"] == 2

    # Price filters use each product's lowest variant price.
    cheap = client.get("/api/products", params={"max_price": 2000}).json()
    assert [p["slug"] for p in cheap["items"]] == ["california-almonds"]
    mid = client.get("/api/products", params={"min_price": 2000, "max_price": 3000}).json()
    assert [p["slug"] for p in mid["items"]] == ["mamra-almonds"]


def test_sorting_and_pagination(client, catalog):
    asc = client.get("/api/products", params={"sort": "price_asc"}).json()
    assert [p["slug"] for p in asc["items"]] == ["california-almonds", "mamra-almonds", "ajwa-dates"]
    desc = client.get("/api/products", params={"sort": "price_desc"}).json()
    assert desc["items"][0]["slug"] == "ajwa-dates"

    page = client.get("/api/products", params={"page_size": 2, "page": 2, "sort": "name"}).json()
    assert page["total"] == 3 and page["pages"] == 2
    assert [p["slug"] for p in page["items"]] == ["mamra-almonds"]


def test_invalid_query_parameters_are_rejected(client):
    assert client.get("/api/products", params={"sort": "drop-table"}).status_code == 422
    assert client.get("/api/products", params={"page": 0}).status_code == 422
    assert client.get("/api/products", params={"page_size": 1000}).status_code == 422


def test_search_text_cannot_inject_sql(client, catalog):
    r = client.get("/api/products", params={"q": "'; DROP TABLE products; --"})
    assert r.status_code == 200 and r.json()["total"] == 0
    assert client.get("/api/products").json()["total"] == 3  # table still there


def test_product_detail_by_slug_and_id(client, catalog):
    by_slug = client.get("/api/products/mamra-almonds")
    assert by_slug.status_code == 200
    by_id = client.get(f"/api/products/{by_slug.json()['id']}")
    assert by_id.json()["slug"] == "mamra-almonds"
    assert client.get("/api/products/does-not-exist").status_code == 404


def test_inactive_products_are_hidden_from_customers(client, db, catalog, admin_headers):
    catalog["ajwa"].is_active = False
    db.commit()
    assert client.get("/api/products").json()["total"] == 2
    assert client.get("/api/products/ajwa-dates").status_code == 404
    # Admins can still open it.
    assert client.get("/api/products/ajwa-dates", headers=admin_headers).status_code == 200
    # `include_inactive` is ignored for non-admins.
    assert client.get("/api/products", params={"include_inactive": True}).json()["total"] == 2


def test_related_products(client, catalog):
    mamra_id = client.get("/api/products/mamra-almonds").json()["id"]
    related = client.get(f"/api/products/{mamra_id}/related").json()
    assert related[0]["slug"] == "california-almonds"  # same category first
    assert all(p["slug"] != "mamra-almonds" for p in related)


# ------------------------------------------------------------------- product management


def test_admin_creates_product_with_variants(client, db, catalog, admin_headers):
    payload = {**NEW_PRODUCT, "category_id": catalog["dates"].id}
    r = client.post("/api/products", json=payload, headers=admin_headers)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["slug"] == "hunza-apricots"  # generated from the name
    assert [v["weight_label"] for v in body["variants"]] == ["250g", "1kg"]
    assert body["variants"][1]["compare_at_price"] == "2600.00"
    # Opening stock is written to the inventory ledger.
    movements = client.get(
        f"/api/admin/inventory/{body['variants'][0]['id']}/movements", headers=admin_headers
    ).json()
    assert movements[0]["reason"] == "initial" and movements[0]["quantity_change"] == 20


def test_product_validation(client, catalog, admin_headers):
    base = {**NEW_PRODUCT, "category_id": catalog["dates"].id}
    bad_compare = {**base, "variants": [
        {"weight_grams": 250, "price": "650.00", "compare_at_price": "600.00"}]}
    assert client.post("/api/products", json=bad_compare, headers=admin_headers).status_code == 422
    dup_sizes = {**base, "variants": [
        {"weight_grams": 250, "price": "650"}, {"weight_grams": 250, "price": "700"}]}
    assert client.post("/api/products", json=dup_sizes, headers=admin_headers).status_code == 422
    negative = {**base, "variants": [{"weight_grams": 250, "price": "-5"}]}
    assert client.post("/api/products", json=negative, headers=admin_headers).status_code == 422
    no_variants = {**base, "variants": []}
    assert client.post("/api/products", json=no_variants, headers=admin_headers).status_code == 422
    missing_cat = {**base, "category_id": 9999}
    assert client.post("/api/products", json=missing_cat, headers=admin_headers).status_code == 404


def test_admin_updates_product_and_variants(client, db, catalog, admin_headers):
    product = client.get("/api/products/mamra-almonds").json()
    v250, v500 = product["variants"]
    payload = {
        "category_id": catalog["almonds"].id,
        "name": "Mamra Almonds Premium",
        "slug": "mamra-almonds",
        "variants": [
            {"id": v250["id"], "weight_grams": 250, "price": "2550.00", "stock_quantity": 15},
            # v500 omitted → deactivated, not deleted
            {"weight_grams": 1000, "price": "9200.00", "stock_quantity": 4},
        ],
    }
    r = client.put(f"/api/products/{product['id']}", json=payload, headers=admin_headers)
    assert r.status_code == 200, r.text
    variants = {v["weight_grams"]: v for v in r.json()["variants"]}
    assert variants[250]["price"] == "2550.00" and variants[250]["stock_quantity"] == 15
    assert variants[500]["is_active"] is False
    public = client.get("/api/products/mamra-almonds").json()
    assert [v["weight_grams"] for v in public["variants"]] == [250, 1000]


def test_delete_product_is_a_soft_delete(client, db, catalog, admin_headers):
    product_id = catalog["ajwa"].id
    assert client.delete(f"/api/products/{product_id}", headers=admin_headers).status_code == 204
    db.expire_all()
    assert db.get(Product, product_id).is_active is False


def test_customers_and_visitors_cannot_manage_products(client, catalog, customer_headers):
    payload = {**NEW_PRODUCT, "category_id": catalog["dates"].id}
    assert client.post("/api/products", json=payload).status_code == 401
    assert client.post("/api/products", json=payload, headers=customer_headers).status_code == 403
    pid = catalog["mamra"].id
    assert client.put(f"/api/products/{pid}", json=payload,
                      headers=customer_headers).status_code == 403
    assert client.delete(f"/api/products/{pid}", headers=customer_headers).status_code == 403


# ------------------------------------------------------------------------- categories


def test_categories_list_with_counts(client, catalog):
    cats = client.get("/api/categories").json()
    counts = {c["slug"]: c["product_count"] for c in cats}
    assert counts == {"almonds": 2, "dates": 1}


def test_admin_category_crud(client, db, admin_headers):
    r = client.post("/api/categories", json={"name": "Dried Figs", "local_name": "Anjeer"},
                    headers=admin_headers)
    assert r.status_code == 201
    cat = r.json()
    assert cat["slug"] == "dried-figs"
    dup = client.post("/api/categories", json={"name": "dried figs"}, headers=admin_headers)
    assert dup.status_code == 409

    upd = client.put(f"/api/categories/{cat['id']}", json={"name": "Figs", "slug": "figs"},
                     headers=admin_headers)
    assert upd.status_code == 200 and upd.json()["slug"] == "figs"
    assert client.delete(f"/api/categories/{cat['id']}", headers=admin_headers).status_code == 204
    assert client.get("/api/categories").json() == []


def test_category_with_products_cannot_be_deleted(client, db, admin_headers):
    category = make_category(db)
    make_product(db, category)
    r = client.delete(f"/api/categories/{category.id}", headers=admin_headers)
    assert r.status_code == 409
    assert "still contains 1 product" in r.json()["detail"]


def test_customers_cannot_manage_categories(client, customer_headers, catalog):
    assert client.post("/api/categories", json={"name": "X"}).status_code == 401
    assert client.post("/api/categories", json={"name": "X"},
                       headers=customer_headers).status_code == 403
    cid = catalog["dates"].id
    assert client.delete(f"/api/categories/{cid}", headers=customer_headers).status_code == 403


# ---------------------------------------------------------------------------- reviews


def test_reviews(client, catalog, customer_headers):
    pid = catalog["mamra"].id
    r = client.post(f"/api/products/{pid}/reviews",
                    json={"rating": 5, "title": "Lovely", "body": "Very fresh."},
                    headers=customer_headers)
    assert r.status_code == 201
    assert r.json()["is_verified_purchase"] is False  # has not bought it
    again = client.post(f"/api/products/{pid}/reviews", json={"rating": 4, "body": "Again"},
                        headers=customer_headers)
    assert again.status_code == 409
    assert client.post(f"/api/products/{pid}/reviews", json={"rating": 6, "body": "x"},
                       headers=customer_headers).status_code == 422
    detail = client.get("/api/products/mamra-almonds").json()
    assert detail["rating_average"] == 5.0 and detail["rating_count"] == 1
