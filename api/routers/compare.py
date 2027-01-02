from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_current_tenant
from api.database import get_db
from api.models.eval_result import EvalResult
from api.models.eval_run import EvalRun
from api.schemas.eval import (
    CompareResponse,
    RunResponse,
    TaskComparison,
)

router = APIRouter(prefix="/compare", tags=["compare"])


@router.get("", response_model=CompareResponse)
async def compare_runs(
    run_a: UUID,
    run_b: UUID,
    tenant_id: UUID = Depends(get_current_tenant),
    db: AsyncSession = Depends(get_db),
):
    a = await db.get(EvalRun, run_a)
    b = await db.get(EvalRun, run_b)
    if not a or not b or a.tenant_id != tenant_id or b.tenant_id != tenant_id:
        raise HTTPException(status_code=404, detail="One or both runs not found")

    results_a = (
        (
            await db.execute(
                select(EvalResult)
                .where(EvalResult.run_id == run_a)
                .order_by(EvalResult.task_index)
            )
        )
        .scalars()
        .all()
    )

    results_b = (
        (
            await db.execute(
                select(EvalResult)
                .where(EvalResult.run_id == run_b)
                .order_by(EvalResult.task_index)
            )
        )
        .scalars()
        .all()
    )

    a_by_index = {r.task_index: r for r in results_a}
    b_by_index = {r.task_index: r for r in results_b}
    all_indices = sorted(set(a_by_index.keys()) | set(b_by_index.keys()))

    comparisons = []
    regressions = 0
    improvements = 0

    for idx in all_indices:
        ra = a_by_index.get(idx)
        rb = b_by_index.get(idx)

        a_passed = ra.passed if ra else None
        b_passed = rb.passed if rb else None
        a_score = ra.score if ra else None
        b_score = rb.score if rb else None

        is_regression = (a_passed is True and b_passed is False) or (
            a_score is not None and b_score is not None and b_score < a_score
        )
        is_improvement = (a_passed is False and b_passed is True) or (
            a_score is not None and b_score is not None and b_score > a_score
        )

        if is_regression:
            regressions += 1
        if is_improvement:
            improvements += 1

        comparisons.append(
            TaskComparison(
                task_index=idx,
                input=ra.input if ra else (rb.input if rb else ""),
                a_passed=a_passed,
                b_passed=b_passed,
                a_score=a_score,
                b_score=b_score,
                a_latency_ms=ra.latency_ms if ra else None,
                b_latency_ms=rb.latency_ms if rb else None,
                regression=is_regression,
                improvement=is_improvement,
            )
        )

    return CompareResponse(
        run_a=RunResponse.model_validate(a),
        run_b=RunResponse.model_validate(b),
        tasks=comparisons,
        summary={
            "total_tasks": len(all_indices),
            "regressions": regressions,
            "improvements": improvements,
            "unchanged": len(all_indices) - regressions - improvements,
        },
    )
