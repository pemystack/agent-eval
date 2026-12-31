from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.database import get_db
from api.models.eval_spec import EvalSpec
from api.schemas.eval import SpecCreate, SpecResponse, SpecUpdate

router = APIRouter(prefix="/specs", tags=["specs"])


@router.post("", response_model=SpecResponse, status_code=201)
async def create_spec(payload: SpecCreate, db: AsyncSession = Depends(get_db)):
    spec = EvalSpec(
        name=payload.name,
        description=payload.description,
        agent_config=payload.agent_config.model_dump(),
        tasks=[t.model_dump() for t in payload.tasks],
    )
    db.add(spec)
    await db.commit()
    await db.refresh(spec)
    return spec


@router.get("", response_model=list[SpecResponse])
async def list_specs(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(EvalSpec).order_by(EvalSpec.created_at.desc()))
    return result.scalars().all()


@router.get("/{spec_id}", response_model=SpecResponse)
async def get_spec(spec_id: UUID, db: AsyncSession = Depends(get_db)):
    spec = await db.get(EvalSpec, spec_id)
    if not spec:
        raise HTTPException(status_code=404, detail="Spec not found")
    return spec


@router.patch("/{spec_id}", response_model=SpecResponse)
async def update_spec(
    spec_id: UUID,
    payload: SpecUpdate,
    db: AsyncSession = Depends(get_db),
):
    spec = await db.get(EvalSpec, spec_id)
    if not spec:
        raise HTTPException(status_code=404, detail="Spec not found")
    update_data = payload.model_dump(exclude_unset=True)
    if "agent_config" in update_data and update_data["agent_config"] is not None:
        update_data["agent_config"] = payload.agent_config.model_dump()
    if "tasks" in update_data and update_data["tasks"] is not None:
        update_data["tasks"] = [t.model_dump() for t in payload.tasks]
    for key, value in update_data.items():
        setattr(spec, key, value)
    await db.commit()
    await db.refresh(spec)
    return spec


@router.delete("/{spec_id}", status_code=204)
async def delete_spec(spec_id: UUID, db: AsyncSession = Depends(get_db)):
    spec = await db.get(EvalSpec, spec_id)
    if not spec:
        raise HTTPException(status_code=404, detail="Spec not found")
    await db.delete(spec)
    await db.commit()
