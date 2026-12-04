# NutriNest system design

## Goals and scope
Storefront and admin dashboard for a Pakistani dry-fruit shop. Cash on Delivery only.
Expected load is small (hundreds of daily visitors), so the design favours simplicity over scale.

## Components
```
Browser ──HTTPS──► Railway edge ──► nutrinest service (one container)
                                      ├─ FastAPI  /api/*, /media/*
                                      └─ built React app (all other paths, SPA fallback)
                                              │ private network, SQL
                                              ▼
                                         Postgres (Railway template, volume + backups)
```
* One container serves the API and the static React build, so the browser sees a single origin
  and no CORS setup is needed.
* Startup runs `alembic upgrade head`, then the seed script (a no-op when data already exists).

## Key decisions
| Decision | Why | Trade-off |
|---|---|---|
| Modular monolith (routes, services, models) | Small team, one deploy | Scales only vertically until split |
| PostgreSQL, `NUMERIC(10,2)` money | Transactions and exact arithmetic | Single primary |
| Order placed in one transaction with `SELECT … FOR UPDATE` on stock rows | No overselling | Row contention on hot products |
| Prices read server-side; order items snapshot name and price | Client cannot tamper; receipts stay stable | Some duplicated data |
| Stateless JWT auth (Argon2 password hashes) | Horizontal scaling without session store | No server-side revocation before expiry |
| In-process login rate limit | No extra infrastructure | Per instance, not shared across replicas |

## Scaling path
1. Add replicas: the app is stateless, but move the login rate limit to Redis first.
2. Move product images (`/media/uploads`) to object storage; the container disk is ephemeral
   unless a volume is attached.
3. Add Postgres read replicas or caching for catalog reads if the read ratio grows.
4. Put a CDN in front of static assets and images.

## Failure modes
* Database down: API returns 5xx; the healthcheck fails and Railway restarts the service.
* Bad migration: the container fails at start and the previous deployment keeps serving.
* Payment gateway (future): must be called outside the order transaction and reconciled by webhook.

## Configuration
`DATABASE_URL` (reference to the Postgres service), `JWT_SECRET_KEY` (random, per environment),
`ENVIRONMENT=production`, `SEED_ADMIN_PASSWORD`. See `.env.example`.
