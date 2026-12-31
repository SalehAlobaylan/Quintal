from __future__ import annotations

import math
from typing import Any

import numpy as np
import pandas as pd


def compute_correlation_matrix(series_map: dict[str, pd.Series]) -> dict[str, Any]:
    """Compute cross-asset and macro return/change correlation matrix."""
    if len(series_map) < 2:
        raise ValueError("Correlation matrix requires at least 2 series")

    aligned = pd.DataFrame(series_map).sort_index().ffill().dropna()
    if len(aligned) < 5:
        raise ValueError("Not enough overlapping observations to compute correlation")

    returns = aligned.pct_change().replace([np.inf, -np.inf], np.nan).dropna()
    corr_df = returns.corr()

    labels = list(corr_df.columns)
    matrix = [
        [round(float(corr_df.loc[r, c]), 3) if not pd.isna(corr_df.loc[r, c]) else 0.0 for c in labels]
        for r in labels
    ]

    return {
        "labels": labels,
        "observations": len(returns),
        "start_date": returns.index[0].strftime("%Y-%m-%d"),
        "end_date": returns.index[-1].strftime("%Y-%m-%d"),
        "matrix": matrix,
    }


def detect_regimes_and_attribute(
    equity_series: pd.Series,
    market_close: pd.Series,
    trend_window: int = 50,
    vol_window: int = 20,
) -> dict[str, Any]:
    """Segment market history into Trend x Volatility regimes and attribute strategy performance."""
    df = pd.DataFrame({"equity": equity_series, "market": market_close}).dropna()
    if len(df) < max(trend_window, vol_window) + 5:
        raise ValueError("Insufficient overlapping bars for regime attribution")

    df["strat_ret"] = df["equity"].pct_change()
    df["mkt_ret"] = df["market"].pct_change()
    df["mkt_sma"] = df["market"].rolling(trend_window).mean()
    df["mkt_vol"] = df["mkt_ret"].rolling(vol_window).std() * math.sqrt(252)

    valid = df.dropna().copy()
    if valid.empty:
        raise ValueError("No valid regime bars after rolling warm-up")

    vol_median = float(valid["mkt_vol"].median())

    def _label(row: pd.Series) -> str:
        trend = "BULL" if row["market"] >= row["mkt_sma"] else "BEAR"
        vol = "HIGH_VOL" if row["mkt_vol"] >= vol_median else "LOW_VOL"
        return f"{trend}_{vol}"

    valid["regime"] = valid.apply(_label, axis=1)

    breakdown: list[dict[str, Any]] = []
    for regime_name in ["BULL_LOW_VOL", "BULL_HIGH_VOL", "BEAR_LOW_VOL", "BEAR_HIGH_VOL"]:
        sub = valid[valid["regime"] == regime_name]
        if sub.empty:
            continue
        rets = sub["strat_ret"]
        ann_ret = float((1.0 + rets.mean()) ** 252 - 1.0) * 100.0
        std = float(rets.std(ddof=1)) if len(rets) > 1 else 0.0
        sharpe = (float(rets.mean()) / std) * math.sqrt(252) if std > 0 else 0.0
        cum_ret = float((1.0 + rets).prod() - 1.0) * 100.0
        breakdown.append(
            {
                "regime": regime_name,
                "bars": int(len(sub)),
                "pct_of_time": round(len(sub) / len(valid) * 100.0, 1),
                "cumulative_return_pct": round(cum_ret, 2),
                "annualized_return_pct": round(ann_ret, 2),
                "sharpe_ratio": round(sharpe, 2),
                "win_days_pct": round(float((rets > 0).mean() * 100.0), 1),
            }
        )

    return {
        "vol_threshold_annualized_pct": round(vol_median * 100.0, 2),
        "total_bars_analyzed": int(len(valid)),
        "regimes": breakdown,
    }


def run_event_study(
    asset_close: pd.Series,
    benchmark_close: pd.Series,
    event_dates: list[str],
    pre_window: int = 10,
    post_window: int = 10,
    estimation_window: int = 90,
) -> dict[str, Any]:
    """Market-model Event Study computing Average Abnormal Return (AAR) and CAR over [-pre, +post]."""
    df = pd.DataFrame({"asset": asset_close, "bench": benchmark_close}).dropna().sort_index()
    rets = df.pct_change().dropna()
    if len(rets) < estimation_window + pre_window + post_window + 5:
        raise ValueError("Insufficient history for event study estimation window")

    idx_dates = pd.to_datetime(rets.index).tz_localize(None)
    ar_matrix: list[np.ndarray] = []
    used_events: list[str] = []

    for ev_str in event_dates:
        ev_dt = pd.to_datetime(ev_str)
        pos_candidates = np.where(idx_dates >= ev_dt)[0]
        if len(pos_candidates) == 0:
            continue
        t0 = int(pos_candidates[0])
        est_start = t0 - pre_window - estimation_window
        est_end = t0 - pre_window
        win_start = t0 - pre_window
        win_end = t0 + post_window + 1

        if est_start < 0 or win_end > len(rets):
            continue

        est = rets.iloc[est_start:est_end]
        b_var = float(est["bench"].var(ddof=1))
        if b_var <= 0:
            continue
        beta = float(est["asset"].cov(est["bench"])) / b_var
        alpha = float(est["asset"].mean()) - beta * float(est["bench"].mean())

        win = rets.iloc[win_start:win_end]
        expected = alpha + beta * win["bench"]
        abnormal = (win["asset"] - expected).to_numpy(dtype=float)
        if len(abnormal) == pre_window + post_window + 1:
            ar_matrix.append(abnormal)
            used_events.append(idx_dates[t0].strftime("%Y-%m-%d"))

    if not ar_matrix:
        raise ValueError("No event dates fell within the valid historical estimation window")

    arr = np.vstack(ar_matrix)
    aar = arr.mean(axis=0)
    caar = np.cumsum(aar)

    # Cross-sectional t-stat of final CAR across events (or time-series SE if 1 event)
    final_cars = arr.sum(axis=1)
    mean_car = float(final_cars.mean())
    if len(final_cars) > 1 and float(final_cars.std(ddof=1)) > 0:
        t_stat = mean_car / (float(final_cars.std(ddof=1)) / math.sqrt(len(final_cars)))
    else:
        se = float(aar.std(ddof=1)) * math.sqrt(len(aar)) if len(aar) > 1 else 0.0
        t_stat = mean_car / se if se > 0 else 0.0

    rel_days = list(range(-pre_window, post_window + 1))
    series = [
        {
            "day": rel_days[i],
            "aar_pct": round(float(aar[i]) * 100.0, 3),
            "car_pct": round(float(caar[i]) * 100.0, 3),
        }
        for i in range(len(rel_days))
    ]

    return {
        "events_analyzed": len(used_events),
        "event_dates_matched": used_events,
        "pre_window": pre_window,
        "post_window": post_window,
        "cumulative_abnormal_return_pct": round(mean_car * 100.0, 3),
        "t_stat": round(t_stat, 2),
        "series": series,
    }
