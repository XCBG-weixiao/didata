import json
from typing import Any

from pydantic import BaseModel

from app.models import Artifact


class ArtifactRead(BaseModel):
    id: str
    conversation_id: str
    message_id: str | None
    artifact_type: str
    title: str
    mime_type: str | None
    file_path: str | None
    preview: str | None
    created_at: str

    @classmethod
    def from_model(cls, artifact: Artifact) -> "ArtifactRead":
        preview = None
        if artifact.content_text:
            preview = artifact.content_text[:180]
        elif artifact.content_json:
            preview = artifact.content_json[:180]

        return cls(
            id=artifact.id,
            conversation_id=artifact.conversation_id,
            message_id=artifact.message_id,
            artifact_type=artifact.artifact_type,
            title=artifact.title,
            mime_type=artifact.mime_type,
            file_path=artifact.file_path,
            preview=preview,
            created_at=artifact.created_at.isoformat(),
        )


class ArtifactDetail(ArtifactRead):
    content_text: str | None = None
    content_json: Any | None = None

    @classmethod
    def from_model(cls, artifact: Artifact) -> "ArtifactDetail":
        base = ArtifactRead.from_model(artifact).model_dump()
        parsed_json = None
        if artifact.content_json:
            try:
                parsed_json = json.loads(artifact.content_json)
            except json.JSONDecodeError:
                parsed_json = artifact.content_json
        return cls(**base, content_text=artifact.content_text, content_json=parsed_json)
