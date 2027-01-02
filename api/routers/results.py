from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_current_tenant
from api.database import get_db
from api.models.eval_result import EvalResult
from api.schemas.eval import ResultResponse

router = APIRouter(prefix="/results", tags=["results"])


@router.get("", response_model=list[ResultResponse])
async def list_results(
    run_id: UUID,
    tenant_id: UUID = Depends(get_current_tenant),
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(EvalResult)
        .where(
            EvalResult.run_id == run_id,
            EvalResult.tenant_id == tenant_id,
        )
        .order_by(EvalResult.task_index)
    )
    result = await db.execute(query)
    return result.scalars().all()
