from fastapi import APIRouter, Depends
from sqlmodel import Session, select

from app.core.deps import get_current_user
from app.db.session import get_session
from app.models import TraceEvent, User
from app.schemas.trace import TraceEventRead
from app.services.conversation_service import ConversationService

router = APIRouter(prefix="/traces", tags=["traces"])


@router.get("/{conversation_id}", response_model=list[TraceEventRead])
def list_traces(
    conversation_id: str,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> list[TraceEventRead]:
    ConversationService.get_conversation_or_404(session, current_user, conversation_id)
    statement = (
        select(TraceEvent)
        .where(TraceEvent.conversation_id == conversation_id)
        .order_by(TraceEvent.created_at.asc())
    )
    events = session.exec(statement).all()
    return [TraceEventRead.from_model(item) for item in events]
