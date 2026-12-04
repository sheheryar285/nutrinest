from app.models import User, UserRole
from tests.conftest import auth_header, make_user

VALID = {
    "full_name": "Ayesha Khan",
    "email": "Ayesha@Example.com",
    "phone": "0300-1234567",
    "password": "Secret123",
}


def test_register_creates_customer_and_returns_token(client, db):
    r = client.post("/api/auth/register", json=VALID)
    assert r.status_code == 201
    body = r.json()
    assert body["access_token"]
    assert body["user"]["email"] == "ayesha@example.com"  # normalised to lower case
    assert body["user"]["phone"] == "+923001234567"  # normalised phone
    assert body["user"]["role"] == "customer"
    assert "hashed_password" not in body["user"]

    user = db.query(User).one()
    assert user.hashed_password != "Secret123"  # stored hashed, never in plain text
    assert user.hashed_password.startswith("$argon2")


def test_register_cannot_create_an_admin(client):
    r = client.post("/api/auth/register", json={**VALID, "role": "admin"})
    assert r.status_code == 201
    assert r.json()["user"]["role"] == "customer"


def test_register_duplicate_email_is_rejected(client):
    client.post("/api/auth/register", json=VALID)
    r = client.post("/api/auth/register", json={**VALID, "email": "AYESHA@example.com"})
    assert r.status_code == 409


def test_register_validates_input(client):
    assert client.post("/api/auth/register", json={**VALID, "password": "short1"}).status_code == 422
    assert client.post("/api/auth/register", json={**VALID, "password": "nodigits!"}).status_code == 422
    assert client.post("/api/auth/register", json={**VALID, "email": "not-an-email"}).status_code == 422
    assert client.post("/api/auth/register", json={**VALID, "phone": "12345"}).status_code == 422
    assert client.post("/api/auth/register", json={**VALID, "full_name": "   "}).status_code == 422


def test_login_success_and_me(client, db):
    make_user(db, email="ali@example.com", password="Passw0rd!")
    r = client.post("/api/auth/login", json={"email": "ALI@example.com", "password": "Passw0rd!"})
    assert r.status_code == 200
    token = r.json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "ali@example.com"


def test_login_wrong_password_and_unknown_email_look_the_same(client, db):
    make_user(db, email="ali@example.com")
    wrong = client.post("/api/auth/login", json={"email": "ali@example.com", "password": "nope"})
    unknown = client.post("/api/auth/login", json={"email": "who@example.com", "password": "nope"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_disabled_account_cannot_log_in_or_use_token(client, db):
    user = make_user(db, email="ali@example.com", password="Passw0rd!")
    headers = auth_header(user)
    user.is_active = False
    db.commit()
    r = client.post("/api/auth/login", json={"email": "ali@example.com", "password": "Passw0rd!"})
    assert r.status_code == 403
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_me_requires_valid_token(client):
    assert client.get("/api/auth/me").status_code == 401
    bad = {"Authorization": "Bearer not.a.token"}
    assert client.get("/api/auth/me", headers=bad).status_code == 401


def test_login_is_rate_limited(client, db):
    make_user(db, email="ali@example.com")
    codes = [
        client.post("/api/auth/login", json={"email": "ali@example.com", "password": "x"}).status_code
        for _ in range(12)
    ]
    assert codes[:10] == [401] * 10
    assert codes[-1] == 429


def test_update_profile_and_change_password(client, customer, customer_headers):
    r = client.put("/api/auth/me", json={"full_name": "New Name", "phone": "03211234567"},
                   headers=customer_headers)
    assert r.status_code == 200 and r.json()["full_name"] == "New Name"

    bad = client.post("/api/auth/change-password",
                      json={"current_password": "wrong", "new_password": "Another123"},
                      headers=customer_headers)
    assert bad.status_code == 400
    ok = client.post("/api/auth/change-password",
                     json={"current_password": "Passw0rd!", "new_password": "Another123"},
                     headers=customer_headers)
    assert ok.status_code == 204
    login = client.post("/api/auth/login",
                        json={"email": customer.email, "password": "Another123"})
    assert login.status_code == 200


def test_addresses_are_private(client, db, customer_headers):
    address = {"full_name": "A K", "phone": "03001234567", "address": "House 1, Street 2",
               "city": "Lahore", "postal_code": "54000"}
    r = client.post("/api/auth/me/addresses", json=address, headers=customer_headers)
    assert r.status_code == 201
    assert r.json()["is_default"] is True  # first address becomes the default
    address_id = r.json()["id"]

    other = auth_header(make_user(db, email="other@example.com"))
    assert client.get("/api/auth/me/addresses", headers=other).json() == []
    assert client.delete(f"/api/auth/me/addresses/{address_id}", headers=other).status_code == 404
    assert client.delete(f"/api/auth/me/addresses/{address_id}",
                         headers=customer_headers).status_code == 204


def test_admin_role_is_reported(client, admin_headers):
    assert client.get("/api/auth/me", headers=admin_headers).json()["role"] == UserRole.ADMIN.value
