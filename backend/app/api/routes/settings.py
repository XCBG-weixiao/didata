from fastapi import APIRouter, Depends
from sqlmodel import Session

from app.agent.llm import OpenAICompatibleLLMClient
from app.core.deps import get_current_user
from app.db.session import get_session
from app.models import User
from app.schemas.settings import TestConnectionRequest, TestConnectionResponse, UserSettingsRead, UserSettingsUpdate
from app.services.settings_service import SettingsService

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("", response_model=UserSettingsRead)
def get_settings(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> UserSettingsRead:
    setting = SettingsService.get_or_create(session, current_user)
    return SettingsService.to_public_schema(setting)


@router.put("", response_model=UserSettingsRead)
def update_settings(
    payload: UserSettingsUpdate,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> UserSettingsRead:
    setting = SettingsService.update(session, current_user, payload)
    return SettingsService.to_public_schema(setting)


@router.post("/test-connection", response_model=TestConnectionResponse)
async def test_connection(
    payload: TestConnectionRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
) -> TestConnectionResponse:
    runtime = SettingsService.resolve_runtime_config(session, current_user)
    effective = runtime.model_copy(
        update={
            "api_key": payload.api_key or runtime.api_key,
            "api_base_url": payload.api_base_url or runtime.api_base_url,
            "model_name": payload.model_name or runtime.model_name,
            "temperature": payload.temperature if payload.temperature is not None else runtime.temperature,
            "max_tokens": payload.max_tokens if payload.max_tokens is not None else runtime.max_tokens,
            "stream_enabled": payload.stream_enabled if payload.stream_enabled is not None else runtime.stream_enabled,
        }
    )
    client = OpenAICompatibleLLMClient(effective)
    success, message = await client.test_connection()
    return TestConnectionResponse(success=success, message=message, model_name=effective.model_name)
