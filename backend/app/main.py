"""FastAPI application entry point.

Run it with:  uv run uvicorn app.main:app --reload
Interactive API docs are then at http://localhost:8000/docs
"""

import logging
from pathlib import Path

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.routes import admin, auth, cart, categories, misc, orders, products
from app.core.config import settings
from app.core.errors import register_error_handlers

logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description="REST API for the NutriNest premium dry fruit store.",
    # Hide the interactive docs in production.
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
)

# CORS: browsers block a page on one origin (localhost:5173) from calling an API on
# another (localhost:8000) unless the API explicitly allows that origin.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,  # we use Authorization headers, not cookies
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    return response


register_error_handlers(app)

api = APIRouter(prefix="/api")
for module in (misc, auth, categories, products, cart, orders, admin):
    api.include_router(module.router)
app.include_router(api)

# Serves uploaded product images, e.g. /media/uploads/abc.jpg
media_path = Path(settings.media_dir)
(media_path / "uploads").mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=media_path), name="media")

# Production: serve the built React app from the same origin, with SPA fallback.
dist_path = Path(settings.frontend_dist)
if (dist_path / "index.html").is_file():
    from fastapi import HTTPException
    from fastapi.responses import FileResponse

    @app.get("/{full_path:path}", include_in_schema=False)
    async def spa(full_path: str):
        if full_path.startswith(("api/", "media/")):
            raise HTTPException(status_code=404)
        candidate = (dist_path / full_path).resolve()
        if candidate.is_file() and dist_path.resolve() in candidate.parents:
            return FileResponse(candidate)
        return FileResponse(dist_path / "index.html")
