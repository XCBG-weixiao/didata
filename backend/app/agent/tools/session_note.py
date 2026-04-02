from sqlmodel import Session

from app.agent.memory import SessionMemory
from app.agent.schemas import ToolResult
from app.agent.tools.base import BaseTool
from app.models import Conversation


class SessionNoteTool(BaseTool):
    name = "session_note_tool"
    description = "把本轮分析的关键上下文写入会话记忆。"

    def __init__(self, session: Session, conversation: Conversation) -> None:
        self.session = session
        self.conversation = conversation

    async def run(self, payload: dict[str, object]) -> ToolResult:
        note = SessionMemory.append_note(
            self.session,
            self.conversation,
            title=str(payload["title"]),
            content=str(payload["content"]),
            metadata=payload.get("metadata") if isinstance(payload.get("metadata"), dict) else {},
        )
        return ToolResult(
            tool_name=self.name,
            success=True,
            summary="关键会话记忆已保存。",
            data={"note": note},
        )
