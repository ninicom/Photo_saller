import asyncio
from PIL import Image
import io
from ml.model_manager import model_manager
import logging

logger = logging.getLogger(__name__)

def _generate_caption_and_tags_sync(image_bytes: bytes) -> dict:
    """CPU Bound task to run inference synchronously"""
    image = Image.open(io.BytesIO(image_bytes))
    if image.mode != "RGB":
        image = image.convert("RGB")
        
    # Generate Caption
    result = model_manager.captioner(image)
    caption = result[0]['generated_text']
    
    # Generate Dummy Tags based on words in caption
    # A real implementation might use an NLP model or zero-shot classification
    tags = [word for word in caption.split() if len(word) > 3][:3]
    
    return {
        "caption": caption,
        "tags": tags
    }

async def generate_caption_and_tags(image_bytes: bytes) -> dict:
    """
    Executes heavy image captioning in a separate thread pool 
    to avoid blocking the asyncio event loop.
    """
    return await asyncio.to_thread(_generate_caption_and_tags_sync, image_bytes)
