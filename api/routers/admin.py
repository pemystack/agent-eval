import secrets
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_admin_tenant
from api.database import get_db
from api.models.api_key import ApiKey

router = APIRouter(prefix="/admin", tags=["admin"])


class CreateKeyRequest(BaseModel):
    owner_name: str
    owner_email: str


class KeyResponse(BaseModel):
    id: str
    key_prefix: str
    owner_name: str
    owner_email: str
    is_admin: bool
    is_active: bool
    created_at: str
    raw_key: str | None = None


class KeyListResponse(BaseModel):
    id: str
    key_prefix: str
    owner_name: str
    owner_email: str
    is_admin: bool
    is_active: bool
    created_at: str


@router.post("/keys", response_model=KeyResponse, status_code=201)
async def create_key(
    payload: CreateKeyRequest,
    _admin: UUID = Depends(get_admin_tenant),
    db: AsyncSession = Depends(get_db),
):
    raw_key = f"ae_{secrets.token_hex(24)}"
    key_hash = ApiKey.hash_key(raw_key)
    prefix = raw_key[:10]

    api_key = ApiKey(
        key_hash=key_hash,
        key_prefix=prefix,
        owner_name=payload.owner_name,
        owner_email=payload.owner_email,
    )
    db.add(api_key)
    await db.commit()
    await db.refresh(api_key)

    return KeyResponse(
        id=str(api_key.id),
        key_prefix=api_key.key_prefix,
        owner_name=api_key.owner_name,
        owner_email=api_key.owner_email,
        is_admin=api_key.is_admin,
        is_active=api_key.is_active,
        created_at=api_key.created_at.isoformat(),
        raw_key=raw_key,
    )


@router.get("/keys", response_model=list[KeyListResponse])
async def list_keys(
    _admin: UUID = Depends(get_admin_tenant),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ApiKey).order_by(ApiKey.created_at.desc()))
    keys = result.scalars().all()
    return [
        KeyListResponse(
            id=str(k.id),
            key_prefix=k.key_prefix,
            owner_name=k.owner_name,
            owner_email=k.owner_email,
            is_admin=k.is_admin,
            is_active=k.is_active,
            created_at=k.created_at.isoformat(),
        )
        for k in keys
    ]


@router.delete("/keys/{key_id}", status_code=204)
async def deactivate_key(
    key_id: UUID,
    _admin: UUID = Depends(get_admin_tenant),
    db: AsyncSession = Depends(get_db),
):
    api_key = await db.get(ApiKey, key_id)
    if not api_key:
        raise HTTPException(status_code=404, detail="Key not found")
    if api_key.is_admin:
        raise HTTPException(status_code=400, detail="Cannot deactivate admin key")
    api_key.is_active = False
    await db.commit()
