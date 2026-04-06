from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import declarative_base
from core.config import settings
import logging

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

async def init_db():
    """ Initialize DB testing connection. Migrations are managed outside. """
    try:
        async with engine.begin() as conn:
            # We don't auto-create all tables in production unless intended
            # await conn.run_sync(Base.metadata.create_all)
            pass
        logger.info("✅ Async Database connected via SQLAlchemy.")
    except Exception as e:
        logger.error(f"❌ Database connection failed: {e}")
        raise e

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
