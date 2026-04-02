from uuid import uuid4

from sqlmodel import Field, SQLModel

from app.models.base import TimestampMixin


class TraceEvent(TimestampMixin, SQLModel, table=True):
    __tablename__ = "trace_events"

    id: str = Field(default_factory=lambda: str(uuid4()), primary_key=True)
    conversation_id: str = Field(foreign_key="conversations.id", index=True)
    message_id: str = Field(foreign_key="messages.id", index=True)
    step_index: int = Field(default=0, index=True)
    event_type: str = Field(index=True, max_length=64)
    title: str = Field(max_length=255)
    content: str = Field(default="")
    payload_json: str = Field(default="{}")
