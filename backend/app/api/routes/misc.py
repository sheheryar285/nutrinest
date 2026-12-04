from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import func, select

from app.api.deps import DbSession
from app.core.config import settings
from app.core.rate_limit import RateLimiter
from app.models import NewsletterSubscriber
from app.schemas.admin import NewsletterIn
from app.schemas.common import Message

router = APIRouter(tags=["Store"])

newsletter_limiter = RateLimiter(max_requests=5, window_seconds=600)


@router.get("/health")
def health(db: DbSession) -> dict:
    """Confirms the API is running AND can reach PostgreSQL."""
    db.execute(select(1))
    return {"status": "ok", "database": "ok"}


@router.get("/store/config")
def store_config() -> dict:
    """Public store rules the frontend displays (the server still enforces them)."""
    return {
        "currency": "PKR",
        "shipping_fee": str(settings.shipping_fee),
        "free_shipping_threshold": str(settings.free_shipping_threshold),
        "max_quantity_per_item": settings.max_quantity_per_item,
    }


@router.post(
    "/newsletter/subscribe",
    response_model=Message,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(newsletter_limiter.dependency)],
)
def subscribe(data: NewsletterIn, db: DbSession, response: Response) -> Message:
    email = str(data.email).lower()
    existing = db.scalar(
        select(NewsletterSubscriber).where(func.lower(NewsletterSubscriber.email) == email)
    )
    if existing:
        existing.is_active = True
        db.commit()
        response.status_code = status.HTTP_200_OK
        return Message(detail="You're already subscribed. Thank you!")
    db.add(NewsletterSubscriber(email=email))
    db.commit()
    return Message(detail="Thank you for subscribing!")
