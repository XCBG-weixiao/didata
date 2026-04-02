import json
from typing import Any

from pydantic import BaseModel

from app.models import TraceEvent


class TraceEventRead(BaseModel):
    id: str
    conversation_id: str
    message_id: str
    step_index: int
    event_type: str
    title: str
    content: str
    payload: dict[str, Any]
    created_at: str

    @classmethod
    def from_model(cls, event: TraceEvent) -> "TraceEventRead":
        try:
            payload = json.loads(event.payload_json)
        except json.JSONDecodeError:
            payload = {"raw": event.payload_json}

        return cls(
            id=event.id,
            conversation_id=event.conversation_id,
            message_id=event.message_id,
            step_index=event.step_index,
            event_type=event.event_type,
            title=event.title,
            content=event.content,
            payload=payload,
            created_at=event.created_at.isoformat(),
        )
