from datetime import UTC, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_current_tenant
from api.database import get_db
from api.models.eval_result import EvalResult
from api.models.eval_run import EvalRun
from api.models.eval_spec import EvalSpec
from api.schemas.eval import ReportResponse, ResultResponse

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/{run_id}", response_model=ReportResponse)
async def generate_report(
    run_id: UUID,
    tenant_id: UUID = Depends(get_current_tenant),
    db: AsyncSession = Depends(get_db),
):
    run = await db.get(EvalRun, run_id)
    if not run or run.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="Run not found")

    spec = await db.get(EvalSpec, run.spec_id)
    if not spec:
        raise HTTPException(status_code=404, detail="Spec not found")

    results = (
        (
            await db.execute(
                select(EvalResult)
                .where(EvalResult.run_id == run_id)
                .order_by(EvalResult.task_index)
            )
        )
        .scalars()
        .all()
    )

    model_name = run.model_config_snapshot.get("model", "unknown")

    return ReportResponse(
        spec_name=spec.name,
        run_id=str(run.id),
        status=run.status,
        model=str(model_name),
        generated_at=datetime.now(UTC).isoformat(),
        summary=run.summary,
        results=[ResultResponse.model_validate(r) for r in results],
    )


@router.get("/{run_id}/export")
async def export_report(
    run_id: UUID,
    tenant_id: UUID = Depends(get_current_tenant),
    db: AsyncSession = Depends(get_db),
):
    run = await db.get(EvalRun, run_id)
    if not run or run.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="Run not found")

    spec = await db.get(EvalSpec, run.spec_id)
    if not spec:
        raise HTTPException(status_code=404, detail="Spec not found")

    results = (
        (
            await db.execute(
                select(EvalResult)
                .where(EvalResult.run_id == run_id)
                .order_by(EvalResult.task_index)
            )
        )
        .scalars()
        .all()
    )

    model_name = run.model_config_snapshot.get("model", "unknown")

    report = {
        "agent_eval_report": {
            "version": "1.0",
            "generated_at": datetime.now(UTC).isoformat(),
            "spec": {
                "name": spec.name,
                "description": spec.description,
                "agent_config": spec.agent_config,
                "task_count": len(spec.tasks),
            },
            "run": {
                "id": str(run.id),
                "status": run.status,
                "model": str(model_name),
                "started_at": (run.started_at.isoformat() if run.started_at else None),
                "completed_at": (
                    run.completed_at.isoformat() if run.completed_at else None
                ),
                "summary": run.summary,
            },
            "results": [
                {
                    "task_index": r.task_index,
                    "input": r.input,
                    "expected_output": r.expected_output,
                    "actual_output": r.actual_output,
                    "passed": r.passed,
                    "score": r.score,
                    "error": r.error,
                    "latency_ms": r.latency_ms,
                    "tokens_used": r.tokens_used,
                    "tool_calls": r.tool_calls,
                    "assertions": r.assertions,
                    "trace": r.trace,
                }
                for r in results
            ],
        }
    }

    return JSONResponse(
        content=report,
        headers={
            "Content-Disposition": (f'attachment; filename="eval-report-{run_id}.json"')
        },
    )
