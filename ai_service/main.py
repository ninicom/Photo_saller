import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from core.database import init_db
from ml.model_manager import model_manager
from api.routes import router
from services.redis_worker import listen_redis_queue
from api.schemas import BaseAPIResponse

# Setup Logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - [%(levelname)s] - %(name)s - %(message)s")
logger = logging.getLogger(__name__)

# ----------------------------------------------------
# Lifespan Events (Startup / Shutdown)
# ----------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- Startup ---
    logger.info("🚀 AI Service starting up...")
    
    # 1. Initialize DB Connection (non-fatal: service still starts even if DB is slow)
    try:
        await init_db()
    except Exception as e:
        logger.warning(f"⚠️  DB init failed (will retry on request): {e}")
    
    # 2. Load heavy ML Models into Memory Singleton in the background
    async def background_load_models():
        try:
            await asyncio.to_thread(model_manager.load_models)
            logger.info("✅ ML models loaded successfully.")
        except Exception as e:
            logger.warning(f"⚠️  Could not load ML models (non-fatal): {e}")

    model_loading_task = asyncio.create_task(background_load_models())
    
    # 3. Start Redis Background Worker
    try:
        redis_listener_task = asyncio.create_task(listen_redis_queue("ai_category_tasks"))
        logger.info("✅ Redis AI task consumer started.")
    except Exception as e:
        logger.warning(f"⚠️  Redis worker failed to start: {e}")
        redis_listener_task = None
    
    yield
    
    # --- Shutdown ---
    logger.info("🛑 AI Service shutting down...")
    if redis_listener_task:
        redis_listener_task.cancel()
    
# ----------------------------------------------------
# FastAPI Application & OpenAPI Setup
# ----------------------------------------------------
app = FastAPI(
    title="Photo Marketplace AI Engine",
    description="Microservice handling ML Vision and Content Generation asynchronously via Redis and APIRouter.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Should be tighter in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Map API Routes
app.include_router(router, prefix="/api/v1")

# ── Root-level health check (used by Docker healthcheck & Nginx) ──
@app.get("/health", tags=["System"])
async def health():
    return {"status": "ok", "service": "photo_marketplace_ai"}

@app.get("/", tags=["System"])
async def root():
    return {"message": "Photo Marketplace AI Service is running. Visit /docs for API reference."}

# Global Exception Handler formatting consistent responses
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled Exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content=BaseAPIResponse(
            data=None,
            meta=None,
            errors=[{"code": "INTERNAL_ERROR", "message": "An unexpected AI processing error occurred"}]
        ).model_dump()
    )
