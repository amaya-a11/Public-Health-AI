"""
System Status & Service Health Check API Endpoint.
"""

from fastapi import APIRouter
from app.core.config import get_settings
from app.db.mongodb import get_database
from app.db.chromadb import get_chroma_client

settings = get_settings()
router = APIRouter(prefix="/status", tags=["status"])


@router.get("/health")
async def detailed_health():
    """Health check for FastAPI, MongoDB Atlas, ChromaDB, and Gemini API services."""
    mongo_status = "offline"
    try:
        db = await get_database()
        if db is not None:
            await db.command("ping")
            mongo_status = "connected"
    except Exception as e:
        mongo_status = f"error: {str(e)}"

    chroma_status = "offline"
    try:
        client = get_chroma_client()
        client.heartbeat()
        chroma_status = "connected"
    except Exception as e:
        chroma_status = f"error: {str(e)}"

    gemini_status = "unconfigured"
    if settings.gemini_api_key:
        gemini_status = "configured"

    return {
        "status": "ok",
        "app": settings.app_name,
        "environment": settings.app_env,
        "services": {
            "fastapi": "running",
            "mongodb_atlas": mongo_status,
            "chromadb": chroma_status,
            "gemini_api": gemini_status
        }
    }
