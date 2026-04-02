from uuid import uuid4

from sqlmodel import Field, SQLModel

from app.models.base import TimestampMixin


class Artifact(TimestampMixin, SQLModel, table=True):
    __tablename__ = "artifacts"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    conversation_id: str = Field(foreign_key="conversations.id", index=True)
    message_id: str | None = Field(default=None, foreign_key="messages.id", index=True)
    artifact_type: str = Field(index=True, max_length=64)
    title: str = Field(max_length=255)
    mime_type: str | None = Field(default=None, max_length=128)
    content_text: str | None = Field(default=None)
    content_json: str | None = Field(default=None)
    file_path: str | None = Field(default=None, max_length=512)
