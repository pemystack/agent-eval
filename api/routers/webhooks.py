import asyncio
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_current_tenant
from api.database import get_db
from api.models.eval_run import EvalRun
from api.models.eval_spec import EvalSpec
from api.runner.executor import execute_run

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


class WebhookEvalRequest(BaseModel):
    spec_id: UUID
    model: str | None = None
    provider: str | None = None
    temperature: float | None = None
    system_prompt: str | None = None
    fail_below: float = 0.0  # pass rate threshold (0-100)
    wait: bool = True  # wait for completion and return results


class WebhookEvalResponse(BaseModel):
    run_id: str
    status: str
    pass_rate: float | None = None
    passed: int | None = None
    failed: int | None = None
    total: int | None = None
    threshold: float
    threshold_met: bool


@router.post("/eval", response_model=WebhookEvalResponse)
async def webhook_eval(
    payload: WebhookEvalRequest,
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

    run_id = str(run.id)

    if not payload.wait:
        asyncio.create_task(execute_run(run_id))
        return WebhookEvalResponse(
            run_id=run_id,
            status="pending",
            threshold=payload.fail_below,
            threshold_met=True,
        )

    # Wait for completion
    await execute_run(run_id)

    # Reload run to get summary
    await db.refresh(run)
    summary = run.summary or {}
    total = summary.get("total", 0)
    passed = summary.get("passed", 0)
    pass_rate = (passed / total * 100) if total > 0 else 0.0
    threshold_met = pass_rate >= payload.fail_below

    response = WebhookEvalResponse(
        run_id=run_id,
        status=run.status,
        pass_rate=round(pass_rate, 1),
        passed=passed,
        failed=summary.get("failed", 0),
        total=total,
        threshold=payload.fail_below,
        threshold_met=threshold_met,
    )

    if not threshold_met:
        raise HTTPException(
            status_code=422,
            detail={
                "message": (
                    f"Pass rate {pass_rate:.1f}% below threshold {payload.fail_below}%"
                ),
                **response.model_dump(),
            },
        )

    return response
