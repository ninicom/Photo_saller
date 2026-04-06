from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Dict, Any

from api.schemas import BaseAPIResponse, GenerationRequest
from core.database import get_db_session

router = APIRouter()

@router.get(
    "/health", 
    response_model=BaseAPIResponse,
    summary="Health Check Endpoint",
    description="Verify the AI service is up and running. Returns 200 OK if the FastAPI instance is responsive.",
    tags=["System"]
)
async def health_check() -> BaseAPIResponse:
    return BaseAPIResponse(
        data={"status": "ok", "service": "photo_marketplace_ai"},
        meta=None,
        errors=None
    )


@router.post(
    "/generate/image",
    response_model=BaseAPIResponse,
    summary="Generate AI Image",
    description="Generates a new image based on a prompt and uploads it to MinIO. *Placeholder for future StableDiffusion integration*",
    tags=["Generation"]
)
async def generate_image_api(
    request: GenerationRequest,
    db: AsyncSession = Depends(get_db_session)
) -> BaseAPIResponse:
    # This acts as a mock/placeholder for the actual PyTorch SD generation endpoint requested.
    # We validate inputs via Pydantic Schema properly.
    if request.prompt.lower() in ["error", "bad"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, 
            detail="Unacceptable prompt content"
        )
        
    return BaseAPIResponse(
        data={
            "job_status": "queued",
            "prompt": request.prompt,
            "dimensions": f"{request.width}x{request.height}"
        },
        meta=None,
        errors=None
    )
