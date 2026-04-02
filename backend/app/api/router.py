from fastapi import APIRouter

from app.api.routes import artifacts, auth, conversations, settings, traces, uploads, users

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(settings.router)
api_router.include_router(conversations.router)
api_router.include_router(uploads.router)
api_router.include_router(artifacts.router)
api_router.include_router(traces.router)
