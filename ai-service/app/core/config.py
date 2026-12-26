from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    port: int = 8000
    ai_service_api_key: str = "dev_internal_ai_key"
    allowed_origins: str = "http://localhost:5000"

    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    github_token: str = ""

    database_url: str = ""
    db_pool_min_size: int = 1
    db_pool_max_size: int = 10
    db_connect_timeout: int = 10

    embedding_model: str = "all-MiniLM-L6-v2"
    embedding_dim: int = 384
    max_file_size_bytes: int = 250_000
    chunk_max_lines: int = 80
    chunk_overlap_lines: int = 15

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
