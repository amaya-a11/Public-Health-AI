"""
Core configuration settings loader for PublicHealth-AI backend.
Loads settings from environment variables and .env file.
"""

from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central settings loaded from environment / .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "PublicHealth-AI Backend"
    app_env: str = "development"
    debug: bool = True
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Databases
    mongodb_url: str = "mongodb://localhost:27017"
    mongodb_db_name: str = "publichealth_ai"
    chroma_db_dir: str = "./data/chroma_db"

    # Gemini API
    gemini_api_key: str = ""
    gemini_chat_model: str = "gemini-3.8-flash"
    gemini_embedding_model: str = "models/gemini-embedding-001"
    embedding_dim: int = 768

    # Security & Auth
    jwt_secret_key: str = "change-me-to-a-long-random-secret-key-at-least-32-chars"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 120
    # Fernet key for encrypting stored chat history; empty = derived from jwt_secret_key
    data_encryption_key: str = ""

    # Intent classification: rules decide when their cue score reaches this; otherwise the fallback
    # decides: "embedding" (k-NN on the question embedding, no extra API call), "llm" (asks Gemini,
    # one extra call, more accurate), or "none" (rules only)
    intent_fallback: str = "embedding"
    intent_rules_min_score: float = 3.0

    # Agent protocol (agents talk over HTTP; see app/agents/protocol.py)
    agent_base_url: str = ""          # empty = http://127.0.0.1:<api_port>
    agent_shared_secret: str = ""     # empty = derived from jwt_secret_key
    agent_timeout_seconds: float = 90.0

    # RAG Chunking
    chunk_size: int = 500
    chunk_overlap: int = 100
    top_k: int = 5
    # Chunks scoring below this cosine similarity are treated as irrelevant
    min_relevance_score: float = 0.65

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache()
def get_settings() -> Settings:
    return Settings()
