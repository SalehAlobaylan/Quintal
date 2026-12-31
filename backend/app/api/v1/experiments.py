from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.schemas import (
    EquityPointOut,
    RunBacktestRequest,
    RunDetailOut,
    RunSummaryOut,
    TradeOut,
)
from app.core.database import get_db
from app.data.service import compute_snapshot_hash, load_candles_df, sync_asset_candles
from app.db.models import ExperimentRun, RunEquityPoint, RunTrade, StrategyVersion
from app.engine.backtester import BacktestConfig, run_dsl_backtest, run_python_backtest

router = APIRouter(prefix="/api/v1/runs", tags=["experiments"])


async def _strategy_meta_map(
    db: AsyncSession, version_ids: list[UUID]
) -> dict[UUID, tuple[str, str, int]]:
    if not version_ids:
        return {}
    res = await db.execute(
        select(StrategyVersion)
        .options(selectinload(StrategyVersion.strategy))
        .where(StrategyVersion.id.in_(version_ids))
    )
    out: dict[UUID, tuple[str, str, int]] = {}
    for v in res.scalars().all():
        sname = v.strategy.name if v.strategy else "Strategy"
        smode = v.strategy.mode if v.strategy else "dsl"
        out[v.id] = (sname, smode, v.version_number)
    return out


def _to_summary(
    run: ExperimentRun, meta: tuple[str, str, int] | None = None
) -> RunSummaryOut:
    return RunSummaryOut(
        id=run.id,
        strategy_version_id=run.strategy_version_id,
        strategy_name=meta[0] if meta else None,
        strategy_mode=meta[1] if meta else None,
        version_number=meta[2] if meta else None,
        run_type=run.run_type,
        status=run.status,
        tickers=run.tickers,
        benchmark_ticker=run.benchmark_ticker,
        timeframe=run.timeframe,
        start_date=run.start_date,
        end_date=run.end_date,
        config=run.config or {},
        data_snapshot_hash=run.data_snapshot_hash,
        metrics=run.metrics or {},
        created_at=run.created_at,
        completed_at=run.completed_at,
    )


@router.get("", response_model=list[RunSummaryOut])
async def list_runs(db: AsyncSession = Depends(get_db)) -> list[RunSummaryOut]:
    res = await db.execute(select(ExperimentRun).order_by(ExperimentRun.created_at.desc()).limit(50))
    runs = res.scalars().all()
    meta_map = await _strategy_meta_map(db, list({r.strategy_version_id for r in runs}))
    return [_to_summary(r, meta_map.get(r.strategy_version_id)) for r in runs]


@router.get("/{run_id}", response_model=RunDetailOut)
async def get_run_detail(run_id: UUID, db: AsyncSession = Depends(get_db)) -> RunDetailOut:
    res = await db.execute(
        select(ExperimentRun)
        .options(selectinload(ExperimentRun.equity_points), selectinload(ExperimentRun.trades))
        .where(ExperimentRun.id == run_id)
    )
    run = res.scalar_one_or_none()
    if run is None:
        raise HTTPException(status_code=404, detail="Experiment run not found")

    meta_map = await _strategy_meta_map(db, [run.strategy_version_id])
    eq_sorted = sorted(run.equity_points, key=lambda p: p.ts)
    tr_sorted = sorted(run.trades, key=lambda t: t.entry_ts)
    summary = _to_summary(run, meta_map.get(run.strategy_version_id))
    return RunDetailOut(
        **summary.model_dump(),
        equity_points=[
            EquityPointOut(
                ts=p.ts,
                equity=p.equity,
                cash=p.cash,
                drawdown_pct=p.drawdown_pct,
                benchmark_equity=p.benchmark_equity,
            )
            for p in eq_sorted
        ],
        trades=[
            TradeOut(
                id=t.id,
                ticker=t.ticker,
                side=t.side,
                entry_ts=t.entry_ts,
                exit_ts=t.exit_ts,
                entry_price=t.entry_price,
                exit_price=t.exit_price,
                quantity=t.quantity,
                commission=t.commission,
                slippage=t.slippage,
                pnl=t.pnl,
                pnl_pct=t.pnl_pct,
                holding_days=t.holding_days,
                exit_reason=t.exit_reason,
                indicator_snapshot=t.indicator_snapshot or {},
            )
            for t in tr_sorted
        ],
    )


@router.post("/backtest", response_model=RunDetailOut, status_code=201)
async def execute_backtest(
    payload: RunBacktestRequest, db: AsyncSession = Depends(get_db)
) -> RunDetailOut:
    if payload.start_date >= payload.end_date:
        raise HTTPException(status_code=400, detail="start_date must be before end_date")

    ver_res = await db.execute(
        select(StrategyVersion)
        .options(selectinload(StrategyVersion.strategy))
        .where(StrategyVersion.id == payload.strategy_version_id)
    )
    version = ver_res.scalar_one_or_none()
    if version is None:
        raise HTTPException(status_code=404, detail="Strategy version not found")

    mode = version.strategy.mode if version.strategy else ("python" if version.python_code else "dsl")
    if mode == "dsl" and (not version.entry_dsl or not version.exit_dsl):
        raise HTTPException(status_code=400, detail="DSL strategy version is missing equations")
    if mode == "python" and not version.python_code:
        raise HTTPException(status_code=400, detail="Python strategy version is missing code")

    ticker = payload.ticker.strip().upper()
    df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
    if df.empty and payload.auto_sync_data:
        await sync_asset_candles(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
        df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, payload.timeframe)

    if df.empty:
        raise HTTPException(
            status_code=422,
            detail=f"No market data found for '{ticker}' between {payload.start_date} and {payload.end_date}. Sync data in Data Hub first.",
        )

    bench_df = None
    bench_ticker = payload.benchmark_ticker.strip().upper() if payload.benchmark_ticker else None
    if bench_ticker:
        bench_df = await load_candles_df(
            db, bench_ticker, payload.start_date, payload.end_date, payload.timeframe
        )
        if bench_df.empty and payload.auto_sync_data:
            try:
                await sync_asset_candles(
                    db, bench_ticker, payload.start_date, payload.end_date, payload.timeframe
                )
                bench_df = await load_candles_df(
                    db, bench_ticker, payload.start_date, payload.end_date, payload.timeframe
                )
            except Exception:
                bench_df = None

    bt_config = BacktestConfig(
        initial_capital=payload.initial_capital,
        commission_pct=payload.commission_pct,
        slippage_bps=payload.slippage_bps,
        max_position_pct=payload.max_position_pct,
        stop_loss_pct=payload.stop_loss_pct,
        take_profit_pct=payload.take_profit_pct,
        trailing_stop_pct=payload.trailing_stop_pct,
        execution_timing=payload.execution_timing,
    )

    try:
        if mode == "python":
            merged_params = dict(version.default_params or {})
            if payload.params_override:
                merged_params.update(payload.params_override)
            output = run_python_backtest(
                df=df,
                ticker=ticker,
                python_code=version.python_code or "",
                params=merged_params,
                config=bt_config,
                benchmark_df=bench_df,
            )
        else:
            output = run_dsl_backtest(
                df=df,
                ticker=ticker,
                entry_dsl=version.entry_dsl or "",
                exit_dsl=version.exit_dsl or "",
                config=bt_config,
                benchmark_df=bench_df,
            )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    run = ExperimentRun(
        strategy_version_id=version.id,
        run_type="backtest",
        status="completed",
        tickers=[ticker],
        benchmark_ticker=bench_ticker,
        timeframe=payload.timeframe,
        start_date=payload.start_date,
        end_date=payload.end_date,
        config=payload.model_dump(mode="json"),
        data_snapshot_hash=compute_snapshot_hash(df),
        metrics=output.metrics,
        completed_at=datetime.now(timezone.utc),
    )
    db.add(run)
    await db.flush()

    db.add_all(
        [
            RunEquityPoint(
                run_id=run.id,
                ts=pt["ts"],
                equity=pt["equity"],
                cash=pt["cash"],
                drawdown_pct=pt["drawdown_pct"],
                benchmark_equity=pt["benchmark_equity"],
            )
            for pt in output.equity_points
        ]
    )
    db.add_all(
        [
            RunTrade(
                run_id=run.id,
                ticker=t["ticker"],
                side=t["side"],
                entry_ts=t["entry_ts"],
                exit_ts=t["exit_ts"],
                entry_price=t["entry_price"],
                exit_price=t["exit_price"],
                quantity=t["quantity"],
                commission=t["commission"],
                slippage=t["slippage"],
                pnl=t["pnl"],
                pnl_pct=t["pnl_pct"],
                holding_days=t["holding_days"],
                exit_reason=t["exit_reason"],
                indicator_snapshot=t["indicator_snapshot"],
            )
            for t in output.trades
        ]
    )
    await db.commit()
    return await get_run_detail(run.id, db)
