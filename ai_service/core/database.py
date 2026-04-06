from __future__ import annotations

import logging

from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import declarative_base

from core.config import settings

logger = logging.getLogger(__name__)

# ----------------------------------------------------
# SQLAlchemy Async Engine Construction
# ----------------------------------------------------
engine = create_async_engine(
    settings.async_database_url,
    echo=settings.APP_ENV == "development",
    pool_size=10, 
    max_overflow=20,
    pool_pre_ping=True
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False
)

Base = declarative_base()

async def create_tables() -> None:
    """
    Idempotently create all ORM-mapped tables that don't yet exist.

    Call this during lifespan startup for development convenience.
    In production, prefer Alembic migrations instead.
    """
    # Import models so their metadata is registered before create_all
    import infrastructure.models  # noqa: F401  (side-effect import)

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("✅ ORM tables ensured (create_all).")


async def init_db() -> None:
    """Verify DB connectivity and auto-create tables in development."""
    try:
        await create_tables()
        logger.info("✅ Async Database connected via SQLAlchemy.")
    except Exception as exc:
        logger.error("❌ Database connection failed: %s", exc)
        raise

async def get_db_session():
    """
    Dependency to provide database sessions to endpoints.
    Uses async generator to cleanly yield and close sessions automatically.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
