import json
from typing import Any

from pydantic import BaseModel, Field

from app.models import Conversation, Message
from app.schemas.artifact import ArtifactRead


class ConversationCreate(BaseModel):
    title: str | None = None


class ConversationSummary(BaseModel):
    id: str
    title: str
    status: str
    created_at: str
    updated_at: str

    @classmethod
    def from_model(cls, conversation: Conversation) -> "ConversationSummary":
        return cls(
            id=conversation.id,
            title=conversation.title,
            status=conversation.status,
            created_at=conversation.created_at.isoformat(),
            updated_at=conversation.updated_at.isoformat(),
        )


class MessageCreate(BaseModel):
    content: str
    attachment_ids: list[str] = Field(default_factory=list)


class MessageRead(BaseModel):
    id: str
    conversation_id: str
    role: str
    content: str
    status: str
    attachment_ids: list[str]
    created_at: str
    updated_at: str

    @classmethod
    def from_model(cls, message: Message) -> "MessageRead":
        try:
            attachment_ids = json.loads(message.attachments_json)
        except json.JSONDecodeError:
            attachment_ids = []

        return cls(
            id=message.id,
            conversation_id=message.conversation_id,
            role=message.role,
            content=message.content,
            status=message.status,
            attachment_ids=attachment_ids,
            created_at=message.created_at.isoformat(),
            updated_at=message.updated_at.isoformat(),
        )


class ConversationDetail(ConversationSummary):
    messages: list[MessageRead]
    artifacts: list[ArtifactRead]
    session_notes: list[dict[str, Any]]


class UploadResponse(BaseModel):
    conversation_id: str
    artifact: ArtifactRead
