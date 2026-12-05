"""Runtime settings from environment / .env (never committed). Safe demo defaults."""
from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(ROOT / ".env", Path(__file__).with_name(".env")), extra="ignore")

    cih_mode: str = "inprocess"
    cih_base_url: str = "http://localhost:8100"
    cih_api_key: str = "demo-key"
    platform_webhook_secret: str = "change-me-demo-secret"
    database_url: str = f"sqlite:///{(Path(__file__).parent / 'khlass.db').as_posix()}"
    cors_origins: str = "http://localhost:3000,http://localhost:3001"
    demo_start_date: str = "2027-01-04"
    demo_q1_turnover_centimes: int = 2_100_000

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
