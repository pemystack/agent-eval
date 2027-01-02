import uuid

from fastapi import Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.config import settings
from api.database import get_db
from api.models.api_key import ApiKey


async def get_current_tenant(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> uuid.UUID:
    key = request.headers.get("X-API-Key", "")
    if not key:
        raise HTTPException(status_code=401, detail="API key required")

    if settings.agent_eval_api_key and key == settings.agent_eval_api_key:
        result = await db.execute(
            select(ApiKey).where(ApiKey.is_admin.is_(True), ApiKey.is_active.is_(True))
        )
        admin = result.scalar_one_or_none()
        if admin:
            return admin.id
        raise HTTPException(
            status_code=401, detail="Admin key not configured in database"
        )

    key_hash = ApiKey.hash_key(key)
    result = await db.execute(
        select(ApiKey).where(ApiKey.key_hash == key_hash, ApiKey.is_active.is_(True))
    )
    api_key = result.scalar_one_or_none()
    if not api_key:
        raise HTTPException(status_code=401, detail="Invalid API key")
    return api_key.id


async def get_admin_tenant(
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> uuid.UUID:
    tenant_id = await get_current_tenant(request, db)
    result = await db.execute(
        select(ApiKey).where(ApiKey.id == tenant_id, ApiKey.is_admin.is_(True))
    )
    if not result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="Admin access required")
    return tenant_id
