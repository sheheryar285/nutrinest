# NutriNest: premium dry fruits, delivered across Pakistan

A full-stack e-commerce store for dry fruits and nuts: a customer storefront (browse, filter,
choose package sizes, cart, Cash on Delivery checkout, account and order history) and an admin
dashboard (live sales figures, orders, products, inventory, customers, coupons).

> **Demo store.** Products, prices, reviews and orders in the seed data are sample data.
> No real payments are taken: Cash on Delivery is the only working method, and the online
> payment option is a clearly labelled placeholder.

| Part | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, React Router, Zod, Recharts |
| Backend | FastAPI, SQLAlchemy 2, Pydantic 2, Alembic, Argon2 (pwdlib), PyJWT |
| Database | PostgreSQL 17 (Docker Compose) |
| Tests | pytest, Vitest + Testing Library, Playwright, Bruno |

Documentation: [architecture & data flow](docs/ARCHITECTURE.md) · [system design](docs/SYSTEM_DESIGN.md) ·
[development log](docs/DEVELOPMENT_LOG.md) · [concepts to learn](docs/CONCEPTS.md) ·
[image credits](docs/IMAGE_CREDITS.md)

## Ports

| Service | URL |
|---|---|
| Storefront (Vite) | http://localhost:5173 |
| Admin dashboard | http://localhost:5173/admin |
| API (FastAPI) | http://localhost:8001/api, interactive docs at http://localhost:8001/docs |
| PostgreSQL | localhost:5432 (databases `nutrinest` and `nutrinest_test`) |

The API uses **8001** rather than the usual 8000, which was already taken on the development
machine. To use another port, change the `--port` below and set `VITE_API_PROXY_TARGET` for Vite.

## Requirements

* Docker Desktop (for PostgreSQL)
* Python 3.12+ and [uv](https://docs.astral.sh/uv/)
* Node.js 20.19+ or 22.12+ and npm

## Install and run

```bash
# 1. Configuration: copy the examples, then change JWT_SECRET_KEY and the passwords.
cp .env.example .env
cp .env.example backend/.env
python3 -c "import secrets; print(secrets.token_urlsafe(48))"   # paste as JWT_SECRET_KEY

# 2. Database
docker compose up -d db

# 3. Backend
cd backend
uv sync                                   # creates backend/.venv and installs dependencies
uv run alembic upgrade head               # creates the tables
uv run python -m app.database.seed        # loads the demo catalog, customers and orders
uv run uvicorn app.main:app --reload --port 8001

# 4. Frontend (new terminal)
cd frontend
npm install
npm run dev                               # http://localhost:5173
```

`python -m app.database.seed --reset` wipes **all** data in the development database and
re-seeds it. `--no-orders` skips the demo orders.

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@nutrinest.pk | Admin@12345 |
| Customer | ayesha.khan@example.com (and other `@example.com` customers) | Customer@123 |

These are demo credentials from `.env.example` and the seed script. Change them before using
the code anywhere public.

## Tests

```bash
# Backend: uses the separate nutrinest_test database (never the dev data)
cd backend
uv run pytest
uv run ruff check .

# Frontend: component tests with a fake API, type check, lint
cd frontend
npm test
npm run typecheck
npm run lint

# End-to-end: needs the database, API (:8001) and Vite (:5173) running
npx playwright install chromium   # first time only
npm run test:e2e
```

The end-to-end tests register a new `e2e.shopper.<timestamp>@example.com` customer and place
one Cash on Delivery order in the **development** database on every run.

**API collection:** open the `bruno/` folder in [Bruno](https://www.usebruno.com/), select the
*Local* environment and run the collection (or a single request). It registers its own
throwaway customer, places one order and has the admin confirm it.

### Latest results (run on 3 Dec 2026)

| Suite | Result |
|---|---|
| Backend pytest | 71 passed |
| Backend ruff | All checks passed |
| Frontend Vitest | 39 passed (4 files) |
| Frontend `tsc -b` | No errors |
| Frontend oxlint | 0 errors; 18 style warnings (mostly `set-state-in-effect`) |
| Playwright E2E | 2 passed |
| Bruno collection | All 39 requests returned the expected status codes when replayed with a Python script; the collection's own JavaScript test blocks have not yet been run in Bruno itself |

## Project layout

```
backend/            FastAPI app (app/), Alembic migrations, pytest tests
frontend/           React app (src/), Playwright tests (e2e/), helper scripts
bruno/              Bruno API collection and Local environment
database/init/      SQL run when the Postgres container is first created
docs/               Architecture, development log, concepts, image credits
docker-compose.yml  PostgreSQL service
.env.example        Every setting, with safe placeholder values
```

## Known limitations

* **Payments:** only Cash on Delivery works. Online payment is a placeholder that the API
  refuses until a real provider is integrated (`backend/app/services/payments/`).
* **Emails and SMS:** none are sent (order confirmations, password reset, newsletter). The
  newsletter only stores addresses. There is no password-reset flow.
* **Token storage:** the JWT is kept in `localStorage`, which is simple but readable by any
  script on the page. A production build should use an HttpOnly cookie and a strict
  Content-Security-Policy.
* **Rate limiting** is in-memory per process; with several server processes it should move to
  Redis or the reverse proxy.
* **Uploads** are stored on the local disk (`backend/media/uploads`), not object storage.
* **Search** is a simple case-insensitive substring match on product name, short description and category, not full-text search.
* **Delivery fee** is a flat Rs 250 (free from Rs 5,000), not calculated per city or weight.
* **Production deployment** (HTTPS, a production web server, backups, monitoring) is not set
  up; this has only been run locally.
* **Demo data:** the development database was seeded before a fix to demo order numbers, so
  older demo orders show a number dated on the seeding day. Re-seeding with `--reset` fixes
  that. The test runs have also added a few test customers and orders.
* **Bundle size:** the production build is one JavaScript bundle (Vite warns it is over 500 kB)
  because the admin screens and chart library are not yet split out with lazy-loaded routes.
* Product photos are illustrative stock photos (Unsplash), not the actual products.
