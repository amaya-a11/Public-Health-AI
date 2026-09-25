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

    # Security & Auth
    jwt_secret_key: str = "change-me-to-a-long-random-secret-key-at-least-32-chars"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 120

    # RAG Chunking
    chunk_size: int = 500
    chunk_overlap: int = 100
    top_k: int = 5

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache()
def get_settings() -> Settings:
    return Settings()
