import asyncio
import io
from minio import Minio
from core.config import settings
import logging

logger = logging.getLogger(__name__)

# Synchronous client via SDK
sync_minio_client = Minio(
    settings.MINIO_ENDPOINT + ":" + str(settings.MINIO_API_PORT),
    access_key=settings.MINIO_ROOT_USER,
    secret_key=settings.MINIO_ROOT_PASSWORD,
    secure=settings.MINIO_USE_SSL
)

async def download_file_async(bucket_name: str, object_name: str) -> bytes:
    """
    Downloads file from MinIO, wrapped in to_thread to prevent blocking event loop.
    """
    def _download():
        response = sync_minio_client.get_object(bucket_name, object_name)
        return response.read()
    
    return await asyncio.to_thread(_download)

async def upload_file_async(bucket_name: str, object_name: str, data: bytes, content_type: str = "image/jpeg") -> None:
    """
    Uploads file to MinIO asynchronously via Thread Pool
    """
    def _upload():
        data_stream = io.BytesIO(data)
        sync_minio_client.put_object(
            bucket_name,
            object_name,
            data_stream,
            len(data),
            content_type=content_type
        )
    
    await asyncio.to_thread(_upload)
