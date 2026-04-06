"""
Photo Marketplace AI Engine – FastAPI entrypoint.

Lifespan order
--------------
1. PostgreSQL tables auto-created (create_all).
2. ML models loaded in a background task (non-blocking startup).
3. Redis consumer task started.
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from fastapi.responses import JSONResponse

from api.routes import router
from api.schemas import BaseAPIResponse
from core.database import init_db
from ml.model_manager import model_manager
from services.redis_worker import listen_redis_queue

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - [%(levelname)s] - %(name)s - %(message)s",
)
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Tag metadata shown in Swagger UI sidebar
# ---------------------------------------------------------------------------
OPENAPI_TAGS: list[dict] = [
    {
        "name": "System",
        "description": "🩺 **Liveness & readiness probes.** Used by Docker HEALTHCHECK and Nginx upstream checks.",
    },
    {
        "name": "Upload",
        "description": (
            "📸 **Upload an image and receive AI-generated tags.**\n\n"
            "The endpoint accepts `multipart/form-data` with two fields:\n"
            "- `file` — the image binary (JPEG / PNG / WebP / GIF / BMP / TIFF)\n"
            "- `user_id` — an opaque string identifying the uploader\n\n"
            "**Processing pipeline:**\n"
            "1. Content-type validation\n"
            "2. Async file save to `./static/uploads/`\n"
            "3. CLIP zero-shot cosine-similarity against 100 pre-computed tag embeddings\n"
            "4. Top-5 tags committed to PostgreSQL `media` table\n"
            "5. Structured JSON response returned"
        ),
    },
    {
        "name": "Generation",
        "description": (
            "🎨 **AI image generation endpoints.** "
            "Currently returns a queued job stub. "
            "StableDiffusion integration is planned."
        ),
    },
]

# ---------------------------------------------------------------------------
# Lifespan – startup / shutdown
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("🚀 AI Service starting up…")

    # 1. Ensure PostgreSQL tables exist
    try:
        await init_db()
    except Exception as exc:
        logger.warning("⚠️  DB init failed (will retry on request): %s", exc)

    # 2. Load ML models in the background so the service responds to /health immediately
    async def _background_load_models() -> None:
        try:
            await asyncio.to_thread(model_manager.load_models)
            logger.info("✅ All ML models loaded.")
        except Exception as exc:
            logger.warning("⚠️  ML model loading failed (non-fatal): %s", exc)

    asyncio.create_task(_background_load_models())

    # 3. Redis consumer
    redis_listener_task = None
    try:
        redis_listener_task = asyncio.create_task(
            listen_redis_queue("ai_category_tasks")
        )
        logger.info("✅ Redis AI task consumer started.")
    except Exception as exc:
        logger.warning("⚠️  Redis worker failed to start: %s", exc)

    yield  # ── service running ──

    logger.info("🛑 AI Service shutting down…")
    if redis_listener_task:
        redis_listener_task.cancel()


# ---------------------------------------------------------------------------
# FastAPI application
# ---------------------------------------------------------------------------
app = FastAPI(
    title="Photo Marketplace AI Engine",
    description=(
        "## Overview\n"
        "Production-grade ML microservice powering the Photo Marketplace platform.\n\n"
        "### Capabilities\n"
        "| Feature | Status |\n"
        "|---|---|\n"
        "| 🏷️ CLIP Zero-Shot Image Tagging | **Live** |\n"
        "| 💬 Image Captioning (vit-gpt2) | Live (async pipeline) |\n"
        "| 🎨 AI Image Generation | Placeholder |\n"
        "| 🔁 Redis Async Task Queue | Live |\n\n"
        "### How to test in this UI\n"
        "1. Expand an endpoint below.\n"
        "2. Click **▶ Try it out**.\n"
        "3. Fill in the fields and click **Execute**.\n"
        "4. Inspect the live `curl` command, request URL, and response body.\n\n"
        "> **Tip:** Start with `GET /api/v1/health` to verify connectivity, "
        "then upload an image via `POST /api/v1/upload/image`."
    ),
    version="1.0.0",
    openapi_tags=OPENAPI_TAGS,
    lifespan=lifespan,
    # Swagger UI at /docs, ReDoc at /redoc
    docs_url="/docs",
    redoc_url="/redoc",
    contact={
        "name": "Photo Marketplace Engineering",
        "email": "ai-team@photo-marketplace.io",
    },
    license_info={
        "name": "MIT",
        "url": "https://opensource.org/licenses/MIT",
    },
)

# ---------------------------------------------------------------------------
# Swagger UI init parameters (injected via custom openapi())
# ---------------------------------------------------------------------------
def custom_openapi() -> dict:
    """
    Extend the default OpenAPI schema with Swagger UI display options
    that make manual in-docs testing easier.
    """
    if app.openapi_schema:
        return app.openapi_schema

    schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
        tags=OPENAPI_TAGS,
    )

    # Swagger UI configuration – passed through x-tagGroups / info extensions
    schema.setdefault("x-swagger-ui-config", {}).update(
        {
            "tryItOutEnabled": True,          # expand "Try it out" by default
            "persistAuthorization": True,     # keep auth tokens across page refresh
            "displayRequestDuration": True,   # show request latency in ms
            "filter": True,                   # show search/filter bar
            "syntaxHighlight": {"theme": "monokai"},
            "defaultModelsExpandDepth": 3,    # expand schema models fully
            "defaultModelExpandDepth": 3,
            "docExpansion": "list",           # "list" | "full" | "none"
            "showExtensions": True,
            "showCommonExtensions": True,
        }
    )

    app.openapi_schema = schema
    return schema


app.openapi = custom_openapi  # type: ignore[method-assign]

# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],   # tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
app.include_router(router, prefix="/api/v1")


# ---------------------------------------------------------------------------
# Root-level endpoints (Docker HEALTHCHECK + home redirect)
# ---------------------------------------------------------------------------
@app.get(
    "/health",
    tags=["System"],
    summary="Root liveness probe",
    response_description="Service is alive",
    responses={
        200: {
            "description": "Service is alive",
            "content": {
                "application/json": {
                    "example": {"status": "ok", "service": "photo_marketplace_ai"}
                }
            },
        }
    },
)
async def health():
    return {"status": "ok", "service": "photo_marketplace_ai"}


@app.get(
    "/",
    tags=["System"],
    summary="API entry point",
    include_in_schema=False,  # hide from docs – just a convenience redirect hint
)
async def root():
    return {
        "message": "Photo Marketplace AI Service is running.",
        "docs": "/docs",
        "redoc": "/redoc",
        "health": "/health",
    }


# ---------------------------------------------------------------------------
# Global exception handler
# ---------------------------------------------------------------------------
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error("Unhandled Exception on %s: %s", request.url, exc, exc_info=True)
    return JSONResponse(
        status_code=500,
        content=BaseAPIResponse(
            data=None,
            meta=None,
            errors=[{"code": "INTERNAL_ERROR", "message": "An unexpected AI processing error occurred"}],
        ).model_dump(),
    )
