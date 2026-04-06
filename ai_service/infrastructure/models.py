"""
SQLAlchemy ORM Models for the AI Service.

The ``Media`` model persists every successful upload processed by the
``/upload/image`` endpoint, recording file metadata, assigned tags, and
an optional AI-generated caption.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, String, Text
from sqlalchemy.dialects.postgresql import JSON, UUID
from sqlalchemy.orm import Mapped, mapped_column

from core.database import Base


class Media(Base):
    """
    Represents one uploaded media asset and its AI-generated metadata.

    Columns
    -------
    id          : UUID primary key (auto-generated).
    filename    : Original filename supplied by the client.
    file_path   : Server-local path where the file is saved.
    user_id     : Opaque identifier for the uploading user.
    caption     : Optional AI-generated image caption (placeholder).
    tags        : JSON list of top-5 zero-shot CLIP tags.
    created_at  : UTC timestamp recorded at insert time.
    """

    __tablename__ = "media"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        nullable=False,
    )
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    user_id: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    caption: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    def __repr__(self) -> str:  # pragma: no cover
        return (
            f"<Media id={self.id} filename={self.filename!r} user_id={self.user_id!r}>"
        )
