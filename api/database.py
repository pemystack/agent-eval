import ssl as _ssl
from collections.abc import AsyncGenerator
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from api.config import settings

db_url = settings.database_url
if db_url.startswith("postgresql://") or db_url.startswith("postgres://"):
    db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1).replace(
        "postgres://", "postgresql+asyncpg://", 1
    )

# asyncpg does not accept sslmode or ssl as query params — strip them
# and pass SSL context via connect_args instead
connect_args: dict = {}
parsed = urlparse(db_url)
if parsed.query:
    params = parse_qs(parsed.query)
    needs_ssl = params.pop("sslmode", None) or params.pop("ssl", None)
    if needs_ssl or ".neon.tech" in db_url:
        connect_args["ssl"] = _ssl.create_default_context()
    db_url = urlunparse(parsed._replace(query=urlencode(params, doseq=True)))
elif ".neon.tech" in db_url:
    connect_args["ssl"] = _ssl.create_default_context()

engine = create_async_engine(db_url, echo=False, connect_args=connect_args)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session() as session:
        yield session
