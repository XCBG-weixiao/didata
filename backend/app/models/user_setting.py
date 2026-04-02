from sqlmodel import Field, SQLModel

from app.models.base import TimestampMixin


class UserSetting(TimestampMixin, SQLModel, table=True):
    __tablename__ = "user_settings"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="users.id", unique=True, index=True)
    encrypted_api_key: str | None = None
    api_base_url: str = Field(default="https://api.openai.com/v1", max_length=255)
    model_name: str = Field(default="gpt-4o-mini", max_length=128)
    stream_enabled: bool = Field(default=True)
    temperature: float | None = Field(default=0.2)
    max_tokens: int | None = Field(default=1200)
