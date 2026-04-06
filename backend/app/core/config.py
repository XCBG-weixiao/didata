from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
STORAGE_DIR = BACKEND_DIR / "storage"
DATABASE_FILE = STORAGE_DIR / "didata.db"
DEFAULT_FERNET_KEY = "42UGIwdusIICVUQSFPrczeIZG86s-tNsdGejdvLTSCw="


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "DataPilot"
    api_prefix: str = "/api"
    debug: bool = True

    secret_key: str = "replace-this-in-production"
    fernet_key: str = DEFAULT_FERNET_KEY
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7
    jwt_cookie_name: str = "didata_token"

    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:3000"])
    cors_origin_regex: str = (
        r"^https?://"
        r"(localhost|127\.0\.0\.1|0\.0\.0\.0|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)"
        r"(:\d+)?$"
    )

    database_url: str = f"sqlite:///{DATABASE_FILE.as_posix()}"
    storage_dir: str = str(STORAGE_DIR)
    uploads_dir: str = str(STORAGE_DIR / "uploads")
    artifacts_dir: str = str(STORAGE_DIR / "artifacts")

    default_admin_username: str = "admin"
    default_admin_password: str = "crj"
    default_model_name: str = "gpt-4o-mini"
    default_base_url: str = "https://api.openai.com/v1"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    Path(settings.storage_dir).mkdir(parents=True, exist_ok=True)
    Path(settings.uploads_dir).mkdir(parents=True, exist_ok=True)
    Path(settings.artifacts_dir).mkdir(parents=True, exist_ok=True)
    return settings
