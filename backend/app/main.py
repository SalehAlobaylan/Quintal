from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1 import analytics, assets, experiments, macro, mcp_hub, reports, strategies
from app.core.config import get_settings
from app.core.database import get_db
from app.workers.job_runner import start_worker, stop_worker

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    start_worker()
    try:
        yield
    finally:
        await stop_worker()


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="FinTech, Financial Markets & Economics Research Workbench API + MCP Server",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(assets.router)
app.include_router(macro.router)
app.include_router(strategies.router)
app.include_router(experiments.router)
app.include_router(analytics.router)
app.include_router(reports.router)
app.include_router(mcp_hub.mcp_protocol_router)
app.include_router(mcp_hub.mcp_hub_router)


@app.get("/health", tags=["system"])
async def health_check(db: AsyncSession = Depends(get_db)) -> dict:
    db_status = "ok"
    try:
        await db.execute(text("SELECT 1"))
    except Exception as exc:  # pragma: no cover
        db_status = f"error: {exc.__class__.__name__}"

    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "env": settings.quintal_env,
        "database": db_status,
        "worker": "postgres-skip-locked",
        "mcp_server": "quintal-mcp (/mcp active)",
    }


@app.get("/api/v1/meta", tags=["system"])
async def workspace_meta() -> dict:
    return {
        "name_en": "Quintal",
        "name_ar": "قنطار",
        "descriptor_en": "FinTech, Financial Markets & Economics Research Workbench",
        "descriptor_ar": "منصة أبحاث الأسواق المالية والاقتصاد والتقنية المالية",
        "default_market": "TADAWUL",
        "default_currency": "SAR",
        "default_timezone": "Asia/Riyadh",
    }
