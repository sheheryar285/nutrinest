# NutriNest architecture

NutriNest is three programs that talk to each other:

```
 Browser (React app)                 FastAPI backend                   PostgreSQL
 ───────────────────   HTTP/JSON    ─────────────────   SQL (psycopg)  ──────────
 pages, components   ───────────►   routes  (api/)     ─────────────►  13 tables
 React Query cache   ◄───────────   services (rules)   ◄─────────────  (Alembic
 Auth & Cart context   /api/...     models (SQLAlchemy)                 migrations)
```

In development, Vite serves the React app on **:5173** and forwards every `/api/...` request to
FastAPI on **:8001** (see `frontend/vite.config.ts`). The browser therefore only ever talks to one
origin, which avoids CORS problems while developing. PostgreSQL runs in Docker on **:5432**.

## Backend layers (`backend/app/`)

Each request passes through the same layers, from outside to inside:

| Layer | Folder | Job |
|---|---|---|
| Routes | `api/routes/` | Read the HTTP request, check who is calling, call a service, return JSON. No business rules. |
| Dependencies | `api/deps.py` | `DbSession` (one DB session per request), `CurrentUser` (decodes the JWT), `require_admin`. |
| Schemas | `schemas/` | Pydantic models: what a request **may** contain and what a response **will** contain. Validation lives here. |
| Services | `services/` | The rules: pricing a cart, placing an order, moving an order through its statuses, coupons, dashboard maths. |
| Models | `models/` | SQLAlchemy classes = database tables and relationships. |
| Core | `core/` | Settings from `.env`, password hashing, JWT, rate limiting, error handling. |

### The data model

`users`, `addresses`, `categories`, `products`, `product_images`, `product_variants`,
`cart_items`, `orders`, `order_items`, `inventory_movements`, `reviews`, `coupons`,
`newsletter_subscribers`.

* A **product** (e.g. Mamra Almonds) has several **variants** (250 g, 500 g, 1 kg). Price and stock
  live on the variant, because that is what a customer actually buys.
* Money is stored as `NUMERIC(10,2)` and handled as Python `Decimal`, never `float`
  (0.1 + 0.2 ≠ 0.3 in floating point). The API sends money as strings such as `"2450.00"`.
* An **order item** copies the product name, size, SKU and unit price at the moment of purchase
  (a *snapshot*). Changing a price tomorrow does not change yesterday's receipt.
* Every stock change writes an **inventory movement** row (sale, cancellation, restock, adjustment),
  so stock levels can always be explained.

## Data flow: placing an order

1. The browser sends `POST /api/orders` with **only** delivery details, the payment method and an
   optional coupon code. It sends no items, prices or totals (`schemas/order.py: OrderCreate`).
2. `order_service.place_order` reads the customer's cart **from the database**.
3. It locks the stock rows it will change (`SELECT … FOR UPDATE`, in a fixed order to avoid
   deadlocks), so two customers cannot both buy the last pack.
4. It prices every line from the current `product_variants.price`, applies the coupon rules, adds
   delivery (Rs 250, free from Rs 5,000) and computes the total, all in `Decimal`.
5. In **one transaction** it inserts the order and its items, decrements stock, writes inventory
   movements, counts the coupon use and empties the cart. If any step fails, nothing is saved.
6. The response is the saved order; the React app clears its cached cart and shows the
   confirmation page.

Cash on Delivery is the only working payment method. The "online payment" option is a labelled
placeholder (`services/payments/`): the API refuses it until a real provider is configured, and
nothing is ever charged or simulated.

## Data flow: the cart

* **Guests:** the browser keeps only `{variant_id, quantity}` pairs in `localStorage`
  (`nn_guest_cart`) and asks `POST /api/cart/preview` to price them. Even guests see server prices.
* **Signed-in customers:** the cart lives in the `cart_items` table; every change is an API call
  that answers with the freshly priced cart.
* **On sign-in** the guest items are merged into the account cart (`POST /api/cart/merge`).

## Frontend structure (`frontend/src/`)

| Folder | Contents |
|---|---|
| `pages/`, `pages/account/` | One component per screen (home, shop, product, cart, checkout, account). |
| `admin/` | The admin dashboard and management screens. |
| `components/` | Reusable pieces: product card, variant selector, cart line, header, footer, form fields. |
| `context/` | `AuthContext` (who is signed in), `CartContext` (guest + server cart), `ToastContext`. |
| `services/` | One function per API endpoint. Pages never build URLs themselves. |
| `lib/` | The axios client (`api.ts`), formatting (PKR, dates), Zod form validation. |
| `test/` | Test helpers (a fake API server, fixtures) and the component tests. |

Server data is fetched and cached with **TanStack Query**. Forms are checked in the browser with
**Zod** for instant feedback, and checked again by the API, which is the real gatekeeper.

## Security measures

* Passwords hashed with **Argon2** (`pwdlib`); never returned by the API.
* Sign-in issues a signed **JWT** (expires after 24 h by default). The browser keeps it in
  `localStorage` and sends it as `Authorization: Bearer …`.
* **Role-based access:** every `/api/admin/*` route depends on `require_admin`; customers get 403.
  Customers can only read their own orders and addresses.
* **Server-side pricing** everywhere: carts and orders are priced from the database; extra fields
  such as `price` or `total_amount` in a request are ignored.
* **Rate limiting** on sign-in and registration (in-memory, per IP).
* Login takes the same time whether or not the email exists (dummy hash check), and the error
  message does not reveal which part was wrong.
* **CORS** allows only the origins listed in `CORS_ORIGINS`.
* Errors are returned as `{ "detail": "…" }` without stack traces; unexpected errors are logged on
  the server and shown to users as a generic message.
* Image uploads (admin only, max 5 MB) are checked by opening them with Pillow (not by trusting the
  file name or Content-Type) and saved under a random file name.
* Secrets live in `.env` files, which are git-ignored. `.env.example` documents them.
