# Concepts to understand

A study list, roughly in the order you meet them in this project. Each entry says what it is,
where it appears in NutriNest, and why it matters. Where a mathematical analogy helps, it is given.

## Web fundamentals

1. **Client and server.** The React app runs in the browser (client); FastAPI runs on the
   server. They only communicate through HTTP requests. *Anything in the client can be changed
   by the user*, which is why prices are calculated on the server.
2. **HTTP methods and status codes.** `GET` reads, `POST` creates, `PUT`/`PATCH` update,
   `DELETE` removes. Codes: 200 OK, 201 Created, 204 No Content, 400 bad request, 401 not signed
   in, 403 signed in but not allowed, 404 not found, 409 conflict, 422 invalid data,
   429 too many requests. Try them in the Bruno collection.
3. **JSON.** The data format of every request and response. Note that JSON numbers are binary
   floating point, which is why money travels as strings (`"2450.00"`).
4. **REST resources.** URLs name things (`/api/products/12`), methods say what to do with them.
5. **CORS and proxies.** Browsers block a page from calling another origin unless that server
   allows it. In development Vite *proxies* `/api` to FastAPI so there is only one origin.

## Backend

6. **Layered architecture.** Routes → services → models. Like factoring a proof into lemmas:
   each layer has one job and can be tested on its own. See `ARCHITECTURE.md`.
7. **Validation with schemas (Pydantic).** A schema is a *type with constraints*:
   e.g. `quantity: int, 1 ≤ quantity ≤ 100`. FastAPI rejects anything outside the domain with 422.
8. **Dependency injection** (`Depends`). A route declares what it needs (a DB session, the current
   user, an admin) and FastAPI supplies it. Reuse without repetition.
9. **Decimal vs float.** Floats are binary fractions, so 0.1 has no exact representation and
   `0.1 + 0.2 == 0.30000000000000004`. Money uses base-10 `Decimal` with fixed 2-place precision.
10. **Authentication vs authorization.** Authentication: *who are you?* (password → JWT).
    Authorization: *what may you do?* (role checks, "is this your order?").
11. **Password hashing (Argon2).** A one-way function: easy to compute, infeasible to invert.
    Each hash has a random *salt*, so equal passwords give different hashes. Argon2 is also
    deliberately slow and memory-hungry, to make guessing expensive.
12. **JWT (JSON Web Token).** A signed statement "user 7, role customer, expires at t". The
    signature is a keyed hash (HMAC); without the secret key nobody can forge or alter it.
13. **Rate limiting.** At most *n* requests per time window per client: a sliding window over
    timestamps. Slows down password guessing.

## Databases

14. **Relational model and normalisation.** Each fact stored once; tables linked by foreign keys.
    A table is a relation (a set of tuples); a join is close to a relational composition.
15. **Primary, foreign and unique keys; check constraints.** Rules the database enforces even if
    the code has a bug (e.g. `stock_quantity >= 0`).
16. **ORM (SQLAlchemy).** Python classes mapped to tables; queries written in Python and
    translated to SQL.
17. **Migrations (Alembic).** Versioned, ordered changes to the schema: `alembic upgrade head`
    applies them. Think of them as a sequence of functions applied to the schema.
18. **Transactions (ACID).** A group of changes that happen completely or not at all. Placing an
    order is one transaction (order + items + stock + cart).
19. **Row locks and race conditions.** `SELECT … FOR UPDATE` makes concurrent checkouts for the
    same item wait their turn, so stock cannot go negative. Locking rows in a fixed order prevents
    deadlocks (the same idea as ordering resources to avoid cycles in a wait-for graph).
20. **Snapshots.** Order items copy the price at purchase time: history must not change when
    the catalog does.
21. **Aggregation (`GROUP BY`, `SUM`, `COUNT`).** The admin dashboard's statistics are computed by
    the database, not by loading every order into Python.

## Frontend

22. **Components and props.** UI as functions: `view = f(state)`. React re-renders when state
    changes.
23. **State and context.** `useState` for local state; Context (Auth, Cart) for state many
    components share.
24. **Server state and caching (TanStack Query).** Data from the API is cached under a *query key*;
    changing data *invalidates* the key so it is fetched again.
25. **Routing.** The URL decides which page component shows (`router.tsx`), including guarded
    routes (`RequireAuth`).
26. **Client-side validation (Zod).** Instant feedback for the user, but never trusted by the
    server.
27. **Accessibility.** Labels on inputs, roles (`radiogroup`, `search`), keyboard use and
    contrast. The tests find elements the way a screen reader would (by label and role).

## Testing

28. **Test pyramid.** Many fast unit tests, fewer component tests, a few slow end-to-end tests.
    NutriNest: pytest (API), Vitest (components), Playwright (browser), Bruno (manual/API).
29. **Test isolation.** Tests use their own database (`nutrinest_test`) and a fresh state each
    time, so results do not depend on order. (Getting this wrong once wiped the dev database;
    see the development log.)
30. **Fakes and mocks.** The frontend tests replace the network with an in-memory fake API, so
    they are fast and deterministic, yet the real components, contexts and HTTP client run.
31. **Race conditions in tests.** Two asynchronous operations finishing in an unexpected order
    caused a real bug (the cart merge); the test made it reproducible.

## Tools and operations

32. **Environment variables and `.env`.** Configuration and secrets live outside the code;
    `.env` is git-ignored, `.env.example` is committed.
33. **Docker and Docker Compose.** PostgreSQL runs in a container with a named volume for its data.
34. **Package managers.** `uv` (Python, `pyproject.toml` + `uv.lock`) and `npm`
    (`package.json` + `package-lock.json`). Lock files pin exact versions for reproducible installs.
35. **Ports.** Each server listens on a port: 5173 (Vite), 8001 (API), 5432 (PostgreSQL).
