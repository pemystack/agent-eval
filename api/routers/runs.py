import asyncio
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_current_tenant
from api.database import get_db
from api.models.eval_run import EvalRun
from api.models.eval_spec import EvalSpec
from api.runner.executor import execute_run
from api.schemas.eval import RunCreate, RunResponse

router = APIRouter(prefix="/runs", tags=["runs"])


@router.post("", response_model=RunResponse, status_code=201)
async def create_run(
    payload: RunCreate,
    tenant_id: UUID = Depends(get_current_tenant),
    db: AsyncSession = Depends(get_db),
):
    spec = await db.get(EvalSpec, payload.spec_id)
    if not spec or spec.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="Spec not found")

    config_snapshot = dict(spec.agent_config)
    if payload.model:
        config_snapshot["model"] = payload.model
    if payload.provider:
        config_snapshot["provider"] = payload.provider
    if payload.temperature is not None:
        config_snapshot["temperature"] = payload.temperature
    if payload.system_prompt is not None:
        config_snapshot["system_prompt"] = payload.system_prompt

    run = EvalRun(
        tenant_id=tenant_id,
        spec_id=spec.id,
        status="pending",
        model_config_snapshot=config_snapshot,
    )
    db.add(run)
    await db.commit()
    await db.refresh(run)

    asyncio.create_task(execute_run(str(run.id)))
    return run


@router.get("", response_model=list[RunResponse])
async def list_runs(
    spec_id: UUID | None = None,
    tenant_id: UUID = Depends(get_current_tenant),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(EvalRun)
        .where(EvalRun.tenant_id == tenant_id)
        .order_by(EvalRun.created_at.desc())
    )
    if spec_id:
        query = query.where(EvalRun.spec_id == spec_id)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{run_id}", response_model=RunResponse)
async def get_run(
    run_id: UUID,
    tenant_id: UUID = Depends(get_current_tenant),
    db: AsyncSession = Depends(get_db),
):
    run = await db.get(EvalRun, run_id)
    if not run or run.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="Run not found")
    return run


@router.delete("/{run_id}", status_code=204)
async def delete_run(
    run_id: UUID,
    tenant_id: UUID = Depends(get_current_tenant),
    db: AsyncSession = Depends(get_db),
):
    run = await db.get(EvalRun, run_id)
    if not run or run.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="Run not found")
    await db.delete(run)
    await db.commit()
