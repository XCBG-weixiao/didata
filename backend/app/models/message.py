from uuid import uuid4

from sqlmodel import Field, SQLModel

from app.models.base import TimestampMixin


class Message(TimestampMixin, SQLModel, table=True):
    __tablename__ = "messages"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    conversation_id: str = Field(foreign_key="conversations.id", index=True)
    role: str = Field(index=True, max_length=32)
    content: str = Field(default="")
    status: str = Field(default="completed", max_length=32)
    attachments_json: str = Field(default="[]")
