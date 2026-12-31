from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from app.engine.backtester import BacktestConfig, run_dsl_backtest


def run_parameter_sweep(
    df: pd.DataFrame,
    ticker: str,
    entry_template: str,
    exit_template: str,
    param_x_name: str,
    param_x_values: list[float],
    param_y_name: str | None,
    param_y_values: list[float] | None,
    config: BacktestConfig,
) -> dict[str, Any]:
    """Grid-search 1D or 2D DSL parameters to produce a sensitivity heatmap."""
    y_vals = param_y_values if (param_y_name and param_y_values) else [0.0]
    cells: list[dict[str, Any]] = []
    profitable_count = 0

    for y_val in y_vals:
        for x_val in param_x_values:
            subs = {param_x_name: _fmt_num(x_val)}
            if param_y_name:
                subs[param_y_name] = _fmt_num(y_val)

            entry_expr = entry_template.format(**subs)
            exit_expr = exit_template.format(**subs)

            try:
                out = run_dsl_backtest(df, ticker, entry_expr, exit_expr, config)
                m = out.metrics
                ret = float(m.get("total_return_pct", 0.0))
                if ret > 0:
                    profitable_count += 1
                cells.append(
                    {
                        "x": x_val,
                        "y": y_val if param_y_name else None,
                        "total_return_pct": ret,
                        "sharpe_ratio": float(m.get("sharpe_ratio", 0.0)),
                        "max_drawdown_pct": float(m.get("max_drawdown_pct", 0.0)),
                        "win_rate_pct": float(m.get("win_rate_pct", 0.0)),
                        "num_trades": int(m.get("num_trades", 0)),
                    }
                )
            except Exception as exc:
                cells.append(
                    {
                        "x": x_val,
                        "y": y_val if param_y_name else None,
                        "error": str(exc),
                        "total_return_pct": 0.0,
                        "sharpe_ratio": 0.0,
                        "max_drawdown_pct": 0.0,
                        "win_rate_pct": 0.0,
                        "num_trades": 0,
                    }
                )

    total_cells = len(cells)
    best_cell = max(cells, key=lambda c: c.get("sharpe_ratio", -999.0)) if cells else None
    stability_pct = round((profitable_count / total_cells) * 100.0, 1) if total_cells > 0 else 0.0

    return {
        "param_x_name": param_x_name,
        "param_x_values": param_x_values,
        "param_y_name": param_y_name,
        "param_y_values": param_y_values if param_y_name else None,
        "stability_pct": stability_pct,
        "best_cell": best_cell,
        "cells": cells,
    }


def run_walk_forward(
    df: pd.DataFrame,
    ticker: str,
    entry_dsl: str,
    exit_dsl: str,
    config: BacktestConfig,
    num_folds: int = 4,
    in_sample_ratio: float = 0.7,
) -> dict[str, Any]:
    """Rolling In-Sample (IS) vs Out-of-Sample (OOS) walk-forward validation."""
    n = len(df)
    if n < 60:
        raise ValueError("Walk-forward validation requires at least 60 bars of market data")

    fold_size = n // num_folds
    if fold_size < 20:
        raise ValueError(f"Not enough bars ({n}) for {num_folds} walk-forward folds")

    folds: list[dict[str, Any]] = []
    for k in range(num_folds):
        start_idx = k * fold_size
        end_idx = (k + 1) * fold_size if k < num_folds - 1 else n
        split_idx = start_idx + int((end_idx - start_idx) * in_sample_ratio)

        is_df = df.iloc[start_idx:split_idx]
        oos_df = df.iloc[split_idx:end_idx]

        is_out = run_dsl_backtest(is_df, ticker, entry_dsl, exit_dsl, config)
        oos_out = run_dsl_backtest(oos_df, ticker, entry_dsl, exit_dsl, config)

        is_sharpe = float(is_out.metrics.get("sharpe_ratio", 0.0))
        oos_sharpe = float(oos_out.metrics.get("sharpe_ratio", 0.0))

        folds.append(
            {
                "fold": k + 1,
                "is_start": is_df.index[0].strftime("%Y-%m-%d"),
                "is_end": is_df.index[-1].strftime("%Y-%m-%d"),
                "oos_start": oos_df.index[0].strftime("%Y-%m-%d"),
                "oos_end": oos_df.index[-1].strftime("%Y-%m-%d"),
                "is_return_pct": float(is_out.metrics.get("total_return_pct", 0.0)),
                "oos_return_pct": float(oos_out.metrics.get("total_return_pct", 0.0)),
                "is_sharpe": is_sharpe,
                "oos_sharpe": oos_sharpe,
                "is_max_dd_pct": float(is_out.metrics.get("max_drawdown_pct", 0.0)),
                "oos_max_dd_pct": float(oos_out.metrics.get("max_drawdown_pct", 0.0)),
                "oos_trades": int(oos_out.metrics.get("num_trades", 0)),
            }
        )

    avg_is_sharpe = float(np.mean([f["is_sharpe"] for f in folds]))
    avg_oos_sharpe = float(np.mean([f["oos_sharpe"] for f in folds]))
    oos_positive_folds = sum(1 for f in folds if f["oos_return_pct"] > 0)
    degradation_ratio = round(avg_oos_sharpe / avg_is_sharpe, 2) if abs(avg_is_sharpe) > 1e-6 else None

    return {
        "num_folds": num_folds,
        "in_sample_ratio": in_sample_ratio,
        "avg_is_sharpe": round(avg_is_sharpe, 2),
        "avg_oos_sharpe": round(avg_oos_sharpe, 2),
        "oos_consistency_pct": round((oos_positive_folds / num_folds) * 100.0, 1),
        "degradation_ratio": degradation_ratio,
        "folds": folds,
    }


def run_monte_carlo(
    trade_pnl_pcts: list[float],
    initial_capital: float = 100_000.0,
    iterations: int = 1000,
    seed: int = 42,
) -> dict[str, Any]:
    """Deterministic bootstrap resampling of trade returns for tail-risk confidence bands."""
    if not trade_pnl_pcts:
        raise ValueError("Monte Carlo simulation requires at least 1 closed trade")

    rng = np.random.default_rng(seed)
    rets = np.array(trade_pnl_pcts, dtype=float) / 100.0
    n_trades = len(rets)

    # Sample (iterations, n_trades) with replacement
    sampled = rng.choice(rets, size=(iterations, n_trades), replace=True)
    equity_paths = initial_capital * np.cumprod(1.0 + sampled, axis=1)
    final_equities = equity_paths[:, -1]

    # Max drawdown per simulated path
    peaks = np.maximum.accumulate(
        np.concatenate([np.full((iterations, 1), initial_capital), equity_paths], axis=1),
        axis=1,
    )[:, 1:]
    drawdowns = ((peaks - equity_paths) / np.where(peaks > 0, peaks, 1.0)) * 100.0
    max_dds = drawdowns.max(axis=1)

    def _pcts(arr: np.ndarray) -> dict[str, float]:
        return {
            "p5": round(float(np.percentile(arr, 5)), 2),
            "p25": round(float(np.percentile(arr, 25)), 2),
            "p50": round(float(np.percentile(arr, 50)), 2),
            "p75": round(float(np.percentile(arr, 75)), 2),
            "p95": round(float(np.percentile(arr, 95)), 2),
        }

    prob_profit = float(np.mean(final_equities > initial_capital) * 100.0)
    prob_loss_20 = float(np.mean(final_equities < initial_capital * 0.8) * 100.0)

    return {
        "iterations": iterations,
        "num_trades_per_path": n_trades,
        "initial_capital": initial_capital,
        "seed": seed,
        "final_equity_percentiles": _pcts(final_equities),
        "max_drawdown_percentiles": _pcts(max_dds),
        "prob_profit_pct": round(prob_profit, 1),
        "prob_drawdown_over_20_pct": round(prob_loss_20, 1),
    }


def _fmt_num(val: float) -> str:
    return str(int(val)) if float(val).is_integer() else str(val)
