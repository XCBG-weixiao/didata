import json
from asyncio import Queue
from typing import Any

from sqlmodel import Session

from app.models import TraceEvent
from app.schemas.trace import TraceEventRead


class AgentTracer:
    def __init__(
        self,
        session: Session,
        conversation_id: str,
        message_id: str,
        event_queue: Queue | None = None,
    ) -> None:
        self.session = session
        self.conversation_id = conversation_id
        self.message_id = message_id
        self.event_queue = event_queue

    async def record(
        self,
        event_type: str,
        step_index: int,
        title: str,
        content: str,
        payload: dict[str, Any] | None = None,
    ) -> TraceEventRead:
        event = TraceEvent(
            conversation_id=self.conversation_id,
            message_id=self.message_id,
            step_index=step_index,
            event_type=event_type,
            title=title,
            content=content,
            payload_json=json.dumps(payload or {}, ensure_ascii=False, default=str),
        )
        self.session.add(event)
        self.session.commit()
        self.session.refresh(event)
        serialized = TraceEventRead.from_model(event)
        await self.emit("trace", serialized.model_dump())
        return serialized

    async def emit(self, event_name: str, payload: dict[str, Any]) -> None:
        if self.event_queue is not None:
            await self.event_queue.put({"event": event_name, "data": payload})
