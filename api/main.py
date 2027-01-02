from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from api.config import settings
from api.database import Base, engine
from api.models import EvalResult, EvalRun, EvalSpec  # noqa: F401
from api.routers import compare, reports, results, runs, security, specs


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


app = FastAPI(
    title="Agent Eval",
    version="0.1.0",
    lifespan=lifespan,
)

OPEN_PATHS = {"/api/health", "/api/auth/verify", "/docs", "/openapi.json"}


class ApiKeyMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if (
            not settings.agent_eval_api_key
            or request.url.path in OPEN_PATHS
            or not request.url.path.startswith("/api/")
            or request.method == "OPTIONS"
        ):
            return await call_next(request)
        key = request.headers.get("X-API-Key", "")
        if key != settings.agent_eval_api_key:
            return JSONResponse(status_code=401, content={"detail": "Invalid API key"})
        return await call_next(request)


app.add_middleware(ApiKeyMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(specs.router, prefix="/api")
app.include_router(runs.router, prefix="/api")
app.include_router(results.router, prefix="/api")
app.include_router(compare.router, prefix="/api")
app.include_router(reports.router, prefix="/api")
app.include_router(security.router, prefix="/api")


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/auth/verify")
async def verify_api_key(request: Request):
    if not settings.agent_eval_api_key:
        return {"valid": True}
    key = request.headers.get("X-API-Key", "")
    if key == settings.agent_eval_api_key:
        return {"valid": True}
    return JSONResponse(status_code=401, content={"valid": False})
