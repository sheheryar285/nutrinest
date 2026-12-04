# Development log

A phase-by-phase record of how NutriNest was built, including the mistakes. All work so far
was on a local machine (macOS). Nothing has been deployed or published.

## Phase 0: Environment

* PostgreSQL 17 runs in Docker (`docker-compose.yml`, container `nutrinest-db`). An init script
  (`database/init/01-create-test-db.sql`) also creates a separate `nutrinest_test` database so
  the automated tests never need the development data.
* Python 3.14 is managed by **uv** (`backend/.venv`).
* Node.js was not installed, so a standalone Node build was unpacked into `~/.local/node`
  (user folder only, no system-wide change). Use `export PATH=~/.local/node/bin:$PATH`.
* Port **8000** was already used by another project on this machine, so the API runs on **8001**.

## Phase 1: Database design and migrations

* 13 normalised tables (see `ARCHITECTURE.md`). Price and stock sit on product *variants*.
* Money columns are `NUMERIC(10,2)`; Python uses `Decimal`.
* Order items keep snapshots of name, size, SKU and price.
* Check constraints in the database (e.g. stock ≥ 0, quantity > 0) back up the API's validation.
* One Alembic migration creates everything: `backend/alembic/versions/20261203_0001_initial_schema.py`.

## Phase 2: Backend API

* Routes for catalog, auth/account, cart, checkout/orders and admin (54 endpoints, listed at
  http://localhost:8001/docs).
* Business rules live in `services/`: cart pricing, the transactional `place_order` with row
  locks, the order status machine (pending → confirmed → processing → shipped → delivered;
  cancellation restores stock), coupons, and dashboard statistics computed with SQL.
* Security: Argon2 hashing, JWT, admin-only routes, rate limiting, CORS, uniform error format.

## Phase 3: Seed data and images

* `python -m app.database.seed` loads 10 categories, 25 products with 62 package sizes, demo
  customers, 18 sample reviews (clearly labelled as samples), 2 coupons and 38 demo orders spread
  over the last 30 days, so the dashboard has something to show.
* Product photos were taken from Unsplash, resized and converted to WebP (`IMAGE_CREDITS.md`).
* **Fix:** demo orders are back-dated after creation, but their order numbers kept *today's*
  date (`NN-261204-…` on an October order). The seed script now rewrites the number to match
  the back-dated day. The current development database still has the old numbers; they will be
  corrected the next time the database is re-seeded with `--reset`.

## Phase 4: Storefront

* Homepage with 14 sections, shop page with filters/sort/pagination, product page with package
  sizes, cart drawer and cart page, checkout, order confirmation, account area.
* Guest carts are priced by the server; carts are merged on sign-in.

## Phase 5: Admin dashboard

* Dashboard with real figures and charts (revenue for the last 30 days, sales by category,
  orders by status, top products, recent orders), plus management screens for orders, products,
  categories, inventory, customers and coupons.

## Phase 6: Visual QA

* A Playwright screenshot script (`frontend/scripts/screenshots.mjs`) captured every main page at
  desktop and mobile widths and reported console errors (none on the final pass).

## Phase 7: Automated tests

* **Backend:** 65 pytest tests across auth, catalog, cart, orders and admin (71 test cases with
  parameters), run against the separate `nutrinest_test` database.
* **Incident:** an early version of the test setup pointed at the development database and wiped
  it. Only generated demo data was lost; it was restored by re-running the seed script. The test
  configuration now always uses `TEST_DATABASE_URL`.
* **Frontend:** 39 Vitest tests. They render the real app with a fake in-memory API
  (`src/test/mockApi.ts`) that records every request, so they can check *what the browser sends*
  (for example, that an order request contains no prices).
* The frontend tests found **two real bugs**, both now fixed:
  1. After signing in, the cart could show 0 items: the guest-cart merge and a cart refetch
     raced, and the older answer overwrote the merged cart (`CartContext.tsx`).
  2. An admin signing in was sent to the shop homepage instead of the dashboard, because the
     sign-in page redirected itself before the intended navigation happened (`AuthPages.tsx`).
* **End-to-end:** 2 Playwright tests drive a real browser through the whole stack: search → product
  → size → cart → sign up → checkout validation → Cash on Delivery order → order in the account;
  and the admin access checks. Each run registers a new `e2e.shopper.<timestamp>@example.com`
  customer and places one order in the **development** database (the seeded demo accounts are
  not changed).
* **API collection:** a Bruno collection (`bruno/`) with 39 requests documents and checks the
  API, including tampering attempts (fake prices and totals are ignored).
