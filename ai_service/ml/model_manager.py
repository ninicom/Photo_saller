"""
ML Model Manager — Singleton for all heavyweight models.

Holds references to:
* ``captioner`` – HuggingFace image-to-text pipeline (vit-gpt2).
* ``clip_tagger`` – CLIP zero-shot tagger (openai/clip-vit-base-patch32).

Both are loaded synchronously inside ``load_models()`` which is invoked via
``asyncio.to_thread()`` during application lifespan startup, preventing any
blocking of the asyncio event loop.
"""

from __future__ import annotations

import logging
from typing import Optional

from transformers import pipeline

from ml.clip_tagger import clip_tagger as _clip_tagger_singleton
from ml.tags import TOP_100_TAGS

logger = logging.getLogger(__name__)


class ModelManager:
    """
    Application-level singleton that orchestrates model loading.
    Prevents reloading large models per-request.
    """

    _instance: Optional["ModelManager"] = None

    def __new__(cls) -> "ModelManager":
        if cls._instance is None:
            instance = super().__new__(cls)
            instance.captioner = None
            cls._instance = instance
        return cls._instance

    def load_models(self) -> None:
        """
        Loads all ML models synchronously.
        Intended to be called once at lifespan startup via
        ``asyncio.to_thread(model_manager.load_models)``.
        """
        logger.info("⏳ Loading AI Models… this may take a moment on first run.")

        # ── 1. Image Captioner (vit-gpt2) ────────────────────────────────────
        try:
            self.captioner = pipeline(
                "image-to-text",
                model="nlpconnect/vit-gpt2-image-captioning",
                device=-1,  # CPU (-1); switch to 0 for GPU
            )
            logger.info("✅ Captioner loaded (nlpconnect/vit-gpt2-image-captioning).")
        except Exception as exc:
            logger.warning("⚠️  Captioner failed to load (non-fatal): %s", exc)

        # ── 2. CLIP Zero-Shot Tagger ──────────────────────────────────────────
        try:
            _clip_tagger_singleton.load()
            _clip_tagger_singleton.precompute_text_embeddings(TOP_100_TAGS)
            logger.info("✅ CLIP tagger loaded & text embeddings pre-computed.")
        except Exception as exc:
            logger.warning("⚠️  CLIP tagger failed to load (non-fatal): %s", exc)

        logger.info("✅ All models loaded successfully.")


model_manager = ModelManager()

