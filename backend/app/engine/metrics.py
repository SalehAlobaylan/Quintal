from __future__ import annotations

import math
from typing import Any

import numpy as np
import pandas as pd


def compute_metrics(
    equity_curve: pd.Series,
    initial_capital: float,
    trades: list[dict[str, Any]],
    benchmark_prices: pd.Series | None = None,
    risk_free_rate: float = 0.04,
    periods_per_year: int = 252,
) -> dict[str, Any]:
    if equity_curve.empty:
        return {}

    final_equity = float(equity_curve.iloc[-1])
    total_return_pct = ((final_equity - initial_capital) / initial_capital) * 100.0

    daily_returns = equity_curve.pct_change().dropna()
    n_bars = len(equity_curve)
    years = max(n_bars / periods_per_year, 1 / periods_per_year)
    cagr_pct = (
        ((final_equity / initial_capital) ** (1.0 / years) - 1.0) * 100.0
        if final_equity > 0 and initial_capital > 0
        else -100.0
    )

    # Risk-adjusted ratios
    rf_daily = risk_free_rate / periods_per_year
    excess = daily_returns - rf_daily
    std = float(daily_returns.std(ddof=1)) if len(daily_returns) > 1 else 0.0
    sharpe = (float(excess.mean()) / std) * math.sqrt(periods_per_year) if std > 0 else 0.0

    downside = daily_returns[daily_returns < 0]
    downside_std = float(downside.std(ddof=1)) if len(downside) > 1 else 0.0
    sortino = (
        (float(excess.mean()) / downside_std) * math.sqrt(periods_per_year)
        if downside_std > 0
        else 0.0
    )

    # Drawdown & duration
    running_max = equity_curve.cummax()
    drawdowns = ((running_max - equity_curve) / running_max.replace(0.0, np.nan)).fillna(0.0) * 100.0
    max_drawdown_pct = float(drawdowns.max())

    max_dd_duration = 0
    curr_duration = 0
    for is_underwater in (equity_curve < running_max).tolist():
        if is_underwater:
            curr_duration += 1
            max_dd_duration = max(max_dd_duration, curr_duration)
        else:
            curr_duration = 0

    calmar = (cagr_pct / max_drawdown_pct) if max_drawdown_pct > 0 else 0.0

    # Tail risk (historical VaR & CVaR at 95%)
    if len(daily_returns) >= 5:
        var_95 = float(np.percentile(daily_returns, 5)) * 100.0
        tail = daily_returns[daily_returns <= np.percentile(daily_returns, 5)]
        cvar_95 = float(tail.mean()) * 100.0 if len(tail) > 0 else var_95
    else:
        var_95 = 0.0
        cvar_95 = 0.0

    # Trade quality metrics
    closed_trades = [t for t in trades if t.get("pnl") is not None]
    winners = [t["pnl"] for t in closed_trades if t["pnl"] > 0]
    losers = [t["pnl"] for t in closed_trades if t["pnl"] <= 0]
    num_trades = len(closed_trades)
    win_rate_pct = (len(winners) / num_trades * 100.0) if num_trades > 0 else 0.0
    gross_profit = sum(winners)
    gross_loss = abs(sum(losers))
    profit_factor = (gross_profit / gross_loss) if gross_loss > 0 else (gross_profit if gross_profit > 0 else 0.0)
    expectancy = (sum(t["pnl"] for t in closed_trades) / num_trades) if num_trades > 0 else 0.0

    exit_reasons: dict[str, int] = {}
    for t in closed_trades:
        reason = t.get("exit_reason") or "signal"
        exit_reasons[reason] = exit_reasons.get(reason, 0) + 1

    # Benchmark Alpha / Beta / Correlation / R^2
    alpha_pct = None
    beta = None
    correlation = None
    r_squared = None
    benchmark_return_pct = None

    if benchmark_prices is not None and len(benchmark_prices) >= 2:
        aligned = pd.concat(
            [equity_curve.rename("strat"), benchmark_prices.rename("bench")], axis=1
        ).dropna()
        if len(aligned) >= 5:
            benchmark_return_pct = round(
                float((aligned["bench"].iloc[-1] / aligned["bench"].iloc[0] - 1.0) * 100.0), 2
            )
            rets = aligned.pct_change().dropna()
            s_ret = rets["strat"]
            b_ret = rets["bench"]
            b_var = float(b_ret.var(ddof=1))
            if b_var > 0:
                cov = float(s_ret.cov(b_ret))
                beta_val = cov / b_var
                ann_s = float(s_ret.mean()) * periods_per_year
                ann_b = float(b_ret.mean()) * periods_per_year
                alpha_val = ((ann_s - risk_free_rate) - beta_val * (ann_b - risk_free_rate)) * 100.0
                corr_val = float(s_ret.corr(b_ret))
                alpha_pct = round(alpha_val, 2)
                beta = round(beta_val, 2)
                correlation = round(corr_val, 3) if not math.isnan(corr_val) else None
                r_squared = round(corr_val**2, 3) if not math.isnan(corr_val) else None

    return {
        "final_equity": round(final_equity, 2),
        "total_return_pct": round(total_return_pct, 2),
        "cagr_pct": round(cagr_pct, 2),
        "sharpe_ratio": round(sharpe, 2),
        "sortino_ratio": round(sortino, 2),
        "calmar_ratio": round(calmar, 2),
        "max_drawdown_pct": round(max_drawdown_pct, 2),
        "max_drawdown_duration_bars": max_dd_duration,
        "var_95_pct": round(var_95, 2),
        "cvar_95_pct": round(cvar_95, 2),
        "num_trades": num_trades,
        "win_rate_pct": round(win_rate_pct, 1),
        "profit_factor": round(profit_factor, 2),
        "expectancy": round(expectancy, 2),
        "exit_reasons": exit_reasons,
        "benchmark_return_pct": benchmark_return_pct,
        "alpha_pct": alpha_pct,
        "beta": beta,
        "correlation": correlation,
        "r_squared": r_squared,
    }
