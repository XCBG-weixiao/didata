import json

from fastapi import HTTPException, status
from sqlmodel import Session, select

from app.models import Artifact, Conversation, User


class ArtifactService:
    @staticmethod
    def create_artifact(
        session: Session,
        conversation_id: str,
        message_id: str | None,
        artifact_type: str,
        title: str,
        mime_type: str | None = None,
        content_text: str | None = None,
        content_json: dict | list | None = None,
        file_path: str | None = None,
    ) -> Artifact:
        artifact = Artifact(
            conversation_id=conversation_id,
            message_id=message_id,
            artifact_type=artifact_type,
            title=title,
            mime_type=mime_type,
            content_text=content_text,
            content_json=json.dumps(content_json, ensure_ascii=False, default=str) if content_json is not None else None,
            file_path=file_path,
        )
        session.add(artifact)
        session.commit()
        session.refresh(artifact)
        return artifact

    @staticmethod
    def get_artifact_or_404(session: Session, user: User, artifact_id: str) -> Artifact:
        statement = (
            select(Artifact)
            .join(Conversation, Conversation.id == Artifact.conversation_id)
            .where(Artifact.id == artifact_id, Conversation.user_id == user.id)
        )
        artifact = session.exec(statement).first()
        if not artifact:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="产物不存在。")
        return artifact
