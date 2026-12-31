from __future__ import annotations

import numpy as np
import pandas as pd

from app.engine.backtester import BacktestConfig, run_python_backtest
from app.engine.econometrics import (
    compute_correlation_matrix,
    detect_regimes_and_attribute,
    run_event_study,
)
from app.engine.python_sandbox import execute_python_strategy, validate_python_strategy
from app.engine.robustness import (
    run_monte_carlo,
    run_parameter_sweep,
    run_walk_forward,
)


def _make_ohlcv(n: int = 320, seed: int = 7) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    idx = pd.date_range("2022-01-02", periods=n, freq="B", tz="UTC")
    # Smooth trend + cycle + noise so indicators generate multiple trades
    t = np.arange(n)
    drift = 0.0005 * t + 0.08 * np.sin(t / 14.0)
    noise = np.cumsum(rng.normal(0.0, 0.012, size=n))
    close = 100.0 * np.exp(drift + noise)
    open_ = close * (1.0 + rng.normal(0.0, 0.003, size=n))
    high = np.maximum(open_, close) * (1.0 + np.abs(rng.normal(0.0, 0.006, size=n)))
    low = np.minimum(open_, close) * (1.0 - np.abs(rng.normal(0.0, 0.006, size=n)))
    vol = rng.integers(500_000, 3_000_000, size=n)
    return pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close, "volume": vol},
        index=idx,
    )


def test_python_sandbox_security_and_execution() -> None:
    # 1. Forbidden constructs must be blocked
    bad_snippets = [
        "import os\ndef generate_signals(df, params):\n    return df['close']>0, df['close']<0",
        "def generate_signals(df, params):\n    eval('1+1')\n    return df['close']>0, df['close']<0",
        "def generate_signals(df, params):\n    x = df.__class__\n    return df['close']>0, df['close']<0",
        "def wrong_name(df, params):\n    return df['close']>0, df['close']<0",
    ]
    for code in bad_snippets:
        ok, errs = validate_python_strategy(code)
        assert not ok and len(errs) > 0, f"Expected validation failure for: {code}"

    # 2. Valid strategy executes cleanly and runs full backtest
    valid_code = """
def generate_signals(df, params):
    fast = int(params.get("fast", 8))
    slow = int(params.get("slow", 21))
    ema_fast = indicators.ema(df["close"], fast)
    ema_slow = indicators.ema(df["close"], slow)
    entry = ema_fast > ema_slow
    exit_ = ema_fast < ema_slow
    return entry, exit_
"""
    ok, errs = validate_python_strategy(valid_code)
    assert ok and not errs, f"Unexpected errors: {errs}"

    df = _make_ohlcv(260)
    entry_s, exit_s = execute_python_strategy(valid_code, df, {"fast": 8, "slow": 21})
    assert len(entry_s) == len(df) and entry_s.dtype == bool
    assert len(exit_s) == len(df) and exit_s.dtype == bool

    out = run_python_backtest(
        df=df,
        ticker="2222.SR",
        python_code=valid_code,
        params={"fast": 8, "slow": 21},
        config=BacktestConfig(),
    )
    assert out.metrics["num_trades"] >= 1
    assert len(out.equity_points) == len(df)


def test_parameter_sweep_walk_forward_and_monte_carlo() -> None:
    df = _make_ohlcv(320)
    cfg = BacktestConfig()

    # Parameter sweep (2x2 grid)
    sweep = run_parameter_sweep(
        df=df,
        ticker="2222.SR",
        entry_template="EMA({fast}) > EMA({slow})",
        exit_template="EMA({fast}) < EMA({slow})",
        param_x_name="fast",
        param_x_values=[5, 10],
        param_y_name="slow",
        param_y_values=[20, 30],
        config=cfg,
    )
    assert len(sweep["cells"]) == 4
    assert all("error" not in c for c in sweep["cells"]), f"Sweep errors: {sweep['cells']}"
    assert sweep["best_cell"] is not None
    assert 0.0 <= sweep["stability_pct"] <= 100.0

    # Walk-forward (4 folds)
    wf = run_walk_forward(
        df=df,
        ticker="2222.SR",
        entry_dsl="EMA(8) > EMA(21)",
        exit_dsl="EMA(8) < EMA(21)",
        config=cfg,
        num_folds=4,
        in_sample_ratio=0.7,
    )
    assert len(wf["folds"]) == 4
    assert 0.0 <= wf["oos_consistency_pct"] <= 100.0

    # Monte Carlo determinism & percentile ordering
    pnl_pcts = [2.5, -1.2, 4.1, -0.8, 3.0, -2.1, 1.8, 0.9, -1.5, 2.2]
    mc1 = run_monte_carlo(pnl_pcts, initial_capital=100_000.0, iterations=500, seed=42)
    mc2 = run_monte_carlo(pnl_pcts, initial_capital=100_000.0, iterations=500, seed=42)
    assert mc1 == mc2, "Monte Carlo must be deterministic for the same seed"
    eq_p = mc1["final_equity_percentiles"]
    assert eq_p["p5"] <= eq_p["p25"] <= eq_p["p50"] <= eq_p["p75"] <= eq_p["p95"]


def test_econometrics_suite() -> None:
    df_a = _make_ohlcv(260, seed=11)
    df_b = _make_ohlcv(260, seed=22)
    # Correlated asset C = 0.7 * A + 0.3 * B
    s_a = df_a["close"]
    s_b = df_b["close"]
    s_c = 0.7 * s_a + 0.3 * s_b

    corr = compute_correlation_matrix({"2222.SR": s_a, "BZ=F": s_b, "^TASI.SR": s_c})
    assert corr["labels"] == ["2222.SR", "BZ=F", "^TASI.SR"]
    assert abs(corr["matrix"][0][0] - 1.0) < 1e-6
    assert corr["matrix"][0][2] > 0.5

    # Regime attribution
    reg = detect_regimes_and_attribute(equity_series=s_c, market_close=s_a)
    assert reg["total_bars_analyzed"] > 150
    assert len(reg["regimes"]) >= 2

    # Event study
    ev_dates = [
        df_a.index[140].strftime("%Y-%m-%d"),
        df_a.index[200].strftime("%Y-%m-%d"),
    ]
    es = run_event_study(
        asset_close=s_c,
        benchmark_close=s_a,
        event_dates=ev_dates,
        pre_window=5,
        post_window=5,
        estimation_window=60,
    )
    assert es["events_analyzed"] == 2
    assert len(es["series"]) == 11


if __name__ == "__main__":
    test_python_sandbox_security_and_execution()
    test_parameter_sweep_walk_forward_and_monte_carlo()
    test_econometrics_suite()
    print("ALL_PHASE2_TESTS_PASSED")
