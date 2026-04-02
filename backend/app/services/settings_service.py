from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.security import decrypt_secret, encrypt_secret, mask_secret
from app.models import User, UserSetting
from app.schemas.settings import RuntimeLLMSettings, UserSettingsRead, UserSettingsUpdate


class SettingsService:
    @staticmethod
    def get_or_create(session: Session, user: User) -> UserSetting:
        setting = session.exec(select(UserSetting).where(UserSetting.user_id == user.id)).first()
        if setting:
            return setting

        defaults = get_settings()
        setting = UserSetting(
            user_id=user.id,
            api_base_url=defaults.default_base_url,
            model_name=defaults.default_model_name,
            stream_enabled=True,
            temperature=0.2,
            max_tokens=1200,
        )
        session.add(setting)
        session.commit()
        session.refresh(setting)
        return setting

    @staticmethod
    def to_public_schema(setting: UserSetting) -> UserSettingsRead:
        api_key = decrypt_secret(setting.encrypted_api_key)
        return UserSettingsRead(
            id=setting.id,
            api_base_url=setting.api_base_url,
            model_name=setting.model_name,
            stream_enabled=setting.stream_enabled,
            temperature=setting.temperature,
            max_tokens=setting.max_tokens,
            has_api_key=bool(api_key),
            api_key_masked=mask_secret(api_key),
        )

    @staticmethod
    def update(session: Session, user: User, payload: UserSettingsUpdate) -> UserSetting:
        setting = SettingsService.get_or_create(session, user)

        if payload.clear_api_key:
            setting.encrypted_api_key = None
        elif payload.api_key:
            setting.encrypted_api_key = encrypt_secret(payload.api_key)

        if payload.api_base_url is not None:
            setting.api_base_url = payload.api_base_url.rstrip("/")
        if payload.model_name is not None:
            setting.model_name = payload.model_name
        if payload.stream_enabled is not None:
            setting.stream_enabled = payload.stream_enabled
        if payload.temperature is not None:
            setting.temperature = payload.temperature
        if payload.max_tokens is not None:
            setting.max_tokens = payload.max_tokens

        session.add(setting)
        session.commit()
        session.refresh(setting)
        return setting

    @staticmethod
    def resolve_runtime_config(session: Session, user: User) -> RuntimeLLMSettings:
        setting = SettingsService.get_or_create(session, user)
        return RuntimeLLMSettings(
            api_key=decrypt_secret(setting.encrypted_api_key),
            api_base_url=setting.api_base_url.rstrip("/"),
            model_name=setting.model_name,
            stream_enabled=setting.stream_enabled,
            temperature=setting.temperature,
            max_tokens=setting.max_tokens,
        )
