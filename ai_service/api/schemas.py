from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class BaseAPIResponse(BaseModel):
    """
    Standard Response format aligning with the API documentation provided
    """
    data: Optional[Any] = Field(None, description="Response payload")
    meta: Optional[Dict[str, Any]] = Field(None, description="Pagination metadata")
    errors: Optional[List[Dict[str, str]]] = Field(None, description="Error objects including code and message")

class WebhookRequestInfo(BaseModel):
    """
    Request model for internal AI webhook calls
    """
    media_id: str = Field(..., description="UUID of the media item to process", example="123e4567-e89b-12d3-a456-426614174000")
    file_url: str = Field(..., description="Minio URL or path to download original image", example="originals/123e4567.jpg")

class CaptionResponse(BaseModel):
    media_id: str
    caption: str
    tags: List[str]

class GenerationRequest(BaseModel):
    prompt: str = Field(..., min_length=5, description="Text prompt to generate image from")
    width: int = Field(512, description="Image width")
    height: int = Field(512, description="Image height")
