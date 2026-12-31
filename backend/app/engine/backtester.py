from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import pandas as pd

from app.engine.dsl_parser import evaluate_ast, precompute_indicators, validate_dsl
from app.engine.metrics import compute_metrics


@dataclass
class BacktestConfig:
    initial_capital: float = 100_000.0
    commission_pct: float = 0.1
    slippage_bps: float = 5.0
    max_position_pct: float = 100.0
    stop_loss_pct: float | None = None
    take_profit_pct: float | None = None
    trailing_stop_pct: float | None = None
    execution_timing: str = "next_open"  # "next_open" (no lookahead) | "close"


@dataclass
class BacktestOutput:
    metrics: dict[str, Any]
    equity_points: list[dict[str, Any]]
    trades: list[dict[str, Any]]
    indicators_used: list[str]


def _snapshot_indicators(
    computed: dict[str, pd.Series], idx: Any, row: pd.Series
) -> dict[str, float | None]:
    snap: dict[str, float | None] = {
        "OPEN": round(float(row["open"]), 4),
        "HIGH": round(float(row["high"]), 4),
        "LOW": round(float(row["low"]), 4),
        "CLOSE": round(float(row["close"]), 4),
        "VOLUME": float(row["volume"]),
    }
    for key, series in computed.items():
        val = series.loc[idx]
        snap[key] = None if pd.isna(val) else round(float(val), 4)
    return snap


def run_dsl_backtest(
    df: pd.DataFrame,
    ticker: str,
    entry_dsl: str,
    exit_dsl: str,
    config: BacktestConfig,
    benchmark_df: pd.DataFrame | None = None,
) -> BacktestOutput:
    if df.empty:
        raise ValueError("Cannot run backtest on empty market data")

    entry_report, entry_ast, entry_inds = validate_dsl(entry_dsl)
    if not entry_report.is_valid or entry_ast is None:
        raise ValueError(f"Invalid entry DSL: {'; '.join(entry_report.errors)}")

    exit_report, exit_ast, exit_inds = validate_dsl(exit_dsl)
    if not exit_report.is_valid or exit_ast is None:
        raise ValueError(f"Invalid exit DSL: {'; '.join(exit_report.errors)}")

    all_inds = {**entry_inds, **exit_inds}
    computed = precompute_indicators(df, all_inds)

    entry_signals = evaluate_ast(entry_ast, df, computed)
    exit_signals = evaluate_ast(exit_ast, df, computed)

    cash = config.initial_capital
    shares = 0.0
    entry_price = 0.0
    entry_ts = None
    entry_commission = 0.0
    entry_slippage = 0.0
    entry_snapshot: dict[str, Any] = {}
    highest_since_entry = 0.0

    pending_entry = False
    pending_exit = False

    equity_points: list[dict[str, Any]] = []
    trades: list[dict[str, Any]] = []
    peak_equity = config.initial_capital

    bench_series: pd.Series | None = None
    if benchmark_df is not None and not benchmark_df.empty:
        bench_series = benchmark_df["close"].reindex(df.index).ffill()

    bench_start = (
        float(bench_series.dropna().iloc[0])
        if bench_series is not None and not bench_series.dropna().empty
        else None
    )

    indices = list(df.index)
    for i, ts in enumerate(indices):
        row = df.iloc[i]
        o_px = float(row["open"])
        h_px = float(row["high"])
        l_px = float(row["low"])
        c_px = float(row["close"])

        # 1. Execute pending next-bar-open orders
        if config.execution_timing == "next_open":
            if pending_exit and shares > 0:
                slip_unit = o_px * (config.slippage_bps / 10_000.0)
                fill_px = max(o_px - slip_unit, 0.0001)
                gross = shares * fill_px
                comm = gross * (config.commission_pct / 100.0)
                net = gross - comm
                cost_basis = shares * entry_price + entry_commission
                pnl = net - cost_basis
                pnl_pct = (pnl / cost_basis * 100.0) if cost_basis > 0 else 0.0
                cash += net
                trades.append(
                    {
                        "ticker": ticker,
                        "side": "LONG",
                        "entry_ts": entry_ts,
                        "exit_ts": ts,
                        "entry_price": round(entry_price, 4),
                        "exit_price": round(fill_px, 4),
                        "quantity": shares,
                        "commission": round(entry_commission + comm, 4),
                        "slippage": round(entry_slippage + slip_unit * shares, 4),
                        "pnl": round(pnl, 2),
                        "pnl_pct": round(pnl_pct, 2),
                        "holding_days": max((ts - entry_ts).days, 0) if entry_ts is not None else 0,
                        "exit_reason": "signal",
                        "indicator_snapshot": {
                            "entry": entry_snapshot,
                            "exit": _snapshot_indicators(computed, ts, row),
                        },
                    }
                )
                shares = 0.0
                entry_price = 0.0
                highest_since_entry = 0.0
                pending_exit = False

            if pending_entry and shares == 0:
                max_alloc = cash * (config.max_position_pct / 100.0)
                slip_unit = o_px * (config.slippage_bps / 10_000.0)
                fill_px = o_px + slip_unit
                qty = float(int(max_alloc / (fill_px * (1.0 + config.commission_pct / 100.0))))
                if qty > 0:
                    comm = qty * fill_px * (config.commission_pct / 100.0)
                    total_cost = qty * fill_px + comm
                    if total_cost <= cash:
                        cash -= total_cost
                        shares = qty
                        entry_price = fill_px
                        entry_ts = ts
                        entry_commission = comm
                        entry_slippage = slip_unit * qty
                        highest_since_entry = max(fill_px, h_px)
                        entry_snapshot = _snapshot_indicators(computed, ts, row)
                pending_entry = False

        # 2. Check intraday risk exits (Stop Loss, Trailing Stop, Take Profit)
        if shares > 0:
            highest_since_entry = max(highest_since_entry, h_px)
            exit_reason: str | None = None
            raw_exit_px = c_px

            if config.stop_loss_pct and config.stop_loss_pct > 0:
                sl_px = entry_price * (1.0 - config.stop_loss_pct / 100.0)
                if l_px <= sl_px:
                    exit_reason = "stop_loss"
                    raw_exit_px = min(o_px, sl_px)

            if exit_reason is None and config.trailing_stop_pct and config.trailing_stop_pct > 0:
                ts_px = highest_since_entry * (1.0 - config.trailing_stop_pct / 100.0)
                if l_px <= ts_px:
                    exit_reason = "trailing_stop"
                    raw_exit_px = min(o_px, ts_px)

            if exit_reason is None and config.take_profit_pct and config.take_profit_pct > 0:
                tp_px = entry_price * (1.0 + config.take_profit_pct / 100.0)
                if h_px >= tp_px:
                    exit_reason = "take_profit"
                    raw_exit_px = max(o_px, tp_px)

            if exit_reason is not None:
                slip_unit = raw_exit_px * (config.slippage_bps / 10_000.0)
                fill_px = max(raw_exit_px - slip_unit, 0.0001)
                gross = shares * fill_px
                comm = gross * (config.commission_pct / 100.0)
                net = gross - comm
                cost_basis = shares * entry_price + entry_commission
                pnl = net - cost_basis
                pnl_pct = (pnl / cost_basis * 100.0) if cost_basis > 0 else 0.0
                cash += net
                trades.append(
                    {
                        "ticker": ticker,
                        "side": "LONG",
                        "entry_ts": entry_ts,
                        "exit_ts": ts,
                        "entry_price": round(entry_price, 4),
                        "exit_price": round(fill_px, 4),
                        "quantity": shares,
                        "commission": round(entry_commission + comm, 4),
                        "slippage": round(entry_slippage + slip_unit * shares, 4),
                        "pnl": round(pnl, 2),
                        "pnl_pct": round(pnl_pct, 2),
                        "holding_days": max((ts - entry_ts).days, 0) if entry_ts is not None else 0,
                        "exit_reason": exit_reason,
                        "indicator_snapshot": {
                            "entry": entry_snapshot,
                            "exit": _snapshot_indicators(computed, ts, row),
                        },
                    }
                )
                shares = 0.0
                entry_price = 0.0
                highest_since_entry = 0.0
                pending_exit = False

        # 3. Evaluate bar-close signals
        if shares == 0 and bool(entry_signals.iloc[i]):
            if config.execution_timing == "close":
                max_alloc = cash * (config.max_position_pct / 100.0)
                slip_unit = c_px * (config.slippage_bps / 10_000.0)
                fill_px = c_px + slip_unit
                qty = float(int(max_alloc / (fill_px * (1.0 + config.commission_pct / 100.0))))
                if qty > 0:
                    comm = qty * fill_px * (config.commission_pct / 100.0)
                    total_cost = qty * fill_px + comm
                    if total_cost <= cash:
                        cash -= total_cost
                        shares = qty
                        entry_price = fill_px
                        entry_ts = ts
                        entry_commission = comm
                        entry_slippage = slip_unit * qty
                        highest_since_entry = fill_px
                        entry_snapshot = _snapshot_indicators(computed, ts, row)
            else:
                pending_entry = True
        elif shares > 0 and bool(exit_signals.iloc[i]):
            if config.execution_timing == "close":
                slip_unit = c_px * (config.slippage_bps / 10_000.0)
                fill_px = max(c_px - slip_unit, 0.0001)
                gross = shares * fill_px
                comm = gross * (config.commission_pct / 100.0)
                net = gross - comm
                cost_basis = shares * entry_price + entry_commission
                pnl = net - cost_basis
                pnl_pct = (pnl / cost_basis * 100.0) if cost_basis > 0 else 0.0
                cash += net
                trades.append(
                    {
                        "ticker": ticker,
                        "side": "LONG",
                        "entry_ts": entry_ts,
                        "exit_ts": ts,
                        "entry_price": round(entry_price, 4),
                        "exit_price": round(fill_px, 4),
                        "quantity": shares,
                        "commission": round(entry_commission + comm, 4),
                        "slippage": round(entry_slippage + slip_unit * shares, 4),
                        "pnl": round(pnl, 2),
                        "pnl_pct": round(pnl_pct, 2),
                        "holding_days": max((ts - entry_ts).days, 0) if entry_ts is not None else 0,
                        "exit_reason": "signal",
                        "indicator_snapshot": {
                            "entry": entry_snapshot,
                            "exit": _snapshot_indicators(computed, ts, row),
                        },
                    }
                )
                shares = 0.0
                entry_price = 0.0
                highest_since_entry = 0.0
            else:
                pending_exit = True

        # 4. Record daily equity curve
        equity = cash + shares * c_px
        peak_equity = max(peak_equity, equity)
        dd_pct = ((peak_equity - equity) / peak_equity * 100.0) if peak_equity > 0 else 0.0

        bench_eq = None
        if bench_series is not None and bench_start and pd.notna(bench_series.iloc[i]):
            bench_eq = round((float(bench_series.iloc[i]) / bench_start) * config.initial_capital, 2)

        equity_points.append(
            {
                "ts": ts,
                "equity": round(equity, 2),
                "cash": round(cash, 2),
                "drawdown_pct": round(dd_pct, 2),
                "benchmark_equity": bench_eq,
            }
        )

    eq_series = pd.Series(
        [pt["equity"] for pt in equity_points],
        index=[pt["ts"] for pt in equity_points],
    )
    metrics = compute_metrics(
        equity_curve=eq_series,
        initial_capital=config.initial_capital,
        trades=trades,
        benchmark_prices=bench_series,
    )

    return BacktestOutput(
        metrics=metrics,
        equity_points=equity_points,
        trades=trades,
        indicators_used=sorted(all_inds.keys()),
    )
