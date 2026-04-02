from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.core.deps import get_current_user
from app.db.session import get_session
from app.models import User
from app.schemas.artifact import ArtifactDetail
from app.services.artifact_service import ArtifactService

router = APIRouter(prefix="/artifacts", tags=["artifacts"])


@router.get("/{artifact_id}", response_model=ArtifactDetail)
def get_artifact(
    artifact_id: str,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> ArtifactDetail:
    artifact = ArtifactService.get_artifact_or_404(session, current_user, artifact_id)
    return ArtifactDetail.from_model(artifact)
