from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.data.service import load_candles_df, sync_asset_candles
from app.db.models import Strategy, StrategyVersion
from app.engine.backtester import BacktestConfig, run_dsl_backtest, run_python_backtest
from app.learning.curriculum import LEARNING_MODULES, get_module_by_slug, render_module_rules

router = APIRouter(prefix="/api/v1/learning", tags=["learning-track"])


class PlaygroundRequest(BaseModel):
    slug: str
    ticker: str | None = None
    start_date: date = date(2022, 1, 1)
    end_date: date = date(2025, 12, 31)
    params: dict[str, Any] = Field(default_factory=dict)
    initial_capital: float = 100_000.0
    auto_sync_data: bool = True


class CloneModuleRequest(BaseModel):
    params: dict[str, Any] = Field(default_factory=dict)
    custom_name: str | None = None


@router.get("/modules")
async def list_learning_modules() -> list[dict[str, Any]]:
    return LEARNING_MODULES


@router.post("/playground")
async def run_learning_playground(
    payload: PlaygroundRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    mod = get_module_by_slug(payload.slug)
    if mod is None:
        raise HTTPException(status_code=404, detail=f"Learning module '{payload.slug}' not found")

    ticker = (payload.ticker or mod["default_ticker"]).strip().upper()
    rendered = render_module_rules(mod, payload.params)

    df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, "1d")
    if df.empty and payload.auto_sync_data:
        await sync_asset_candles(db, ticker, payload.start_date, payload.end_date, "1d")
        df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, "1d")
    if df.empty:
        raise HTTPException(
            status_code=422,
            detail=f"No market data available for '{ticker}' between {payload.start_date} and {payload.end_date}.",
        )

    cfg = BacktestConfig(initial_capital=payload.initial_capital)
    try:
        if rendered["mode"] == "python":
            out = run_python_backtest(
                df=df,
                ticker=ticker,
                python_code=rendered["python_code"],
                params=rendered["params"],
                config=cfg,
            )
        else:
            out = run_dsl_backtest(
                df=df,
                ticker=ticker,
                entry_dsl=rendered["entry_dsl"],
                exit_dsl=rendered["exit_dsl"],
                config=cfg,
            )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    # Sample equity curve cleanly to <= 250 points for snappy playground rendering
    eq = out.equity_points
    step = max(1, len(eq) // 250)
    sampled_eq = [
        {
            "date": pt["ts"].strftime("%Y-%m-%d"),
            "equity": round(float(pt["equity"]), 2),
            "drawdown_pct": round(float(pt["drawdown_pct"]), 2),
        }
        for pt in eq[::step]
    ]

    return {
        "slug": mod["slug"],
        "ticker": ticker,
        "rendered": rendered,
        "metrics": out.metrics,
        "equity_curve": sampled_eq,
        "num_trades": len(out.trades),
    }


@router.post("/clone/{slug}", status_code=201)
async def clone_learning_module(
    slug: str, payload: CloneModuleRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    mod = get_module_by_slug(slug)
    if mod is None:
        raise HTTPException(status_code=404, detail=f"Learning module '{slug}' not found")

    rendered = render_module_rules(mod, payload.params)
    strat = Strategy(
        name=(payload.custom_name or f"{mod['title_en']} (Cloned)").strip(),
        description=mod["summary_en"],
        mode=rendered["mode"],
        category=mod["category"],
        is_template=False,
        tags=["learning", mod["slug"]],
    )
    ver = StrategyVersion(
        strategy=strat,
        version_number=1,
        entry_dsl=rendered["entry_dsl"],
        exit_dsl=rendered["exit_dsl"],
        python_code=rendered["python_code"],
        default_params=rendered["params"],
        parsed_ast_meta={"source_module": mod["slug"]},
    )
    db.add(strat)
    db.add(ver)
    await db.commit()
    return {
        "strategy_id": str(strat.id),
        "strategy_version_id": str(ver.id),
        "name": strat.name,
        "mode": strat.mode,
    }
