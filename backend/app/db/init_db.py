from sqlalchemy import inspect, text
from sqlmodel import SQLModel, Session, select

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import engine
from app.models import Artifact, Conversation, Message, TraceEvent, User, UserSetting


def ensure_schema_compatibility() -> None:
    with engine.begin() as connection:
        inspector = inspect(connection)
        user_columns = {column["name"] for column in inspector.get_columns("users")} if inspector.has_table("users") else set()
        if "session_version" not in user_columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0"))


def init_db() -> None:
    SQLModel.metadata.create_all(engine)
    ensure_schema_compatibility()

    settings = get_settings()

    with Session(engine) as session:
        existing_user = session.exec(select(User).where(User.username == settings.default_admin_username)).first()
        if existing_user:
            return

        user = User(
            username=settings.default_admin_username,
            display_name="原型管理员",
            password_hash=hash_password(settings.default_admin_password),
            is_active=True,
        )
        session.add(user)
        session.commit()
        session.refresh(user)

        user_setting = UserSetting(
            user_id=user.id,
            api_base_url=settings.default_base_url,
            model_name=settings.default_model_name,
            stream_enabled=True,
            temperature=0.2,
            max_tokens=1200,
        )
        session.add(user_setting)
        session.commit()
