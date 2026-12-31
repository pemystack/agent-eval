from fastapi import APIRouter

from api.security_scenarios import ALL_SECURITY_SCENARIOS

router = APIRouter(prefix="/security", tags=["security"])


@router.get("/scenarios")
async def list_scenarios():
    return {
        category: {
            "count": len(tasks),
            "tasks": tasks,
        }
        for category, tasks in ALL_SECURITY_SCENARIOS.items()
    }


@router.get("/scenarios/{category}")
async def get_scenario_category(category: str):
    tasks = ALL_SECURITY_SCENARIOS.get(category)
    if tasks is None:
        return {"error": f"Unknown category: {category}"}
    return {"category": category, "count": len(tasks), "tasks": tasks}
