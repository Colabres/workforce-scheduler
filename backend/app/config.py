
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict
from datetime import date

BACKEND_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BACKEND_DIR / "data"

DATA_DIR.mkdir(parents=True, exist_ok=True)

class Settings(BaseSettings):
    app_name: str = "Workforce Scheduler"

    database_url: str = (
        f"sqlite:///{(DATA_DIR / 'scheduler.db').as_posix()}"
    )
    
    demo_week_start: date = date(2026, 11, 30)

    secret_key: str
    token_expire_minutes: int = 480
    cookie_secure: bool = False

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        extra="ignore",
    )


settings = Settings()
