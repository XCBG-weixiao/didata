from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlmodel import Session

from app.core.config import get_settings
from app.core.deps import get_current_user
from app.db.session import get_session
from app.models import User
from app.schemas.artifact import ArtifactRead
from app.schemas.conversation import UploadResponse
from app.services.artifact_service import ArtifactService
from app.services.conversation_service import ConversationService

router = APIRouter(prefix="/uploads", tags=["uploads"])

ALLOWED_UPLOAD_SUFFIXES = (".csv", ".xlsx")


@router.post("/csv", response_model=UploadResponse)
async def upload_csv(
    file: UploadFile = File(...),
    conversation_id: str | None = Form(default=None),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> UploadResponse:
    if not file.filename or not file.filename.lower().endswith(ALLOWED_UPLOAD_SUFFIXES):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="当前仅支持上传 CSV 或 XLSX 文件。")

    if conversation_id:
        conversation = ConversationService.get_conversation_or_404(session, current_user, conversation_id)
    else:
        conversation = ConversationService.create_conversation(session, current_user, title="含数据上传的新会话")

    settings = get_settings()
    upload_dir = Path(settings.uploads_dir) / conversation.id
    upload_dir.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid4()}-{file.filename}"
    target_path = upload_dir / safe_name
    target_path.write_bytes(await file.read())

    artifact = ArtifactService.create_artifact(
        session,
        conversation.id,
        None,
        "csv_upload",
        file.filename,
        mime_type=file.content_type or "application/octet-stream",
        file_path=str(target_path),
    )
    ConversationService.touch_conversation(session, conversation)
    return UploadResponse(conversation_id=conversation.id, artifact=ArtifactRead.from_model(artifact))
