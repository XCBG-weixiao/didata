from pydantic import BaseModel, ConfigDict


class UserSettingsRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    api_base_url: str
    model_name: str
    stream_enabled: bool
    temperature: float | None
    max_tokens: int | None
    has_api_key: bool
    api_key_masked: str | None


class UserSettingsUpdate(BaseModel):
    api_key: str | None = None
    clear_api_key: bool = False
    api_base_url: str | None = None
    model_name: str | None = None
    stream_enabled: bool | None = None
    temperature: float | None = None
    max_tokens: int | None = None


class RuntimeLLMSettings(BaseModel):
    api_key: str | None
    api_base_url: str
    model_name: str
    stream_enabled: bool
    temperature: float | None
    max_tokens: int | None


class TestConnectionRequest(BaseModel):
    api_key: str | None = None
    api_base_url: str | None = None
    model_name: str | None = None
    temperature: float | None = None
    max_tokens: int | None = None
    stream_enabled: bool | None = None


class TestConnectionResponse(BaseModel):
    success: bool
    message: str
    model_name: str | None = None
