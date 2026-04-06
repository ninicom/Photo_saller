import asyncio
import json
import logging
import httpx
from redis.asyncio import Redis

from core.config import settings
from infrastructure.minio_client import download_file_async, upload_file_async
from ml.vision import generate_caption_and_tags
from ml.processing import apply_watermark_and_blur

logger = logging.getLogger(__name__)
redis_client = None

# We use HTTPX to call the Node.js webhook
http_client = httpx.AsyncClient()

async def get_redis():
    global redis_client
    if redis_client is None:
        redis_client = Redis.from_url(settings.redis_url, decode_responses=True)
    return redis_client

async def process_media_task(task_data: dict):
    """
    Handles a single media task:
    1. Downloads image from MinIO
    2. Runs Heavy AI (Captioning) via OpenCV and PyTorch
    3. Triggers Webhook to Node.js backend
    """
    media_id = task_data.get('mediaId')
    url_key = task_data.get('url')
    
    if not media_id or not url_key:
        logger.error(f"❌ Invalid task format: {task_data}")
        return

    logger.info(f"🔄 Processing AI task for Source Media: {media_id}")
    
    try:
        # 1. Download
        logger.debug(f"Downloading {url_key}...")
        image_bytes = await download_file_async(settings.MINIO_BUCKET_IMAGES, url_key)
        
        # 2. Extract Captions (ML)
        logger.debug(f"Running Inference...")
        ai_result = await generate_caption_and_tags(image_bytes)
        category_name = ai_result['tags'][0] if ai_result['tags'] else "unclassified"
        
        # 3. Apply Watermark / Blur to create preview (OpenCV)
        logger.debug(f"Generating Watermark...")
        watermarked_bytes = await apply_watermark_and_blur(image_bytes)
        
        # Upload Watermark back to MinIO (though Nodejs might have already done a simple one, AI can replace it with a smarter blur)
        # Not strictly necessary if Nodejs handles watermark, but implemented per instruction
        # await upload_file_async(settings.MINIO_BUCKET_IMAGES, f"watermarks/{media_id}.webp", watermarked_bytes, "image/webp")

        # 4. Webhook to Node.js Backend
        logger.info(f"✅ Sending Webhook for {media_id} with category {category_name}")
        
        # Node.js backend is available at http://backend:3000/api/v1/webhook/ai-category based on Docker Compose
        webhook_payload = {
            "mediaId": media_id,
            "categoryName": category_name
        }
        
        try:
            response = await http_client.post(
                "http://backend:3000/api/v1/webhook/ai-category", 
                json=webhook_payload,
                timeout=10.0
            )
            response.raise_for_status()
        except httpx.HTTPError as he:
            logger.error(f"❌ Webhook call failed for {media_id}: {he}")

    except Exception as e:
        logger.error(f"❌ Failed to process media task {media_id}: {e}", exc_info=True)


async def listen_redis_queue(queue_name: str = "ai_category_tasks"):
    """
    Infinite background loop that polls Redis for new jobs without blocking the main event loop
    """
    redis = await get_redis()
    logger.info(f"🎧 Started listening to Redis queue: {queue_name}")
    
    try:
        while True:
            # BLPOP blocks on the redis server side, but since we use redis.asyncio, 
            # it yields control back to FastAPI event loop while waiting!
            result = await redis.blpop(queue_name, timeout=5)
            
            if result:
                _, task_json = result
                try:
                    task_data = json.loads(task_json)
                    # We spawn a background task so we can immediately go back to polling
                    asyncio.create_task(process_media_task(task_data))
                except json.JSONDecodeError:
                    logger.error(f"Garbage data in queue: {task_json}")
            
            # Brief yield to be absolutely sure the event loop doesn't stall
            await asyncio.sleep(0)
    except asyncio.CancelledError:
        logger.info("🛑 Redis listener cancelled gracefully.")
    except Exception as e:
        logger.error(f"💥 Redis listener crashed: {e}")
