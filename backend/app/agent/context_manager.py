from sqlmodel import Session

from app.agent.memory import SessionMemory
from app.agent.schemas import AnalysisContext
from app.agent.skill_loader import SkillLoader
from app.models import Conversation, Message
from app.services.conversation_service import ConversationService


class ContextManager:
    def __init__(self, session: Session, skill_loader: SkillLoader) -> None:
        self.session = session
        self.skill_loader = skill_loader

    def build(
        self,
        conversation: Conversation,
        message: Message,
        attachment_ids: list[str] | None = None,
    ) -> AnalysisContext:
        attachment_ids = attachment_ids or []
        recent_messages = ConversationService.list_messages(self.session, conversation.id)[-8:]
        csv_artifact = ConversationService.resolve_latest_csv_artifact(
            self.session,
            conversation.id,
            preferred_artifact_ids=attachment_ids,
        )
        return AnalysisContext(
            conversation_id=conversation.id,
            message_id=message.id,
            user_prompt=message.content,
            recent_messages=[
                {"role": item.role, "content": item.content}
                for item in recent_messages
                if item.content.strip()
            ],
            session_notes=SessionMemory.read_notes(conversation),
            csv_artifact_id=csv_artifact.id if csv_artifact else None,
            csv_file_path=csv_artifact.file_path if csv_artifact else None,
            csv_file_name=csv_artifact.title if csv_artifact else None,
            available_skills=self.skill_loader.list_skills(),
        )
