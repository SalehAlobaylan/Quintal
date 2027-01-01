from __future__ import annotations

import hashlib
import math
from typing import Any

import numpy as np
import pandas as pd


def _quarter_label(ts: pd.Timestamp) -> str:
    q = (ts.month - 1) // 3 + 1
    return f"{ts.year}-Q{q}"


def _prim_mst(tickers: list[str], corr_df: pd.DataFrame) -> list[dict[str, Any]]:
    """Compute Mantegna (1999) Minimum Spanning Tree using d(i, j) = sqrt(2 * (1 - rho_ij))."""
    n = len(tickers)
    if n < 2:
        return []

    in_tree: set[int] = {0}
    edges: list[dict[str, Any]] = []

    while len(in_tree) < n:
        best: tuple[int, int, float, float] | None = None
        for u in in_tree:
            tu = tickers[u]
            for v in range(n):
                if v in in_tree:
                    continue
                tv = tickers[v]
                raw_rho = corr_df.loc[tu, tv] if (tu in corr_df.index and tv in corr_df.columns) else 0.0
                rho = 0.0 if pd.isna(raw_rho) else float(np.clip(raw_rho, -0.99, 0.99))
                dist = math.sqrt(max(0.0, 2.0 * (1.0 - rho)))
                if best is None or dist < best[3]:
                    best = (u, v, rho, dist)
        if best is None:
            break
        u, v, rho, dist = best
        in_tree.add(v)
        edges.append(
            {
                "source": tickers[u],
                "target": tickers[v],
                "rho": round(rho, 2),
                "distance": round(dist, 3),
            }
        )

    return edges


def compute_market_structure(
    candles_by_ticker: dict[str, pd.DataFrame],
    benchmark_ticker: str = "^TASI.SR",
    num_slices: int = 11,
) -> dict[str, Any]:
    """
    Compute live multi-lens market structure telemetry from cached PostgreSQL OHLCV candles:
    - Relative Rotation (RS-Ratio & RS-Momentum vs benchmark on Tadawul W-THU weekly cadence)
    - Mantegna Minimum Spanning Tree (N-1 correlation backbone)
    - Cross-sectional Beeswarm metrics (60d Return %, Annualized Volatility %, 20d/120d Liquidity Ratio)
    - Synchronized historical regime slices for the Time-Scrubber.
    """
    valid: dict[str, pd.DataFrame] = {}
    for ticker, df in candles_by_ticker.items():
        if df is None or df.empty or "close" not in df.columns:
            continue
        clean = df.copy()
        clean.index = pd.to_datetime(clean.index).tz_localize(None).normalize()
        clean = clean[~clean.index.duplicated(keep="last")].sort_index()
        if len(clean) >= 20:
            valid[ticker] = clean

    tickers = list(valid.keys())
    if len(tickers) < 2:
        return {
            "source": "empty",
            "benchmark": benchmark_ticker,
            "snapshot_hash": None,
            "tickers": tickers,
            "slices": [],
        }

    # Build aligned close & traded-value (close * volume) matrices
    close_df = pd.DataFrame({t: valid[t]["close"].astype(float) for t in tickers}).sort_index().ffill().dropna(how="all")
    vol_df = pd.DataFrame(
        {
            t: (
                valid[t]["close"].astype(float)
                * valid[t]["volume"].astype(float).clip(lower=0.0)
            )
            for t in tickers
        }
    ).reindex(close_df.index).fillna(0.0)

    if len(close_df) < 25:
        return {
            "source": "empty",
            "benchmark": benchmark_ticker,
            "snapshot_hash": None,
            "tickers": tickers,
            "slices": [],
        }

    # Benchmark series (use explicit benchmark if cached, else equal-weighted composite)
    if benchmark_ticker in close_df.columns and close_df[benchmark_ticker].notna().sum() >= 25:
        bench_series = close_df[benchmark_ticker]
        resolved_benchmark = benchmark_ticker
    else:
        norm = close_df / close_df.bfill().iloc[0].replace(0, np.nan)
        bench_series = norm.mean(axis=1) * 100.0
        resolved_benchmark = "COMPOSITE"

    # Weekly Tadawul cadence (Thursday close) for noise-free Relative Rotation
    weekly_close = close_df.resample("W-THU").last().ffill()
    weekly_bench = bench_series.resample("W-THU").last().ffill()

    rs_ratio_df = pd.DataFrame(index=weekly_close.index, columns=tickers, dtype=float)
    rs_mom_df = pd.DataFrame(index=weekly_close.index, columns=tickers, dtype=float)

    for t in tickers:
        if t == resolved_benchmark:
            rs_ratio_df[t] = 100.0
            rs_mom_df[t] = 100.0
            continue
        rel = (weekly_close[t] / weekly_bench.replace(0, np.nan)) * 100.0
        sma_win = min(12, max(4, len(rel) // 3))
        sma_rel = rel.rolling(sma_win, min_periods=2).mean()
        ratio = (rel / sma_rel.replace(0, np.nan)) * 100.0
        ratio_smooth = ratio.rolling(3, min_periods=1).mean()
        mom_shift = min(4, max(1, len(rel) // 6))
        mom = (ratio_smooth / ratio_smooth.shift(mom_shift).replace(0, np.nan)) * 100.0
        rs_ratio_df[t] = ratio_smooth.clip(88.0, 112.0).fillna(100.0)
        rs_mom_df[t] = mom.clip(88.0, 112.0).fillna(100.0)

    # Daily log returns for volatility and MST correlation
    log_rets = np.log(close_df / close_df.shift(1)).replace([np.inf, -np.inf], np.nan)

    # Select evenly spaced historical slice dates across the last ~2-5 years (min 30 bars warmup)
    total_days = len(close_df)
    start_idx = min(max(30, total_days // 5), total_days - 1)
    slice_count = max(2, min(num_slices, total_days - start_idx))
    slice_indices = sorted(set(int(round(x)) for x in np.linspace(start_idx, total_days - 1, slice_count)))

    slices: list[dict[str, Any]] = []
    for idx in slice_indices:
        as_of = close_df.index[idx]
        win_close = close_df.iloc[: idx + 1]
        win_vol = vol_df.iloc[: idx + 1]
        win_rets = log_rets.iloc[max(0, idx - 90) : idx + 1]

        # Liquidity weights across universe for Orbital sizing
        avg_val_20 = win_vol.tail(20).mean()
        avg_val_120 = win_vol.tail(120).mean().replace(0, np.nan)
        max_val_20 = float(avg_val_20.max()) if float(avg_val_20.max()) > 0 else 1.0

        # Weekly nearest index on or before as_of
        w_pos = weekly_close.index.searchsorted(as_of, side="right") - 1
        w_pos = max(0, min(len(weekly_close) - 1, int(w_pos)))

        asset_metrics: dict[str, dict[str, float]] = {}
        for t in tickers:
            s_close = win_close[t].dropna()
            lookback_ret = min(60, max(1, len(s_close) - 1))
            ret_pct = (
                ((float(s_close.iloc[-1]) / float(s_close.iloc[-1 - lookback_ret])) - 1.0) * 100.0
                if len(s_close) > 1 and float(s_close.iloc[-1 - lookback_ret]) > 0
                else 0.0
            )
            t_rets = win_rets[t].dropna()
            vol_ann = float(t_rets.std() * math.sqrt(252) * 100.0) if len(t_rets) > 3 else 15.0
            v20 = float(avg_val_20.get(t, 0.0))
            v120 = float(avg_val_120.get(t, np.nan))
            liq_ratio = (v20 / v120) if (not pd.isna(v120) and v120 > 0) else 1.0
            weight = 0.38 + 0.60 * math.sqrt(max(0.0, v20 / max_val_20))

            asset_metrics[t] = {
                "rs_ratio": round(float(rs_ratio_df[t].iloc[w_pos]), 2),
                "rs_momentum": round(float(rs_mom_df[t].iloc[w_pos]), 2),
                "return_pct": round(float(np.clip(ret_pct, -99.0, 250.0)), 2),
                "volatility_pct": round(float(np.clip(vol_ann, 1.0, 150.0)), 1),
                "liquidity_ratio": round(float(np.clip(liq_ratio, 0.25, 4.0)), 2),
                "weight": round(float(np.clip(weight, 0.35, 1.0)), 2),
            }

        corr_df = win_rets.corr().fillna(0.0)
        mst_edges = _prim_mst(tickers, corr_df)

        slices.append(
            {
                "date": as_of.strftime("%Y-%m-%d"),
                "label": _quarter_label(as_of),
                "assets": asset_metrics,
                "mst_edges": mst_edges,
            }
        )

    # Deterministic SHA-256 snapshot hash
    sig_parts = [
        f"{t}:{len(valid[t])}:{valid[t].index[-1].strftime('%Y-%m-%d')}" for t in sorted(tickers)
    ]
    snap_hash = hashlib.sha256("|".join(sig_parts).encode("utf-8")).hexdigest()[:12]

    return {
        "source": "postgres",
        "benchmark": resolved_benchmark,
        "snapshot_hash": snap_hash,
        "tickers": tickers,
        "slices": slices,
    }
