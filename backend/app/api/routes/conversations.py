import asyncio
import json
from contextlib import suppress

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from sqlmodel import Session

from app.agent.agent import DataAnalysisAgent
from app.core.deps import get_current_user
from app.db.session import engine, get_session
from app.models import Conversation, Message, User
from app.schemas.artifact import ArtifactRead
from app.schemas.conversation import (
    ConversationCreate,
    ConversationDetail,
    ConversationSummary,
    MessageCreate,
    MessageRead,
)
from app.services.conversation_service import ConversationService
from app.services.settings_service import SettingsService
from app.utils.serialization import to_jsonable

router = APIRouter(prefix="/conversations", tags=["conversations"])


def _sse_format(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(to_jsonable(data), ensure_ascii=False, allow_nan=False)}\n\n"


@router.get("", response_model=list[ConversationSummary])
def list_conversations(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> list[ConversationSummary]:
    conversations = ConversationService.list_conversations(session, current_user)
    return [ConversationSummary.from_model(item) for item in conversations]


@router.post("", response_model=ConversationSummary)
def create_conversation(
    payload: ConversationCreate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> ConversationSummary:
    conversation = ConversationService.create_conversation(session, current_user, title=payload.title)
    return ConversationSummary.from_model(conversation)


@router.get("/{conversation_id}", response_model=ConversationDetail)
def get_conversation(
    conversation_id: str,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> ConversationDetail:
    conversation = ConversationService.get_conversation_or_404(session, current_user, conversation_id)
    messages = ConversationService.list_messages(session, conversation.id)
    artifacts = ConversationService.list_artifacts(session, conversation.id)
    try:
        session_notes = json.loads(conversation.session_notes_json or "[]")
    except json.JSONDecodeError:
        session_notes = []

    return ConversationDetail(
        **ConversationSummary.from_model(conversation).model_dump(),
        messages=[MessageRead.from_model(item) for item in messages],
        artifacts=[ArtifactRead.from_model(item) for item in artifacts],
        session_notes=session_notes,
    )


@router.post("/{conversation_id}/messages")
async def create_message(
    conversation_id: str,
    payload: MessageCreate,
    request: Request,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    if not payload.content.strip():
        raise HTTPException(status_code=400, detail="消息内容不能为空。")

    conversation = ConversationService.get_conversation_or_404(session, current_user, conversation_id)
    user_message = ConversationService.add_message(
        session,
        conversation,
        role="user",
        content=payload.content.strip(),
        attachment_ids=payload.attachment_ids,
    )
    assistant_message = ConversationService.add_message(
        session,
        conversation,
        role="assistant",
        content="",
        status_value="streaming",
    )

    event_queue: asyncio.Queue = asyncio.Queue()
    current_user_id = current_user.id
    conversation_id_ref = conversation.id
    user_message_id = user_message.id
    assistant_message_id = assistant_message.id

    async def run_agent_task() -> None:
        with Session(engine) as task_session:
            task_user = task_session.get(User, current_user_id)
            task_conversation = task_session.get(Conversation, conversation_id_ref)
            task_user_message = task_session.get(Message, user_message_id)
            task_assistant_message = task_session.get(Message, assistant_message_id)

            if not all([task_user, task_conversation, task_user_message, task_assistant_message]):
                await event_queue.put(
                    {
                        "event": "error",
                        "data": {
                            "message_id": assistant_message_id,
                            "detail": "分析任务初始化失败，会话上下文未找到。",
                        },
                    }
                )
                await event_queue.put({"event": "done", "data": {"message_id": assistant_message_id}})
                return

            task_runtime_config = SettingsService.resolve_runtime_config(task_session, task_user)
            agent = DataAnalysisAgent(task_session, task_user, task_conversation, task_runtime_config)
            await agent.run(task_user_message, task_assistant_message, payload.attachment_ids, event_queue)

    async def event_generator():
        task = asyncio.create_task(run_agent_task())
        try:
            yield _sse_format(
                "message_created",
                {
                    "user_message": MessageRead.from_model(user_message).model_dump(),
                    "assistant_message": MessageRead.from_model(assistant_message).model_dump(),
                },
            )
            while True:
                if await request.is_disconnected():
                    break
                try:
                    item = await asyncio.wait_for(event_queue.get(), timeout=0.5)
                except asyncio.TimeoutError:
                    if task.done():
                        break
                    continue
                if item["event"] == "done":
                    break
                yield _sse_format(item["event"], item["data"])
        finally:
            if not task.done():
                task.cancel()
            with suppress(asyncio.CancelledError):
                await task

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive"},
    )
