from fastapi import HTTPException, status
from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.security import hash_password, verify_password
from app.models import User, UserSetting


class AuthService:
    @staticmethod
    def authenticate_user(session: Session, username: str, password: str) -> User | None:
        user = session.exec(select(User).where(User.username == username)).first()
        if not user:
            return None
        if not verify_password(password, user.password_hash):
            return None
        return user

    @staticmethod
    def begin_session(session: Session, user: User) -> int:
        user.session_version += 1
        session.add(user)
        session.commit()
        session.refresh(user)
        return user.session_version

    @staticmethod
    def register_user(
        session: Session,
        username: str,
        password: str,
        display_name: str | None = None,
    ) -> User:
        normalized_username = username.strip()
        if not normalized_username:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="用户名不能为空。")
        if not password.strip():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="密码不能为空。")

        existing_user = session.exec(select(User).where(User.username == normalized_username)).first()
        if existing_user:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="用户名已存在。")

        user = User(
            username=normalized_username,
            display_name=(display_name or normalized_username).strip() or normalized_username,
            password_hash=hash_password(password),
            is_active=True,
        )
        session.add(user)
        session.commit()
        session.refresh(user)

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
        return user
