import json
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlmodel import Session, select

from app.models import Artifact, Conversation, Message, User


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ConversationService:
    @staticmethod
    def list_conversations(session: Session, user: User) -> list[Conversation]:
        statement = (
            select(Conversation)
            .where(Conversation.user_id == user.id)
            .order_by(Conversation.updated_at.desc(), Conversation.created_at.desc())
        )
        return list(session.exec(statement).all())

    @staticmethod
    def create_conversation(session: Session, user: User, title: str | None = None) -> Conversation:
        conversation = Conversation(user_id=user.id, title=title or "新对话", status="active")
        session.add(conversation)
        session.commit()
        session.refresh(conversation)
        return conversation

    @staticmethod
    def get_conversation_or_404(session: Session, user: User, conversation_id: str) -> Conversation:
        conversation = session.get(Conversation, conversation_id)
        if not conversation or conversation.user_id != user.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="会话不存在。")
        return conversation

    @staticmethod
    def list_messages(session: Session, conversation_id: str) -> list[Message]:
        statement = (
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at.asc())
        )
        return list(session.exec(statement).all())

    @staticmethod
    def add_message(
        session: Session,
        conversation: Conversation,
        role: str,
        content: str = "",
        status_value: str = "completed",
        attachment_ids: list[str] | None = None,
    ) -> Message:
        attachment_ids = attachment_ids or []
        message = Message(
            conversation_id=conversation.id,
            role=role,
            content=content,
            status=status_value,
            attachments_json=json.dumps(attachment_ids, ensure_ascii=False),
        )
        session.add(message)

        if role == "user" and conversation.title == "新对话":
            conversation.title = content[:24] + ("..." if len(content) > 24 else "")

        conversation.updated_at = utcnow()
        session.add(conversation)
        session.commit()
        session.refresh(message)
        session.refresh(conversation)
        return message

    @staticmethod
    def update_message(session: Session, message: Message, content: str, status_value: str) -> Message:
        message.content = content
        message.status = status_value
        message.updated_at = utcnow()
        session.add(message)
        session.commit()
        session.refresh(message)
        return message

    @staticmethod
    def touch_conversation(session: Session, conversation: Conversation) -> None:
        conversation.updated_at = utcnow()
        session.add(conversation)
        session.commit()

    @staticmethod
    def list_artifacts(session: Session, conversation_id: str) -> list[Artifact]:
        statement = (
            select(Artifact)
            .where(Artifact.conversation_id == conversation_id)
            .order_by(Artifact.created_at.asc())
        )
        return list(session.exec(statement).all())

    @staticmethod
    def resolve_latest_csv_artifact(
        session: Session,
        conversation_id: str,
        preferred_artifact_ids: list[str] | None = None,
    ) -> Artifact | None:
        if preferred_artifact_ids:
            statement = (
                select(Artifact)
                .where(
                    Artifact.conversation_id == conversation_id,
                    Artifact.id.in_(preferred_artifact_ids),
                    Artifact.artifact_type == "csv_upload",
                )
                .order_by(Artifact.created_at.desc())
            )
            preferred = session.exec(statement).first()
            if preferred:
                return preferred

        statement = (
            select(Artifact)
            .where(Artifact.conversation_id == conversation_id, Artifact.artifact_type == "csv_upload")
            .order_by(Artifact.created_at.desc())
        )
        return session.exec(statement).first()
