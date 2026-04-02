import json
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from sqlmodel import Session

from app.models import Conversation


def utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class SessionMemory:
    @staticmethod
    def read_notes(conversation: Conversation) -> list[dict[str, Any]]:
        try:
            return json.loads(conversation.session_notes_json or "[]")
        except json.JSONDecodeError:
            return []

    @staticmethod
    def append_note(
        session: Session,
        conversation: Conversation,
        title: str,
        content: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        notes = SessionMemory.read_notes(conversation)
        note = {
            "id": str(uuid4()),
            "title": title,
            "content": content,
            "metadata": metadata or {},
            "created_at": utcnow_iso(),
        }
        notes.append(note)
        conversation.session_notes_json = json.dumps(notes[-20:], ensure_ascii=False)
        session.add(conversation)
        session.commit()
        session.refresh(conversation)
        return note
