from __future__ import annotations

from collections import deque
from datetime import date, datetime, timezone
import json
import time
from typing import Any
from uuid import UUID

import pandas as pd
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.data.macro_providers import (
    get_macro_observations,
    list_macro_series,
    load_macro_series_pd,
    sync_macro_series,
)
from app.data.service import (
    compute_snapshot_hash,
    list_assets_with_stats,
    load_candles_df,
    sync_asset_candles,
)
from app.db.models import ExperimentRun, RunEquityPoint, RunTrade, Strategy, StrategyVersion
from app.engine.backtester import BacktestConfig, run_dsl_backtest, run_python_backtest
from app.engine.dsl_parser import validate_dsl
from app.engine.econometrics import (
    compute_correlation_matrix,
    detect_regimes_and_attribute,
    run_event_study,
)
from app.engine.python_sandbox import validate_python_strategy
from app.engine.robustness import run_monte_carlo, run_parameter_sweep, run_walk_forward
from app.economics.policy_docs import (
    get_vision_taxonomy,
    list_vision_kpis,
    search_policy_corpus,
)
from app.mcp.catalog import MCP_RESOURCES, MCP_TOOLS, PROTOCOL_VERSION, SERVER_INFO
from app.reports.exporter import export_run_report

_CALL_LOGS: deque[dict[str, Any]] = deque(maxlen=100)


def get_mcp_call_logs() -> list[dict[str, Any]]:
    return list(_CALL_LOGS)


def _record_log(
    tool_name: str,
    arguments: dict[str, Any],
    status: str,
    duration_ms: float,
    source: str = "mcp_http",
    error: str | None = None,
) -> None:
    _CALL_LOGS.appendleft(
        {
            "ts": datetime.now(timezone.utc).isoformat(),
            "tool": tool_name,
            "source": source,
            "arguments": arguments,
            "status": status,
            "duration_ms": round(duration_ms, 1),
            "error": error,
        }
    )


async def execute_mcp_tool(
    db: AsyncSession,
    name: str,
    args: dict[str, Any],
    source: str = "mcp_http",
) -> dict[str, Any]:
    t0 = time.perf_counter()
    try:
        result = await _dispatch_tool_impl(db, name, args)
        _record_log(name, args, "ok", (time.perf_counter() - t0) * 1000.0, source=source)
        return result
    except Exception as exc:
        _record_log(name, args, "error", (time.perf_counter() - t0) * 1000.0, source=source, error=str(exc))
        raise


async def _dispatch_tool_impl(db: AsyncSession, name: str, args: dict[str, Any]) -> dict[str, Any]:
    if name == "sync_market_data":
        asset, count = await sync_asset_candles(
            db,
            ticker=args["ticker"],
            start_date=date.fromisoformat(args["start_date"]),
            end_date=date.fromisoformat(args["end_date"]),
            timeframe=args.get("timeframe", "1d"),
        )
        return {"ticker": asset.ticker, "bars_upserted": count}

    if name == "sync_macro_series":
        return await sync_macro_series(
            db,
            code=args["code"],
            start_date=date.fromisoformat(args["start_date"]) if args.get("start_date") else None,
            end_date=date.fromisoformat(args["end_date"]) if args.get("end_date") else None,
        )

    if name == "query_series":
        stype = args.get("series_type", "market")
        sym = args["symbol"].strip().upper()
        sd = date.fromisoformat(args["start_date"]) if args.get("start_date") else date(2000, 1, 1)
        ed = date.fromisoformat(args["end_date"]) if args.get("end_date") else date.today()
        limit = int(args.get("limit", 20))
        if stype == "macro":
            obs = await get_macro_observations(db, sym, sd, ed)
            vals = [o["value"] for o in obs]
            return {
                "symbol": sym,
                "series_type": "macro",
                "count": len(obs),
                "min": min(vals) if vals else None,
                "max": max(vals) if vals else None,
                "latest": obs[-1] if obs else None,
                "tail": obs[-limit:],
            }
        df = await load_candles_df(db, sym, sd, ed, "1d")
        if df.empty:
            return {"symbol": sym, "series_type": "market", "count": 0, "tail": []}
        tail = [
            {
                "ts": idx.strftime("%Y-%m-%d"),
                "open": round(float(r["open"]), 4),
                "high": round(float(r["high"]), 4),
                "low": round(float(r["low"]), 4),
                "close": round(float(r["close"]), 4),
                "volume": int(r["volume"]),
            }
            for idx, r in df.tail(limit).iterrows()
        ]
        return {
            "symbol": sym,
            "series_type": "market",
            "count": len(df),
            "first_date": df.index[0].strftime("%Y-%m-%d"),
            "last_date": df.index[-1].strftime("%Y-%m-%d"),
            "min_close": round(float(df["close"].min()), 4),
            "max_close": round(float(df["close"].max()), 4),
            "latest_close": round(float(df["close"].iloc[-1]), 4),
            "tail": tail,
        }

    if name == "validate_strategy":
        mode = args.get("mode", "dsl")
        if mode == "python":
            ok, errs = validate_python_strategy(args.get("python_code") or "")
            return {"mode": "python", "is_valid": ok, "errors": errs}
        e_rep, _, _ = validate_dsl(args.get("entry_dsl") or "")
        x_rep, _, _ = validate_dsl(args.get("exit_dsl") or "")
        return {
            "mode": "dsl",
            "is_valid": e_rep.is_valid and x_rep.is_valid,
            "entry_errors": e_rep.errors,
            "exit_errors": x_rep.errors,
            "warmup_bars": max(e_rep.warmup_bars, x_rep.warmup_bars),
            "indicators": sorted(set(e_rep.indicators) | set(x_rep.indicators)),
        }

    if name == "create_strategy":
        mode = args.get("mode", "dsl")
        if mode == "dsl":
            entry_dsl = (args.get("entry_dsl") or "").strip()
            exit_dsl = (args.get("exit_dsl") or "").strip()
            e_rep, _, _ = validate_dsl(entry_dsl)
            x_rep, _, _ = validate_dsl(exit_dsl)
            if not (e_rep.is_valid and x_rep.is_valid):
                raise ValueError(f"Invalid DSL: entry={e_rep.errors}, exit={x_rep.errors}")
            meta = {
                "indicators": sorted(set(e_rep.indicators) | set(x_rep.indicators)),
                "warmup_bars": max(e_rep.warmup_bars, x_rep.warmup_bars),
            }
            py_code = None
        else:
            py_code = (args.get("python_code") or "").strip()
            ok, errs = validate_python_strategy(py_code)
            if not ok:
                raise ValueError(f"Invalid Python strategy: {errs}")
            entry_dsl = None
            exit_dsl = None
            meta = {"runtime": "python_sandbox_v1"}

        strat = Strategy(
            name=args["name"].strip(),
            description=args.get("description"),
            mode=mode,
            category=args.get("category", "momentum"),
            tags=["mcp"],
        )
        ver = StrategyVersion(
            strategy=strat,
            version_number=1,
            entry_dsl=entry_dsl,
            exit_dsl=exit_dsl,
            python_code=py_code,
            default_params=args.get("default_params") or {},
            parsed_ast_meta=meta,
        )
        db.add(strat)
        db.add(ver)
        await db.commit()
        return {
            "strategy_id": str(strat.id),
            "strategy_version_id": str(ver.id),
            "name": strat.name,
            "mode": strat.mode,
            "version_number": 1,
        }

    if name == "run_backtest":
        ver_id = UUID(args["strategy_version_id"])
        ver_res = await db.execute(
            select(StrategyVersion)
            .options(selectinload(StrategyVersion.strategy))
            .where(StrategyVersion.id == ver_id)
        )
        ver = ver_res.scalar_one_or_none()
        if ver is None:
            raise ValueError("Strategy version not found")

        ticker = args["ticker"].strip().upper()
        sd = date.fromisoformat(args["start_date"])
        ed = date.fromisoformat(args["end_date"])
        df = await load_candles_df(db, ticker, sd, ed, "1d")
        if df.empty:
            await sync_asset_candles(db, ticker, sd, ed, "1d")
            df = await load_candles_df(db, ticker, sd, ed, "1d")
        if df.empty:
            raise ValueError(f"No market data for {ticker}")

        bench_ticker = args.get("benchmark_ticker", "^TASI.SR")
        bench_df = await load_candles_df(db, bench_ticker, sd, ed, "1d") if bench_ticker else None
        if bench_ticker and (bench_df is None or bench_df.empty):
            try:
                await sync_asset_candles(db, bench_ticker, sd, ed, "1d")
                bench_df = await load_candles_df(db, bench_ticker, sd, ed, "1d")
            except Exception:
                bench_df = None

        cfg = BacktestConfig(
            initial_capital=float(args.get("initial_capital", 100_000.0)),
            commission_pct=float(args.get("commission_pct", 0.1)),
            slippage_bps=float(args.get("slippage_bps", 5.0)),
        )
        mode = ver.strategy.mode if ver.strategy else ("python" if ver.python_code else "dsl")
        if mode == "python":
            out = run_python_backtest(df, ticker, ver.python_code or "", ver.default_params or {}, cfg, bench_df)
        else:
            out = run_dsl_backtest(df, ticker, ver.entry_dsl or "", ver.exit_dsl or "", cfg, bench_df)

        run = ExperimentRun(
            strategy_version_id=ver.id,
            run_type="backtest",
            status="completed",
            tickers=[ticker],
            benchmark_ticker=bench_ticker,
            timeframe="1d",
            start_date=sd,
            end_date=ed,
            config=args,
            data_snapshot_hash=compute_snapshot_hash(df),
            metrics=out.metrics,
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
                for pt in out.equity_points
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
                for t in out.trades
            ]
        )
        await db.commit()
        return {
            "run_id": str(run.id),
            "ticker": ticker,
            "data_snapshot_hash": run.data_snapshot_hash,
            "metrics": run.metrics,
        }

    if name == "run_robustness_check":
        atype = args["analysis_type"]
        if atype == "monte_carlo":
            rid = UUID(args["run_id"])
            res = await db.execute(
                select(ExperimentRun).options(selectinload(ExperimentRun.trades)).where(ExperimentRun.id == rid)
            )
            run = res.scalar_one_or_none()
            if run is None:
                raise ValueError("Run not found")
            pnls = [float(t.pnl_pct) for t in run.trades if t.pnl_pct is not None]
            return run_monte_carlo(pnls, iterations=int(args.get("iterations", 1000)))

        ticker = args["ticker"].strip().upper()
        sd = date.fromisoformat(args["start_date"])
        ed = date.fromisoformat(args["end_date"])
        df = await load_candles_df(db, ticker, sd, ed, "1d")
        if df.empty:
            await sync_asset_candles(db, ticker, sd, ed, "1d")
            df = await load_candles_df(db, ticker, sd, ed, "1d")
        if df.empty:
            raise ValueError(f"No data for {ticker}")

        if atype == "param_sweep":
            return run_parameter_sweep(
                df=df,
                ticker=ticker,
                entry_template=args["entry_template"],
                exit_template=args["exit_template"],
                param_x_name=args["param_x_name"],
                param_x_values=[float(v) for v in args["param_x_values"]],
                param_y_name=args.get("param_y_name"),
                param_y_values=[float(v) for v in args["param_y_values"]] if args.get("param_y_values") else None,
                config=BacktestConfig(),
            )
        if atype == "walk_forward":
            ver_res = await db.execute(
                select(StrategyVersion).where(StrategyVersion.id == UUID(args["strategy_version_id"]))
            )
            ver = ver_res.scalar_one_or_none()
            if ver is None or not ver.entry_dsl or not ver.exit_dsl:
                raise ValueError("Valid DSL strategy_version_id required")
            return run_walk_forward(
                df, ticker, ver.entry_dsl, ver.exit_dsl, BacktestConfig(), num_folds=int(args.get("num_folds", 4))
            )
        raise ValueError(f"Unknown robustness analysis_type: {atype}")

    if name == "compare_runs":
        rids = [UUID(x) for x in args["run_ids"]]
        res = await db.execute(select(ExperimentRun).where(ExperimentRun.id.in_(rids)))
        runs = res.scalars().all()
        if len(runs) < 2:
            raise ValueError("Need at least 2 valid run IDs")
        summary = [
            {
                "run_id": str(r.id),
                "tickers": r.tickers,
                "start_date": r.start_date.isoformat(),
                "end_date": r.end_date.isoformat(),
                "metrics": r.metrics,
            }
            for r in runs
        ]
        best_sharpe = max(summary, key=lambda x: float((x["metrics"] or {}).get("sharpe_ratio", -999)))
        best_return = max(summary, key=lambda x: float((x["metrics"] or {}).get("total_return_pct", -999)))
        return {
            "runs": summary,
            "best_sharpe_run_id": best_sharpe["run_id"],
            "best_return_run_id": best_return["run_id"],
        }

    if name == "dissect_run_trades":
        rid = UUID(args["run_id"])
        top_n = int(args.get("top_n", 5))
        res = await db.execute(
            select(ExperimentRun).options(selectinload(ExperimentRun.trades)).where(ExperimentRun.id == rid)
        )
        run = res.scalar_one_or_none()
        if run is None:
            raise ValueError("Run not found")
        trades = [
            {
                "ticker": t.ticker,
                "entry_ts": t.entry_ts.isoformat(),
                "exit_ts": t.exit_ts.isoformat() if t.exit_ts else None,
                "pnl_pct": t.pnl_pct,
                "holding_days": t.holding_days,
                "exit_reason": t.exit_reason,
                "indicator_snapshot": t.indicator_snapshot,
            }
            for t in run.trades
        ]
        sorted_t = sorted(trades, key=lambda x: float(x["pnl_pct"] or 0.0), reverse=True)
        reasons: dict[str, int] = {}
        for t in trades:
            r = t["exit_reason"] or "unknown"
            reasons[r] = reasons.get(r, 0) + 1
        return {
            "run_id": str(run.id),
            "total_trades": len(trades),
            "exit_reason_breakdown": reasons,
            "top_winners": sorted_t[:top_n],
            "worst_losers": list(reversed(sorted_t[-top_n:])),
        }

    if name == "run_econometrics":
        atype = args["analysis_type"]
        if atype == "correlation":
            sd = date.fromisoformat(args["start_date"])
            ed = date.fromisoformat(args["end_date"])
            smap: dict[str, pd.Series] = {}
            for tk in args.get("tickers") or []:
                df = await load_candles_df(db, tk.upper(), sd, ed, "1d")
                if not df.empty:
                    s = df["close"].copy()
                    s.index = pd.to_datetime(s.index).tz_localize(None).normalize()
                    smap[tk.upper()] = s[~s.index.duplicated(keep="last")]
            for mc in args.get("macro_codes") or []:
                ms = await load_macro_series_pd(db, mc.upper(), sd, ed)
                if not ms.empty:
                    ms.index = pd.to_datetime(ms.index).tz_localize(None).normalize()
                    smap[mc.upper()] = ms[~ms.index.duplicated(keep="last")]
            return compute_correlation_matrix(smap)

        if atype == "regimes":
            rid = UUID(args["run_id"])
            res = await db.execute(
                select(ExperimentRun).options(selectinload(ExperimentRun.equity_points)).where(ExperimentRun.id == rid)
            )
            run = res.scalar_one_or_none()
            if run is None:
                raise ValueError("Run not found")
            pts = sorted(run.equity_points, key=lambda p: p.ts)
            eq_s = pd.Series(
                [p.equity for p in pts],
                index=pd.to_datetime([p.ts for p in pts]).tz_localize(None).normalize(),
            )
            mkt_df = await load_candles_df(db, args.get("market_ticker", "^TASI.SR"), run.start_date, run.end_date, "1d")
            mkt_s = mkt_df["close"].copy()
            mkt_s.index = pd.to_datetime(mkt_s.index).tz_localize(None).normalize()
            return detect_regimes_and_attribute(eq_s, mkt_s)

        if atype == "event_study":
            sd = date.fromisoformat(args["start_date"])
            ed = date.fromisoformat(args["end_date"])
            a_df = await load_candles_df(db, args["ticker"].upper(), sd, ed, "1d")
            b_df = await load_candles_df(db, args.get("benchmark_ticker", "^TASI.SR").upper(), sd, ed, "1d")
            a_s = a_df["close"].copy()
            a_s.index = pd.to_datetime(a_s.index).tz_localize(None).normalize()
            b_s = b_df["close"].copy()
            b_s.index = pd.to_datetime(b_s.index).tz_localize(None).normalize()
            return run_event_study(a_s, b_s, args["event_dates"])

        raise ValueError(f"Unknown econometrics analysis_type: {atype}")

    if name == "export_research_report":
        rid = UUID(args["run_id"])
        fmt = args.get("format", "markdown")
        res = await db.execute(
            select(ExperimentRun).options(selectinload(ExperimentRun.trades)).where(ExperimentRun.id == rid)
        )
        run = res.scalar_one_or_none()
        if run is None:
            raise ValueError("Run not found")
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
        raw_bytes, media_type, filename = export_run_report(run_dict, trades_list, fmt=fmt)
        return {
            "filename": filename,
            "media_type": media_type,
            "content": raw_bytes.decode("utf-8"),
        }

    if name == "search_vision2030_docs":
        return search_policy_corpus(
            query=args["query"],
            doc_slugs=args.get("doc_slugs"),
            limit=int(args.get("limit", 10)),
        )

    if name == "get_vision2030_kpis":
        return list_vision_kpis(
            vrp=args.get("vrp"),
            pace_status=args.get("pace_status"),
        )

    if name == "get_vision2030_taxonomy":
        return get_vision_taxonomy()

    raise ValueError(f"Unknown MCP tool: '{name}'")


async def read_mcp_resource(db: AsyncSession, uri: str) -> dict[str, Any]:
    if uri == "research://assets":
        assets = await list_assets_with_stats(db)
        return {"uri": uri, "mimeType": "application/json", "text": json.dumps(assets, default=str)}

    if uri == "research://macro":
        macro = await list_macro_series(db)
        return {"uri": uri, "mimeType": "application/json", "text": json.dumps(macro, default=str)}

    if uri == "research://strategies":
        res = await db.execute(select(Strategy).options(selectinload(Strategy.versions)))
        data = [
            {
                "id": str(s.id),
                "name": s.name,
                "mode": s.mode,
                "category": s.category,
                "versions": [
                    {"id": str(v.id), "version_number": v.version_number, "entry_dsl": v.entry_dsl, "exit_dsl": v.exit_dsl}
                    for v in sorted(s.versions, key=lambda x: x.version_number)
                ],
            }
            for s in res.scalars().all()
        ]
        return {"uri": uri, "mimeType": "application/json", "text": json.dumps(data)}

    if uri.startswith("research://runs/"):
        rid = UUID(uri.replace("research://runs/", "").strip())
        res = await db.execute(select(ExperimentRun).where(ExperimentRun.id == rid))
        run = res.scalar_one_or_none()
        if run is None:
            raise ValueError(f"Run not found for resource {uri}")
        payload = {
            "id": str(run.id),
            "tickers": run.tickers,
            "benchmark_ticker": run.benchmark_ticker,
            "start_date": run.start_date.isoformat(),
            "end_date": run.end_date.isoformat(),
            "data_snapshot_hash": run.data_snapshot_hash,
            "metrics": run.metrics,
        }
        return {"uri": uri, "mimeType": "application/json", "text": json.dumps(payload)}

    raise ValueError(f"Unknown MCP resource URI: '{uri}'")


async def dispatch_jsonrpc(db: AsyncSession, body: dict[str, Any]) -> dict[str, Any] | None:
    """Handle a standard MCP JSON-RPC 2.0 request over Streamable HTTP."""
    rpc_id = body.get("id")
    method = body.get("method")
    params = body.get("params") or {}

    # Notifications have no id and expect no response body
    if method and method.startswith("notifications/"):
        return None

    try:
        if method == "initialize":
            result = {
                "protocolVersion": PROTOCOL_VERSION,
                "capabilities": {"tools": {}, "resources": {}},
                "serverInfo": SERVER_INFO,
            }
        elif method == "ping":
            result = {}
        elif method == "tools/list":
            result = {"tools": MCP_TOOLS}
        elif method == "tools/call":
            t_name = params.get("name")
            t_args = params.get("arguments") or {}
            out = await execute_mcp_tool(db, t_name, t_args, source="mcp_http")
            result = {
                "content": [{"type": "text", "text": json.dumps(out, default=str, indent=2)}],
                "isError": False,
            }
        elif method == "resources/list":
            result = {"resources": MCP_RESOURCES}
        elif method == "resources/read":
            uri = params.get("uri")
            res_item = await read_mcp_resource(db, uri)
            result = {"contents": [res_item]}
        else:
            return {
                "jsonrpc": "2.0",
                "id": rpc_id,
                "error": {"code": -32601, "message": f"Method not found: {method}"},
            }

        return {"jsonrpc": "2.0", "id": rpc_id, "result": result}
    except Exception as exc:
        if method == "tools/call":
            return {
                "jsonrpc": "2.0",
                "id": rpc_id,
                "result": {
                    "content": [{"type": "text", "text": f"Error: {exc}"}],
                    "isError": True,
                },
            }
        return {
            "jsonrpc": "2.0",
            "id": rpc_id,
            "error": {"code": -32000, "message": str(exc)},
        }
