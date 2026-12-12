from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    
    APP_NAME: str = "Consolidation Scanner"
    APP_ENV: str = "production"
    API_V1_PREFIX: str = "/api/v1"
    SECRET_KEY: str = "CHANGE_ME"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    DATABASE_URL: str = "postgresql+psycopg2://cs_user:cs_pass@db:5432/consolidation_db"
    
    # This will hold the raw string from Render/Env
    CORS_ORIGINS: str = "http://localhost:5173"
    
    LOG_LEVEL: str = "INFO"
    MARKET_DATA_PROVIDER: str = "sample"
    PUBLIC_LIVE_MODE_ENABLED: bool = False
    
    UPSTOX_API_KEY: str = ""
    UPSTOX_API_SECRET: str = ""
    UPSTOX_REDIRECT_URI: str = ""
    UPSTOX_ACCESS_TOKEN: str = ""
    
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    
    ADSENSE_CLIENT_ID: str = ""
    ADSENSE_ENABLED: bool = False
    
    @field_validator("DATABASE_URL")
    @classmethod
    def fix_database_url(cls, v: str) -> str:
        # Fix for Render/Railway Postgres URLs
        if v.startswith("postgres://"):
            return v.replace("postgres://", "postgresql://", 1)
        return v

    @property
    def cors_origin_list(self) -> List[str]:
        # Safely split by comma and remove any accidental spaces or trailing slashes
        origins = [o.strip().rstrip("/") for o in self.CORS_ORIGINS.split(",") if o.strip()]
        return origins

@lru_cache
def get_settings() -> Settings:
    return Settings()

settings = get_settings()