from fastapi import Header, HTTPException, status
from app.core.config import settings


async def verify_service_key(
    x_ai_service_key: str | None = Header(default=None, alias="X-AI-Service-Key"),
) -> None:
    if not x_ai_service_key or x_ai_service_key != settings.ai_service_api_key:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-AI-Service-Key",
        )
