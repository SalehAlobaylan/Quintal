from __future__ import annotations

from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.analytics import compare_runs
from app.api.v1.schemas import CompareRunsRequest
from app.core.database import get_db
from app.db.models import ExperimentRun, StrategyVersion
from app.reports.exporter import export_comparison_report, export_run_report

router = APIRouter(prefix="/api/v1/reports", tags=["research-exporter"])


class ExportCompareRequest(BaseModel):
    run_ids: list[UUID] = Field(..., min_length=2, max_length=6)
    format: Literal["markdown", "csv", "latex", "pdf"] = "markdown"


@router.get("/runs/{run_id}")
async def export_single_run(
    run_id: UUID,
    format: Literal["markdown", "csv", "latex", "pdf"] = Query(default="markdown"),
    db: AsyncSession = Depends(get_db),
) -> Response:
    res = await db.execute(
        select(ExperimentRun)
        .options(selectinload(ExperimentRun.trades))
        .where(ExperimentRun.id == run_id)
    )
    run = res.scalar_one_or_none()
    if run is None:
        raise HTTPException(status_code=404, detail="Experiment run not found")

    ver_res = await db.execute(
        select(StrategyVersion)
        .options(selectinload(StrategyVersion.strategy))
        .where(StrategyVersion.id == run.strategy_version_id)
    )
    ver = ver_res.scalar_one_or_none()

    run_dict = {
        "id": str(run.id),
        "strategy_name": ver.strategy.name if ver and ver.strategy else "Strategy",
        "strategy_mode": ver.strategy.mode if ver and ver.strategy else "dsl",
        "version_number": ver.version_number if ver else 1,
        "entry_dsl": ver.entry_dsl if ver else None,
        "exit_dsl": ver.exit_dsl if ver else None,
        "tickers": run.tickers,
        "benchmark_ticker": run.benchmark_ticker,
        "timeframe": run.timeframe,
        "start_date": run.start_date.isoformat(),
        "end_date": run.end_date.isoformat(),
        "data_snapshot_hash": run.data_snapshot_hash,
        "metrics": run.metrics or {},
    }
    trades_list = [
        {
            "id": t.id,
            "ticker": t.ticker,
            "side": t.side,
            "entry_ts": t.entry_ts.isoformat(),
            "exit_ts": t.exit_ts.isoformat() if t.exit_ts else None,
            "entry_price": t.entry_price,
            "exit_price": t.exit_price,
            "quantity": t.quantity,
            "commission": t.commission,
            "slippage": t.slippage,
            "pnl": t.pnl,
            "pnl_pct": t.pnl_pct,
            "holding_days": t.holding_days,
            "exit_reason": t.exit_reason,
            "indicator_snapshot": t.indicator_snapshot or {},
        }
        for t in sorted(run.trades, key=lambda x: x.entry_ts)
    ]

    content, media_type, filename = export_run_report(run_dict, trades_list, fmt=format)
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/compare")
async def export_comparison(
    payload: ExportCompareRequest, db: AsyncSession = Depends(get_db)
) -> Response:
    comparison = await compare_runs(CompareRunsRequest(run_ids=payload.run_ids), db)
    content, media_type, filename = export_comparison_report(comparison, fmt=payload.format)
    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
