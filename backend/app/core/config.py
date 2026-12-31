from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file="../.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Quintal (قنطار)"
    app_version: str = "1.0.0"
    quintal_env: str = "development"
    quintal_cors_origins: str = "http://localhost:5173"
    quintal_api_key: str | None = None

    database_url: str = "postgresql+asyncpg://quintal:quintal@localhost:5432/quintal"
    database_url_sync: str = "postgresql+psycopg://quintal:quintal@localhost:5432/quintal"

    fred_api_key: str | None = None
    fred_api_host: str = "api.stlouisfed.org"
    fred_web_host: str = "fred.stlouisfed.org"
    worldbank_api_host: str = "api.worldbank.org"
    twelve_data_api_key: str | None = None
    eodhd_api_key: str | None = None

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.quintal_cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
