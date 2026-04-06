from transformers import pipeline
import torch
from sentence_transformers import SentenceTransformer
import logging

logger = logging.getLogger(__name__)

class ModelManager:
    """
    Singleton class to hold models in memory.
    Prevents reloading large models per request.
    """
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(ModelManager, cls).__new__(cls)
            cls._instance.captioner = None
            cls._instance.embedder = None
        return cls._instance

    def load_models(self):
        """Loads models synchronously, typically called on lifespan startup"""
        try:
            logger.info("⏳ Loading AI Models... This might take a moment.")
            
            # 1. HuggingFace pipeline for Image Captioning
            # Using a very tiny model for demonstration purposes to avoid heavy RAM usage
            self.captioner = pipeline("image-to-text", model="nlpconnect/vit-gpt2-image-captioning", device=-1) # -1 is CPU
            
            # 2. Sentence Transformers for calculating vectors
            self.embedder = SentenceTransformer('clip-ViT-B-32', device='cpu')
            
            logger.info("✅ Models Loaded successfully.")
        except Exception as e:
            logger.error(f"❌ Failed to load AI models: {e}")
            raise e

model_manager = ModelManager()
