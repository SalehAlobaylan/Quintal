from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
import pandas as pd
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.schemas import (
    CompareRunsRequest,
    CorrelationRequest,
    EventStudyRequest,
    MonteCarloRequest,
    ParameterSweepRequest,
    RegimeAttributionRequest,
    ResearchJobOut,
    WalkForwardRequest,
)
from app.core.database import get_db
from app.data.macro_providers import load_macro_series_pd, sync_macro_series
from app.data.service import load_candles_df, sync_asset_candles
from app.db.models import Asset, ExperimentRun, MarketCandle, ResearchJob, RobustnessResult, StrategyVersion
from app.engine.backtester import BacktestConfig
from app.engine.market_structure import compute_market_structure
from app.engine.econometrics import (
    compute_correlation_matrix,
    detect_regimes_and_attribute,
    run_event_study,
)
from app.engine.robustness import (
    run_monte_carlo,
    run_parameter_sweep,
    run_walk_forward,
)

router = APIRouter(prefix="/api/v1", tags=["analytics-robustness-econometrics"])


@router.get("/analytics/market-structure")
async def market_structure_endpoint(
    benchmark: str = Query(default="^TASI.SR"),
    slices: int = Query(default=11, ge=2, le=24),
    timeframe: str = Query(default="1d"),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Compute live Relative Rotation, Mantegna MST, Beeswarm metrics, and Regime Replay slices from PostgreSQL OHLCV."""
    assets_res = await db.execute(select(Asset).order_by(Asset.exchange, Asset.ticker))
    assets = list(assets_res.scalars().all())
    if len(assets) < 2:
        return {"source": "empty", "benchmark": benchmark, "snapshot_hash": None, "tickers": [], "slices": []}

    candles_by_ticker: dict[str, pd.DataFrame] = {}
    for asset in assets[:12]:
        rows = (
            await db.execute(
                select(
                    MarketCandle.ts,
                    MarketCandle.open,
                    MarketCandle.high,
                    MarketCandle.low,
                    MarketCandle.close,
                    MarketCandle.volume,
                )
                .where(MarketCandle.asset_id == asset.id, MarketCandle.timeframe == timeframe)
                .order_by(MarketCandle.ts.asc())
            )
        ).all()
        if len(rows) >= 20:
            df = pd.DataFrame(
                [
                    {
                        "ts": r.ts,
                        "open": float(r.open),
                        "high": float(r.high),
                        "low": float(r.low),
                        "close": float(r.close),
                        "volume": float(r.volume),
                    }
                    for r in rows
                ]
            ).set_index("ts")
            candles_by_ticker[asset.ticker] = df

    return compute_market_structure(
        candles_by_ticker=candles_by_ticker,
        benchmark_ticker=benchmark.strip().upper(),
        num_slices=slices,
    )


@router.post("/analytics/compare")
async def compare_runs(
    payload: CompareRunsRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    res = await db.execute(
        select(ExperimentRun)
        .options(selectinload(ExperimentRun.equity_points))
        .where(ExperimentRun.id.in_(payload.run_ids))
    )
    runs = res.scalars().all()
    if len(runs) < 2:
        raise HTTPException(status_code=404, detail="At least 2 valid experiment runs are required")

    run_by_id = {r.id: r for r in runs}
    ordered_runs = [run_by_id[rid] for rid in payload.run_ids if rid in run_by_id]

    ver_ids = list({r.strategy_version_id for r in ordered_runs})
    ver_res = await db.execute(
        select(StrategyVersion)
        .options(selectinload(StrategyVersion.strategy))
        .where(StrategyVersion.id.in_(ver_ids))
    )
    ver_map = {v.id: v for v in ver_res.scalars().all()}

    # Build normalized equity series (Base 100) merged by date
    merged_dates: dict[str, dict[str, Any]] = {}
    run_summaries: list[dict[str, Any]] = []

    for r in ordered_runs:
        ver = ver_map.get(r.strategy_version_id)
        sname = ver.strategy.name if ver and ver.strategy else "Strategy"
        vnum = ver.version_number if ver else 1
        label = f"{sname} v{vnum} ({','.join(r.tickers)})"
        rid_str = str(r.id)

        pts = sorted(r.equity_points, key=lambda p: p.ts)
        base_eq = pts[0].equity if pts and pts[0].equity > 0 else 100_000.0
        for p in pts:
            d_key = p.ts.strftime("%Y-%m-%d")
            if d_key not in merged_dates:
                merged_dates[d_key] = {"date": d_key}
            merged_dates[d_key][rid_str] = round((p.equity / base_eq) * 100.0, 2)

        run_summaries.append(
            {
                "id": rid_str,
                "label": label,
                "strategy_name": sname,
                "strategy_mode": ver.strategy.mode if ver and ver.strategy else "dsl",
                "version_number": vnum,
                "tickers": r.tickers,
                "start_date": r.start_date.isoformat(),
                "end_date": r.end_date.isoformat(),
                "entry_dsl": ver.entry_dsl if ver else None,
                "exit_dsl": ver.exit_dsl if ver else None,
                "metrics": r.metrics or {},
            }
        )

    # Identify best-in-class per key metric
    higher_is_better = [
        "total_return_pct",
        "cagr_pct",
        "sharpe_ratio",
        "sortino_ratio",
        "calmar_ratio",
        "profit_factor",
        "win_rate_pct",
    ]
    lower_is_better = ["max_drawdown_pct", "volatility_pct"]
    best_by_metric: dict[str, str] = {}

    for mk in higher_is_better:
        best_r = max(
            run_summaries,
            key=lambda x: float(x["metrics"].get(mk, -1e9)),
        )
        best_by_metric[mk] = best_r["id"]
    for mk in lower_is_better:
        best_r = min(
            run_summaries,
            key=lambda x: float(x["metrics"].get(mk, 1e9)),
        )
        best_by_metric[mk] = best_r["id"]

    overlay_series = [merged_dates[d] for d in sorted(merged_dates.keys())]
    return {
        "runs": run_summaries,
        "best_by_metric": best_by_metric,
        "normalized_equity_overlay": overlay_series,
    }


@router.post("/analytics/robustness/sweep")
async def parameter_sweep_endpoint(
    payload: ParameterSweepRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    ticker = payload.ticker.strip().upper()
    df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
    if df.empty and payload.auto_sync_data:
        await sync_asset_candles(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
        df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
    if df.empty:
        raise HTTPException(status_code=422, detail=f"No market data available for '{ticker}'")

    bt_cfg = BacktestConfig(
        initial_capital=payload.initial_capital,
        commission_pct=payload.commission_pct,
        slippage_bps=payload.slippage_bps,
    )
    try:
        return run_parameter_sweep(
            df=df,
            ticker=ticker,
            entry_template=payload.entry_template,
            exit_template=payload.exit_template,
            param_x_name=payload.param_x_name,
            param_x_values=payload.param_x_values,
            param_y_name=payload.param_y_name,
            param_y_values=payload.param_y_values,
            config=bt_cfg,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/analytics/robustness/walk-forward")
async def walk_forward_endpoint(
    payload: WalkForwardRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    ver_res = await db.execute(
        select(StrategyVersion).where(StrategyVersion.id == payload.strategy_version_id)
    )
    version = ver_res.scalar_one_or_none()
    if version is None:
        raise HTTPException(status_code=404, detail="Strategy version not found")
    if not version.entry_dsl or not version.exit_dsl:
        raise HTTPException(
            status_code=400, detail="Walk-forward validation currently requires a DSL strategy version"
        )

    ticker = payload.ticker.strip().upper()
    df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
    if df.empty and payload.auto_sync_data:
        await sync_asset_candles(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
        df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
    if df.empty:
        raise HTTPException(status_code=422, detail=f"No market data available for '{ticker}'")

    bt_cfg = BacktestConfig(
        initial_capital=payload.initial_capital,
        commission_pct=payload.commission_pct,
        slippage_bps=payload.slippage_bps,
    )
    try:
        return run_walk_forward(
            df=df,
            ticker=ticker,
            entry_dsl=version.entry_dsl,
            exit_dsl=version.exit_dsl,
            config=bt_cfg,
            num_folds=payload.num_folds,
            in_sample_ratio=payload.in_sample_ratio,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/analytics/robustness/monte-carlo")
async def monte_carlo_endpoint(
    payload: MonteCarloRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    res = await db.execute(
        select(ExperimentRun)
        .options(selectinload(ExperimentRun.trades))
        .where(ExperimentRun.id == payload.run_id)
    )
    run = res.scalar_one_or_none()
    if run is None:
        raise HTTPException(status_code=404, detail="Experiment run not found")

    pnl_pcts = [float(t.pnl_pct) for t in run.trades if t.pnl_pct is not None]
    initial_cap = float((run.config or {}).get("initial_capital", 100_000.0))

    try:
        result = run_monte_carlo(
            trade_pnl_pcts=pnl_pcts,
            initial_capital=initial_cap,
            iterations=payload.iterations,
            seed=payload.seed,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    db.add(
        RobustnessResult(
            run_id=run.id,
            analysis_type="monte_carlo",
            payload=result,
        )
    )
    await db.commit()
    return result


@router.post("/analytics/econometrics/correlation")
async def correlation_endpoint(
    payload: CorrelationRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    series_map: dict[str, pd.Series] = {}

    for raw_t in payload.tickers:
        ticker = raw_t.strip().upper()
        if not ticker:
            continue
        df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
        if df.empty and payload.auto_sync_data:
            try:
                await sync_asset_candles(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
                df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, payload.timeframe)
            except Exception:
                continue
        if not df.empty:
            s = df["close"].copy()
            s.index = pd.to_datetime(s.index).tz_localize(None).normalize()
            series_map[ticker] = s[~s.index.duplicated(keep="last")]

    for raw_m in payload.macro_codes:
        code = raw_m.strip().upper()
        if not code:
            continue
        ms = await load_macro_series_pd(db, code, payload.start_date, payload.end_date)
        if ms.empty and payload.auto_sync_data:
            try:
                await sync_macro_series(db, code, payload.start_date, payload.end_date)
                ms = await load_macro_series_pd(db, code, payload.start_date, payload.end_date)
            except Exception:
                continue
        if not ms.empty:
            ms.index = pd.to_datetime(ms.index).tz_localize(None).normalize()
            series_map[code] = ms[~ms.index.duplicated(keep="last")]

    try:
        return compute_correlation_matrix(series_map)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/analytics/econometrics/regimes")
async def regimes_endpoint(
    payload: RegimeAttributionRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    res = await db.execute(
        select(ExperimentRun)
        .options(selectinload(ExperimentRun.equity_points))
        .where(ExperimentRun.id == payload.run_id)
    )
    run = res.scalar_one_or_none()
    if run is None:
        raise HTTPException(status_code=404, detail="Experiment run not found")

    pts = sorted(run.equity_points, key=lambda p: p.ts)
    if not pts:
        raise HTTPException(status_code=400, detail="Experiment run has no equity points")

    eq_s = pd.Series(
        [p.equity for p in pts],
        index=pd.to_datetime([p.ts for p in pts]).tz_localize(None).normalize(),
    )
    eq_s = eq_s[~eq_s.index.duplicated(keep="last")]

    mkt_ticker = payload.market_ticker.strip().upper()
    mkt_df = await load_candles_df(db, mkt_ticker, run.start_date, run.end_date, run.timeframe)
    if mkt_df.empty and payload.auto_sync_data:
        await sync_asset_candles(db, mkt_ticker, run.start_date, run.end_date, run.timeframe)
        mkt_df = await load_candles_df(db, mkt_ticker, run.start_date, run.end_date, run.timeframe)
    if mkt_df.empty:
        raise HTTPException(status_code=422, detail=f"No market data available for '{mkt_ticker}'")

    mkt_s = mkt_df["close"].copy()
    mkt_s.index = pd.to_datetime(mkt_s.index).tz_localize(None).normalize()
    mkt_s = mkt_s[~mkt_s.index.duplicated(keep="last")]

    try:
        return detect_regimes_and_attribute(
            equity_series=eq_s,
            market_close=mkt_s,
            trend_window=payload.trend_window,
            vol_window=payload.vol_window,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/analytics/econometrics/event-study")
async def event_study_endpoint(
    payload: EventStudyRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    ticker = payload.ticker.strip().upper()
    bench = payload.benchmark_ticker.strip().upper()

    a_df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, "1d")
    if a_df.empty and payload.auto_sync_data:
        await sync_asset_candles(db, ticker, payload.start_date, payload.end_date, "1d")
        a_df = await load_candles_df(db, ticker, payload.start_date, payload.end_date, "1d")

    b_df = await load_candles_df(db, bench, payload.start_date, payload.end_date, "1d")
    if b_df.empty and payload.auto_sync_data:
        await sync_asset_candles(db, bench, payload.start_date, payload.end_date, "1d")
        b_df = await load_candles_df(db, bench, payload.start_date, payload.end_date, "1d")

    if a_df.empty or b_df.empty:
        raise HTTPException(
            status_code=422,
            detail=f"Missing historical candles for '{ticker}' or benchmark '{bench}'",
        )

    a_s = a_df["close"].copy()
    a_s.index = pd.to_datetime(a_s.index).tz_localize(None).normalize()
    b_s = b_df["close"].copy()
    b_s.index = pd.to_datetime(b_s.index).tz_localize(None).normalize()

    try:
        return run_event_study(
            asset_close=a_s[~a_s.index.duplicated(keep="last")],
            benchmark_close=b_s[~b_s.index.duplicated(keep="last")],
            event_dates=payload.event_dates,
            pre_window=payload.pre_window,
            post_window=payload.post_window,
            estimation_window=payload.estimation_window,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/jobs", response_model=list[ResearchJobOut])
async def list_jobs(db: AsyncSession = Depends(get_db)) -> list[ResearchJobOut]:
    res = await db.execute(select(ResearchJob).order_by(ResearchJob.created_at.desc()).limit(30))
    return [
        ResearchJobOut(
            id=j.id,
            job_type=j.job_type,
            status=j.status,
            progress_pct=j.progress_pct,
            payload=j.payload or {},
            result_ref=j.result_ref,
            error_message=j.error_message,
            created_at=j.created_at,
            started_at=j.started_at,
            finished_at=j.finished_at,
        )
        for j in res.scalars().all()
    ]


@router.get("/jobs/{job_id}", response_model=ResearchJobOut)
async def get_job(job_id: UUID, db: AsyncSession = Depends(get_db)) -> ResearchJobOut:
    res = await db.execute(select(ResearchJob).where(ResearchJob.id == job_id))
    j = res.scalar_one_or_none()
    if j is None:
        raise HTTPException(status_code=404, detail="Research job not found")
    return ResearchJobOut(
        id=j.id,
        job_type=j.job_type,
        status=j.status,
        progress_pct=j.progress_pct,
        payload=j.payload or {},
        result_ref=j.result_ref,
        error_message=j.error_message,
        created_at=j.created_at,
        started_at=j.started_at,
        finished_at=j.finished_at,
    )
