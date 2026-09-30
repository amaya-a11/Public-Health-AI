"""
PublicHealth-AI FastAPI Application Entrypoint.

Provides evidence-grounded public health information & multi-agent RAG workflow with RBAC.
"""

import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.core.config import get_settings
from app.db.mongodb import connect_to_mongo, close_mongo_connection
from app.api.v1.router import api_v1_router
from app.api.v1.endpoints import (
    auth as auth_endpoint,
    chat as chat_endpoint,
    status as status_endpoint,
    knowledge as knowledge_endpoint,
    evidence as evidence_endpoint,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("publichealth_ai")
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing %s services (env=%s)...", settings.app_name, settings.app_env)
    if settings.jwt_secret_key.startswith("change-me") or len(settings.jwt_secret_key) < 32:
        if settings.app_env.lower() == "production":
            raise RuntimeError("JWT_SECRET_KEY is the placeholder or too short; refusing to start in production.")
        logger.warning("SECURITY: JWT_SECRET_KEY is the placeholder or too short. Anyone could forge logins. "
                       "Set a long random value in .env.")
    await connect_to_mongo()
    yield
    logger.info("Closing database connections...")
    await close_mongo_connection()


app = FastAPI(
    title=settings.app_name,
    description=(
        "Evidence-Grounded Public Health Information & Multi-Agent RAG Assistant. "
        "Provides verified public health guidance — not a diagnostic or prescription system."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

@app.exception_handler(PyMongoError)
async def database_unavailable(request, exc):
    """Database unreachable (e.g. network or Atlas IP access list): a clear 503, not a 500 crash."""
    logger.error("Database error on %s %s: %s", request.method, request.url.path, type(exc).__name__)
    return JSONResponse(status_code=503, content={
        "detail": "The database is temporarily unreachable. Please try again in a moment."})


@app.middleware("http")
async def security_headers(request, call_next):
    """Basic browser-side protections on every response."""
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    return response


# Configure CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ] + settings.cors_origin_list,
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register API v1 Main Router
app.include_router(api_v1_router)

# Register Aliases for React Frontend direct path compatibility
app.include_router(auth_endpoint.router, prefix="/api")
app.include_router(chat_endpoint.router, prefix="/api")
app.include_router(status_endpoint.router, prefix="/api")
app.include_router(knowledge_endpoint.router, prefix="/api")
app.include_router(evidence_endpoint.router, prefix="/api")


@app.get("/health", tags=["system"])
async def root_health():
    """Simple readiness health check for monitoring and frontend probes."""
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": "1.0.0",
        "environment": settings.app_env,
        "message": "Evidence-grounded public health assistant backend API is active."
    }


@app.get("/", tags=["system"])
async def root():
    """Root endpoint redirecting to interactive documentation."""
    return {
        "service": settings.app_name,
        "docs": "/docs",
        "health": "/health",
        "api_v1": "/api/v1"
    }
