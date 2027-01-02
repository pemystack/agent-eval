from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = (
        "postgresql+asyncpg://agent_eval:agent_eval@localhost:5432/agent_eval"
    )
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    cors_origins: str = "http://localhost:5173"
    agent_eval_api_key: str = ""

    model_config = {"env_file": ".env", "extra": "ignore"}


settings = Settings()
