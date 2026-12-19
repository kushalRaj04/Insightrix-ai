from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(PROJECT_ROOT / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Insightrix AI"
    app_env: str = "development"
    sqlite_db_path: str = str(BACKEND_DIR / "echomind.db")
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Hindsight configuration (Official Open-Source default or Hindsight Cloud)
    hindsight_base_url: str = "http://localhost:8888"
    hindsight_api_key: str = ""
    hindsight_bank_id: str = "clouddesk-feedback-intelligence"
    hindsight_retain_mode: str = "chunks"
    hindsight_timeout_seconds: float = 300.0

    # LLM configuration (Groq free tier primary, Ollama local open-source fallback)
    llm_provider: str = "groq"  # "groq" or "ollama"
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_fallback_model: str = "qwen/qwen3.8-27b"

    ollama_base_url: str = "http://localhost:11434/v1"
    ollama_model: str = "qwen2.5:1.5b"

    def cors_origin_list(self) -> List[str]:
        raw = self.cors_origins.strip()
        if raw == "*":
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
