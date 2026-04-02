from uuid import uuid4

from sqlmodel import Field, SQLModel

from app.models.base import TimestampMixin


class Conversation(TimestampMixin, SQLModel, table=True):
    __tablename__ = "conversations"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    title: str = Field(default="新对话", max_length=255)
    status: str = Field(default="active", max_length=32)
    session_notes_json: str = Field(default="[]")
