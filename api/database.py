import ssl as _ssl
from collections.abc import AsyncGenerator
from urllib.parse import urlparse, urlunparse

from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from api.config import settings

db_url = settings.database_url
if db_url.startswith("postgresql://") or db_url.startswith("postgres://"):
    db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1).replace(
        "postgres://", "postgresql+asyncpg://", 1
    )

# asyncpg only accepts a few query params (host, port, user, password,
# database, ssl). Neon URLs include libpq params (sslmode, channel_binding,
# etc.) that cause TypeError. Strip ALL query params and handle SSL via
# connect_args.
connect_args: dict = {}
parsed = urlparse(db_url)
has_ssl_param = "sslmode" in parsed.query or "ssl" in parsed.query
if parsed.query:
    db_url = urlunparse(parsed._replace(query=""))
if has_ssl_param or ".neon.tech" in db_url:
    connect_args["ssl"] = _ssl.create_default_context()

engine = create_async_engine(db_url, echo=False, connect_args=connect_args)
async_session = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session() as session:
        yield session
