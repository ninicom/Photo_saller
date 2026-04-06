"""
CLIP-based zero-shot image tagger.

Design decisions
----------------
* Uses HuggingFace ``transformers`` (CLIPModel + CLIPProcessor) because
  ``openai/clip-vit-base-patch32`` is the exact model requested and HF
  handles weight caching transparently.
* Text embeddings are pre-computed **once** at startup and stored as a
  normalized float32 NumPy matrix for O(n) cosine similarity via a single
  matrix–vector multiply.
* All heavy computation is synchronous; callers must use
  ``asyncio.to_thread(...)`` to avoid blocking the event loop.
"""

from __future__ import annotations

import logging
from typing import Optional

import numpy as np
import torch
from PIL import Image
import io
from transformers import CLIPModel, CLIPProcessor

from ml.tags import TOP_100_TAGS

logger = logging.getLogger(__name__)

_CLIP_MODEL_ID = "openai/clip-vit-base-patch32"
_DEVICE = "cuda" if torch.cuda.is_available() else "cpu"


class CLIPTagger:
    """
    Singleton responsible for:
    1. Loading the CLIP model/processor.
    2. Pre-computing & storing normalized text embeddings for all tags.
    3. Running zero-shot image–tag similarity at inference time.
    """

    _instance: Optional["CLIPTagger"] = None

    def __new__(cls) -> "CLIPTagger":
        if cls._instance is None:
            instance = super().__new__(cls)
            instance._model: Optional[CLIPModel] = None
            instance._processor: Optional[CLIPProcessor] = None
            # Shape: (num_tags, embedding_dim) — filled at precompute step
            instance._tag_embeddings: Optional[np.ndarray] = None
            instance._tags: list[str] = []
            cls._instance = instance
        return cls._instance

    # ------------------------------------------------------------------
    # Lifecycle helpers (called in lifespan startup)
    # ------------------------------------------------------------------

    def load(self) -> None:
        """Load CLIP model and processor into memory (sync, call once)."""
        logger.info("⏳ Loading CLIP model: %s on %s …", _CLIP_MODEL_ID, _DEVICE)
        self._processor = CLIPProcessor.from_pretrained(_CLIP_MODEL_ID)
        self._model = CLIPModel.from_pretrained(_CLIP_MODEL_ID).to(_DEVICE)
        self._model.eval()
        logger.info("✅ CLIP model loaded.")

    def precompute_text_embeddings(self, tags: list[str] = TOP_100_TAGS) -> None:
        """
        Tokenise and embed *all* tags in a single batch, then normalise.

        The result is stored as a (num_tags, dim) float32 ndarray so that
        cosine similarity reduces to a matrix–vector multiply at query time.

        Must be called *after* :meth:`load`.
        """
        if self._model is None or self._processor is None:
            raise RuntimeError("CLIPTagger.load() must be called before precompute_text_embeddings()")

        logger.info("⏳ Pre-computing text embeddings for %d tags …", len(tags))
        self._tags = tags

        inputs = self._processor(
            text=tags,
            return_tensors="pt",
            padding=True,
            truncation=True,
        ).to(_DEVICE)

        with torch.no_grad():
            text_features = self._model.get_text_features(**inputs)

        # L2-normalise so cosine similarity == dot product
        text_features = text_features / text_features.norm(dim=-1, keepdim=True)
        self._tag_embeddings = text_features.cpu().float().numpy()
        logger.info("✅ Text embeddings pre-computed. Matrix shape: %s", self._tag_embeddings.shape)

    # ------------------------------------------------------------------
    # Inference helpers (sync — wrap in asyncio.to_thread at call site)
    # ------------------------------------------------------------------

    def _get_image_embedding(self, image_bytes: bytes) -> np.ndarray:
        """Return a normalised (1, dim) float32 image embedding."""
        if self._model is None or self._processor is None:
            raise RuntimeError("CLIPTagger is not loaded. Call load() first.")

        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        inputs = self._processor(images=image, return_tensors="pt").to(_DEVICE)

        with torch.no_grad():
            image_features = self._model.get_image_features(**inputs)

        image_features = image_features / image_features.norm(dim=-1, keepdim=True)
        return image_features.cpu().float().numpy()  # (1, dim)

    def run_zero_shot_tagging_sync(
        self,
        image_bytes: bytes,
        top_k: int = 5,
    ) -> list[tuple[str, float]]:
        """
        Compute cosine similarity between *image_bytes* and the cached tag
        embeddings, return the ``top_k`` ``(tag, score)`` pairs sorted
        descending by score.

        This is a **synchronous** function.  Always call it via
        ``asyncio.to_thread(clip_tagger.run_zero_shot_tagging_sync, ...)``.

        Raises
        ------
        RuntimeError
            If the model or pre-computed embeddings are not available.
        ValueError
            If ``image_bytes`` cannot be decoded as an image.
        """
        if self._tag_embeddings is None:
            raise RuntimeError(
                "Text embeddings are not pre-computed. "
                "Call precompute_text_embeddings() during startup."
            )

        image_emb = self._get_image_embedding(image_bytes)  # (1, dim)

        # Cosine similarity via dot product (both sides are L2-normalised)
        similarities: np.ndarray = (image_emb @ self._tag_embeddings.T).squeeze(0)  # (num_tags,)

        # Get top-k indices (descending)
        top_indices = np.argsort(similarities)[::-1][:top_k]

        return [
            (self._tags[i], float(similarities[i]))
            for i in top_indices
        ]


# Module-level singleton — import and use throughout the application
clip_tagger = CLIPTagger()
