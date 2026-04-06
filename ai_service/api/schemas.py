from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# Generic wrapper — used by every endpoint
# ---------------------------------------------------------------------------

class BaseAPIResponse(BaseModel):
    """
    Standard response envelope.  Every endpoint returns this shape so that
    clients can handle success and error cases uniformly.

    ```json
    {
      "data": { ... },
      "meta": { ... },
      "errors": null
    }
    ```
    """

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "summary": "Successful response",
                    "value": {
                        "data": {"status": "ok"},
                        "meta": None,
                        "errors": None,
                    },
                },
                {
                    "summary": "Error response",
                    "value": {
                        "data": None,
                        "meta": None,
                        "errors": [{"code": "INTERNAL_ERROR", "message": "Something went wrong"}],
                    },
                },
            ]
        }
    )

    data: Optional[Any] = Field(None, description="Response payload")
    meta: Optional[Dict[str, Any]] = Field(None, description="Pagination / cursor metadata")
    errors: Optional[List[Dict[str, str]]] = Field(
        None, description="Error objects containing `code` and `message` keys"
    )


# ---------------------------------------------------------------------------
# Internal / webhook schemas
# ---------------------------------------------------------------------------

class WebhookRequestInfo(BaseModel):
    """Request model for internal AI webhook calls."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "summary": "Trigger caption generation",
                    "value": {
                        "media_id": "123e4567-e89b-12d3-a456-426614174000",
                        "file_url": "originals/123e4567.jpg",
                    },
                }
            ]
        }
    )

    media_id: str = Field(
        ...,
        description="UUID of the media item to process",
        examples=["123e4567-e89b-12d3-a456-426614174000"],
    )
    file_url: str = Field(
        ...,
        description="MinIO URL or path to download the original image",
        examples=["originals/123e4567.jpg"],
    )


class CaptionResponse(BaseModel):
    media_id: str
    caption: str
    tags: List[str]

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "media_id": "123e4567-e89b-12d3-a456-426614174000",
                    "caption": "A dog playing in the park on a sunny day.",
                    "tags": ["dog", "park", "outdoor"],
                }
            ]
        }
    )


# ---------------------------------------------------------------------------
# Image Generation schemas
# ---------------------------------------------------------------------------

class GenerationRequest(BaseModel):
    """Body for the AI image generation endpoint."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "summary": "Standard landscape request",
                    "value": {
                        "prompt": "A dramatic sunset over misty mountains, photorealistic",
                        "width": 768,
                        "height": 512,
                    },
                },
                {
                    "summary": "Square portrait",
                    "value": {
                        "prompt": "Professional headshot of a business woman, studio lighting",
                        "width": 512,
                        "height": 512,
                    },
                },
            ]
        }
    )

    prompt: str = Field(
        ...,
        min_length=5,
        description="Text prompt describing the image to generate.",
        examples=["A dramatic sunset over misty mountains, photorealistic"],
    )
    width: int = Field(512, ge=256, le=1024, description="Output image width in pixels.")
    height: int = Field(512, ge=256, le=1024, description="Output image height in pixels.")


# ---------------------------------------------------------------------------
# Upload / Zero-Shot Tagging schemas
# ---------------------------------------------------------------------------

class UploadImageData(BaseModel):
    """
    Payload inside `BaseAPIResponse.data` after a successful image upload.

    The `assigned_tags` list contains the top-5 CLIP zero-shot tags sorted
    by cosine similarity.  `tag_scores` maps each tag to its raw similarity
    score (0–1 range, higher = more confident).
    """

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "summary": "Landscape photo result",
                    "value": {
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
                },
                {
                    "summary": "Portrait photo result",
                    "value": {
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
                },
            ]
        }
    )

    media_id: str = Field(
        ...,
        description="UUID primary key of the persisted `media` database row.",
        examples=["3fa85f64-5717-4562-b3fc-2c963f66afa6"],
    )
    filename: str = Field(
        ...,
        description="Original filename supplied by the client.",
        examples=["mountain_view.jpg"],
    )
    file_path: str = Field(
        ...,
        description="Server-local path where the file was saved.",
        examples=["static/uploads/abc123_mountain_view.jpg"],
    )
    assigned_tags: List[str] = Field(
        ...,
        description="Top-5 zero-shot CLIP tags, sorted by cosine similarity (descending).",
        examples=[["landscape", "mountain", "sunset", "fog", "valley"]],
    )
    tag_scores: Dict[str, float] = Field(
        ...,
        description="Raw cosine similarity score (0–1) for each assigned tag.",
        examples=[{"landscape": 0.3412, "mountain": 0.3187}],
    )
    caption: Optional[str] = Field(
        None,
        description=(
            "AI-generated image caption. `null` on initial upload — "
            "populated asynchronously by the captioning pipeline."
        ),
    )


