"""
API v1 Router Consolidation.
"""

from fastapi import APIRouter
from app.api.v1.endpoints import auth, knowledge, chat, evidence, status

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(auth.router)
api_v1_router.include_router(knowledge.router)
api_v1_router.include_router(chat.router)
api_v1_router.include_router(evidence.router)
api_v1_router.include_router(status.router)
