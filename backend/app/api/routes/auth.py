from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlmodel import Session

from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.session import get_session
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, RegisterResponse, UserPublic
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest, response: Response, session: Session = Depends(get_session)) -> AuthResponse:
    user = AuthService.authenticate_user(session, payload.username, payload.password)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="用户名或密码错误。")

    session_version = AuthService.begin_session(session, user)
    token = create_access_token(str(user.id), {"username": user.username, "session_version": session_version})
    response.set_cookie(
        key=settings.jwt_cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=False,
        max_age=settings.access_token_expire_minutes * 60,
    )
    return AuthResponse(user=UserPublic.model_validate(user))


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, session: Session = Depends(get_session)) -> RegisterResponse:
    user = AuthService.register_user(
        session,
        username=payload.username,
        password=payload.password,
        display_name=payload.display_name,
    )
    return RegisterResponse(
        user=UserPublic.model_validate(user),
        message="注册成功，请使用新账号登录。",
    )


@router.post("/logout")
def logout(response: Response) -> dict[str, str]:
    response.delete_cookie(key=settings.jwt_cookie_name, httponly=True, samesite="lax", secure=False)
    return {"message": "已退出登录。"}
