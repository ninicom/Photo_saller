import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field

class Settings(BaseSettings):
    """
    Core Application Settings with Pydantic Validation.
    Matches the Python Backend Expert standard.
    """
    
    # Environment info
    APP_ENV: str = Field(default="development", description="Application Environment (e.g., development, production)")
    AI_SERVICE_PORT: int = Field(default=8000, description="Port for the FastAPI service")
    
    # DB
    POSTGRES_USER: str = Field(..., description="PostgreSQL Username")
    POSTGRES_PASSWORD: str = Field(..., description="PostgreSQL Password")
    POSTGRES_DB: str = Field(..., description="PostgreSQL Database")
    POSTGRES_HOST: str = Field(default="postgres", description="PostgreSQL Host")
    POSTGRES_PORT: int = Field(default=5432, description="PostgreSQL Port")
    
    # Redis
    REDIS_HOST: str = Field(default="redis", description="Redis Host")
    REDIS_PORT: int = Field(default=6379, description="Redis Port")
    REDIS_PASSWORD: str = Field(default="", description="Redis Password")
    
    # Minio
    MINIO_ENDPOINT: str = Field(default="minio", description="MinIO Server Endpoint")
    MINIO_API_PORT: int = Field(default=9000, description="MinIO S3 API Port")
    MINIO_ROOT_USER: str = Field(..., description="MinIO Username")
    MINIO_ROOT_PASSWORD: str = Field(..., description="MinIO Password")
    MINIO_BUCKET_IMAGES: str = Field(default="marketplace-images", description="MinIO Bucket for images")
    MINIO_USE_SSL: bool = Field(default=False, description="Use SSL for MinIO")
    
    # AI specific
    VECTOR_DIMENSION: int = Field(default=512, description="Embedding vector size")
    CLIP_MODEL_NAME: str = Field(default="ViT-B/32", description="HF/Torch Model Name")

    @property
    def async_database_url(self) -> str:
        """Returns the Asyncpg connection URL for SQLAlchemy"""
        return f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
    
    @property
    def redis_url(self) -> str:
        """Returns Redis connection string"""
        if self.REDIS_PASSWORD:
            return f"redis://:{self.REDIS_PASSWORD}@{self.REDIS_HOST}:{self.REDIS_PORT}/0"
        return f"redis://{self.REDIS_HOST}:{self.REDIS_PORT}/0"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore" # Ignore env vars that don't match our schema
    )

settings = Settings()
