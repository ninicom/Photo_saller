"""
API Route Definitions for the Photo Marketplace AI Service.

Endpoints
---------
GET  /health          – Liveness probe.
POST /generate/image  – Placeholder for Stable Diffusion image generation.
POST /upload/image    – Zero-shot CLIP tagging with SQLAlchemy persistence.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from pathlib import Path

import aiofiles
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.schemas import BaseAPIResponse, GenerationRequest, UploadImageData
from core.database import get_db_session
from infrastructure.models import Media
from ml.clip_tagger import clip_tagger

logger = logging.getLogger(__name__)

router = APIRouter()

# Directory where uploaded originals are persisted locally
UPLOAD_DIR = Path("./static/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# ──────────────────────────────────────────────────────────────────────────────
# Health
# ──────────────────────────────────────────────────────────────────────────────

@router.get(
    "/health",
    response_model=BaseAPIResponse,
    summary="Health Check Endpoint",
    description="Returns HTTP 200 when the FastAPI instance is responsive. Use this for Docker HEALTHCHECK and load-balancer probes.",
    tags=["System"],
    responses={
        200: {
            "description": "Service is alive and accepting requests.",
            "content": {
                "application/json": {
                    "example": {
                        "data": {"status": "ok", "service": "photo_marketplace_ai"},
                        "meta": None,
                        "errors": None,
                    }
                }
            },
        }
    },
)
async def health_check() -> BaseAPIResponse:
    return BaseAPIResponse(
        data={"status": "ok", "service": "photo_marketplace_ai"},
        meta=None,
        errors=None,
    )


# ──────────────────────────────────────────────────────────────────────────────
# Image Generation (placeholder)
# ──────────────────────────────────────────────────────────────────────────────

@router.post(
    "/generate/image",
    response_model=BaseAPIResponse,
    summary="Generate AI Image",
    description=(
        "Queues a text-to-image generation job. Supply a descriptive `prompt` and optional dimensions. "
        "*StableDiffusion integration is planned - currently returns a stub response.*"
    ),
    tags=["Generation"],
    responses={
        200: {
            "description": "Job queued successfully.",
            "content": {
                "application/json": {
                    "example": {
                        "data": {
                            "job_status": "queued",
                            "prompt": "A dramatic sunset over misty mountains",
                            "dimensions": "768x512",
                        },
                        "meta": None,
                        "errors": None,
                    }
                }
            },
        },
        400: {
            "description": "Prompt contains forbidden content.",
            "content": {
                "application/json": {
                    "example": {"detail": "Unacceptable prompt content"}
                }
            },
        },
    },
)
async def generate_image_api(
    request: GenerationRequest,
    db: AsyncSession = Depends(get_db_session),
) -> BaseAPIResponse:
    if request.prompt.lower() in ["error", "bad"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unacceptable prompt content",
        )

    return BaseAPIResponse(
        data={
            "job_status": "queued",
            "prompt": request.prompt,
            "dimensions": f"{request.width}x{request.height}",
        },
        meta=None,
        errors=None,
    )


# ──────────────────────────────────────────────────────────────────────────────
# Zero-Shot Image Upload & CLIP Tagging  (NEW)
# ──────────────────────────────────────────────────────────────────────────────

@router.post(
    "/upload/image",
    response_model=BaseAPIResponse,
    summary="Upload Image & Auto-Tag (CLIP Zero-Shot)",
    description=(
        "Upload any image (JPEG / PNG / WebP / GIF / BMP / TIFF) together with a `user_id`. "
        "The service saves the file, runs **CLIP zero-shot cosine similarity** against "
        "100 pre-computed photography tags, and persists the top-5 results in PostgreSQL.\n\n"
        "**How to test here:**\n"
        "1. Click **Try it out** below\n"
        "2. Enter a `user_id` string (e.g. `user_42`)\n"
        "3. Click **Choose File** and pick any local image\n"
        "4. Click **Execute** and inspect the `assigned_tags` + `tag_scores` in the response"
    ),
    status_code=status.HTTP_201_CREATED,
    tags=["Upload"],
    responses={
        201: {
            "description": "Image saved and tagged successfully.",
            "content": {
                "application/json": {
                    "examples": {
                        "landscape": {
                            "summary": "Landscape photo result",
                            "value": {
                                "data": {
                                    "media_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
                                    "filename": "mountain_view.jpg",
                                    "file_path": "static/uploads/abc123_mountain_view.jpg",
                                    "assigned_tags": ["landscape", "mountain", "sunset", "fog", "valley"],
                                    "tag_scores": {
                                        "landscape": 0.341200,
                                        "mountain": 0.318750,
                                        "sunset": 0.297340,
                                        "fog": 0.271100,
                                        "valley": 0.253800,
                                    },
                                    "caption": None,
                                },
                                "meta": {"user_id": "user_42", "top_k": 5, "total_tags_evaluated": 100},
                                "errors": None,
                            },
                        },
                        "portrait": {
                            "summary": "Portrait photo result",
                            "value": {
                                "data": {
                                    "media_id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
                                    "filename": "headshot.png",
                                    "file_path": "static/uploads/def456_headshot.png",
                                    "assigned_tags": ["portrait", "model", "fashion", "bokeh", "selfie"],
                                    "tag_scores": {
                                        "portrait": 0.389100,
                                        "model": 0.351200,
                                        "fashion": 0.312400,
                                        "bokeh": 0.289000,
                                        "selfie": 0.267500,
                                    },
                                    "caption": None,
                                },
                                "meta": {"user_id": "user_7", "top_k": 5, "total_tags_evaluated": 100},
                                "errors": None,
                            },
                        },
                    }
                }
            },
        },
        415: {
            "description": "Unsupported file type.",
            "content": {
                "application/json": {
                    "example": {
                        "detail": (
                            "Unsupported media type 'application/pdf'. "
                            "Allowed: image/bmp, image/gif, image/jpeg, image/png, image/tiff, image/webp"
                        )
                    }
                }
            },
        },
        500: {
            "description": "Internal server error (disk write or DB commit failed).",
            "content": {
                "application/json": {
                    "examples": {
                        "disk_error": {
                            "summary": "Disk write failure",
                            "value": {"detail": "Could not write uploaded file to disk."},
                        },
                        "db_error": {
                            "summary": "Database commit failure",
                            "value": {"detail": "Failed to persist media record to the database."},
                        },
                    }
                }
            },
        },
    },
)
async def upload_and_tag_image(
    file: UploadFile = File(..., description="Image file to analyse (JPEG, PNG, WebP, GIF …)"),
    user_id: str = Form(..., description="Opaque identifier of the uploading user"),
    db: AsyncSession = Depends(get_db_session),
) -> BaseAPIResponse:
    """
    1. Validate the uploaded file (content-type guard).
    2. Save to ``./static/uploads/`` with a unique UUID prefix via aiofiles.
    3. Run CLIP zero-shot tagging in a thread pool (non-blocking).
    4. Persist a ``Media`` row via AsyncSession.
    5. Return the structured ``UploadImageData`` payload.
    """

    # ── 1. Basic File Validation ─────────────────────────────────────────────
    ALLOWED_CONTENT_TYPES = {
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "image/bmp",
        "image/tiff",
    }
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=(
                f"Unsupported media type '{file.content_type}'. "
                f"Allowed: {', '.join(sorted(ALLOWED_CONTENT_TYPES))}"
            ),
        )

    # ── 2. Save File Locally ──────────────────────────────────────────────────
    unique_prefix = uuid.uuid4().hex
    safe_filename = f"{unique_prefix}_{file.filename}"
    dest_path = UPLOAD_DIR / safe_filename

    try:
        image_bytes: bytes = await file.read()
        async with aiofiles.open(dest_path, "wb") as out_file:
            await out_file.write(image_bytes)
        logger.info("📁 Saved upload: %s (%d bytes)", dest_path, len(image_bytes))
    except OSError as exc:
        logger.error("❌ Failed to save uploaded file: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Could not write uploaded file to disk.",
        ) from exc

    # ── 3. Zero-Shot CLIP Tagging (non-blocking) ──────────────────────────────
    try:
        tag_results: list[tuple[str, float]] = await asyncio.to_thread(
            clip_tagger.run_zero_shot_tagging_sync,
            image_bytes,
            5,  # top_k
        )
    except RuntimeError as exc:
        # CLIP not loaded yet — service is still warming up
        logger.warning("⚠️ CLIP tagger not ready: %s", exc)
        tag_results = []
    except Exception as exc:
        logger.error("❌ CLIP tagging failed: %s", exc, exc_info=True)
        tag_results = []

    assigned_tags = [tag for tag, _ in tag_results]
    tag_scores = {tag: round(score, 6) for tag, score in tag_results}

    # ── 4. Persist to PostgreSQL ──────────────────────────────────────────────
    media_id = uuid.uuid4()
    media_record = Media(
        id=media_id,
        filename=file.filename or safe_filename,
        file_path=str(dest_path),
        user_id=user_id,
        caption=None,   # Populated later by the captioning pipeline
        tags=assigned_tags,
    )

    try:
        db.add(media_record)
        await db.commit()
        await db.refresh(media_record)
        logger.info("✅ Media record committed: id=%s user=%s", media_id, user_id)
    except Exception as exc:
        await db.rollback()
        logger.error("❌ DB commit failed, rolling back: %s", exc, exc_info=True)
        # Clean up the saved file so the filesystem doesn't diverge from the DB
        try:
            dest_path.unlink(missing_ok=True)
        except OSError:
            pass
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist media record to the database.",
        ) from exc

    # ── 5. Build Response ─────────────────────────────────────────────────────
    payload = UploadImageData(
        media_id=str(media_record.id),
        filename=media_record.filename,
        file_path=media_record.file_path,
        assigned_tags=assigned_tags,
        tag_scores=tag_scores,
        caption=None,
    )

    return BaseAPIResponse(
        data=payload.model_dump(),
        meta={"user_id": user_id, "top_k": 5, "total_tags_evaluated": 100},
        errors=None,
    )

