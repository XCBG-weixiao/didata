from sqlmodel import Session, select

from app.core.security import verify_password
from app.models import User


class AuthService:
    @staticmethod
    def authenticate_user(session: Session, username: str, password: str) -> User | None:
        user = session.exec(select(User).where(User.username == username)).first()
        if not user:
            return None
        if not verify_password(password, user.password_hash):
            return None
        return user
