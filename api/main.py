import time
from collections import defaultdict
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.middleware.base import BaseHTTPMiddleware

from api.config import settings
from api.database import Base, engine, get_db
from api.models import ApiKey, EvalResult, EvalRun, EvalSpec  # noqa: F401
from api.routers import (
    admin,
    compare,
    reports,
    results,
    runs,
    security,
    specs,
    webhooks,
)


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

OPEN_PATHS = {
    "/api/health",
    "/api/auth/verify",
    "/api/access/request",
    "/docs",
    "/openapi.json",
}


class ApiKeyPresenceMiddleware(BaseHTTPMiddleware):
    """Fast reject for requests without an API key header."""

    async def dispatch(self, request: Request, call_next):
        if (
            request.url.path in OPEN_PATHS
            or not request.url.path.startswith("/api/")
            or request.method == "OPTIONS"
        ):
            return await call_next(request)
        key = request.headers.get("X-API-Key", "")
        if not key:
            return JSONResponse(status_code=401, content={"detail": "API key required"})
        return await call_next(request)


# In-memory rate limiter
_rate_buckets: dict[str, list[float]] = defaultdict(list)

RATE_LIMIT_REQUESTS = 60
RATE_LIMIT_WINDOW = 60
RUN_LIMIT = 10
RUN_LIMIT_WINDOW = 3600


def _check_rate(bucket_key: str, limit: int, window: int) -> bool:
    now = time.monotonic()
    timestamps = _rate_buckets[bucket_key]
    _rate_buckets[bucket_key] = [t for t in timestamps if now - t < window]
    if len(_rate_buckets[bucket_key]) >= limit:
        return False
    _rate_buckets[bucket_key].append(now)
    return True


class RateLimitMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        if (
            request.url.path in OPEN_PATHS
            or not request.url.path.startswith("/api/")
            or request.method == "OPTIONS"
        ):
            return await call_next(request)

        key = request.headers.get("X-API-Key", "anon")

        if (
            request.url.path == "/api/runs"
            and request.method == "POST"
            and not _check_rate(f"runs:{key}", RUN_LIMIT, RUN_LIMIT_WINDOW)
        ):
            return JSONResponse(
                status_code=429,
                content={"detail": f"Rate limit: max {RUN_LIMIT} runs per hour"},
            )

        if not _check_rate(f"req:{key}", RATE_LIMIT_REQUESTS, RATE_LIMIT_WINDOW):
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit: too many requests, try again later"},
            )

        return await call_next(request)


app.add_middleware(ApiKeyPresenceMiddleware)
app.add_middleware(RateLimitMiddleware)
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
app.include_router(webhooks.router, prefix="/api")
app.include_router(admin.router, prefix="/api")


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.post("/api/auth/verify")
async def verify_api_key(request: Request, db: AsyncSession = Depends(get_db)):
    key = request.headers.get("X-API-Key", "")
    if not key:
        return JSONResponse(status_code=401, content={"valid": False})
    # Check admin env var
    if settings.agent_eval_api_key and key == settings.agent_eval_api_key:
        return {"valid": True}
    # Check database
    key_hash = ApiKey.hash_key(key)
    result = await db.execute(
        select(ApiKey).where(ApiKey.key_hash == key_hash, ApiKey.is_active.is_(True))
    )
    if result.scalar_one_or_none():
        return {"valid": True}
    return JSONResponse(status_code=401, content={"valid": False})


class AccessRequest(BaseModel):
    name: str
    email: str
    use_case: str = ""


@app.post("/api/access/request")
async def request_access(payload: AccessRequest):
    if not settings.resend_api_key:
        return {"sent": False, "reason": "Email not configured"}

    import resend

    resend.api_key = settings.resend_api_key

    resend.Emails.send(
        {
            "from": "Agent Eval <noreply@legal.pemystack.com>",
            "to": [settings.contact_email],
            "reply_to": payload.email,
            "subject": f"Agent Eval Access Request - {payload.name}",
            "html": (
                f"<h2>Access Request</h2>"
                f"<p><strong>Name:</strong> {payload.name}</p>"
                f"<p><strong>Email:</strong> {payload.email}</p>"
                f"<p><strong>Use case:</strong> "
                f"{payload.use_case or 'Not specified'}</p>"
            ),
        }
    )
    return {"sent": True}
