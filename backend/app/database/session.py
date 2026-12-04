"""Database connection.

- `engine` holds a pool of connections to PostgreSQL.
- `SessionLocal()` creates a Session: a unit of work that tracks the objects you
  load or add and writes them to the database when you call `commit()`.
- `get_db` is a FastAPI dependency: each HTTP request gets its own session,
  which is always closed afterwards (and rolled back if it was not committed).
"""

from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
