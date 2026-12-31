from __future__ import annotations

import numpy as np
import pandas as pd

from app.engine.backtester import BacktestConfig, run_dsl_backtest
from app.engine.dsl_parser import validate_dsl


def _sample_df(n: int = 160) -> pd.DataFrame:
    dates = pd.date_range("2024-01-01", periods=n, freq="B", tz="UTC")
    # Deterministic oscillating uptrend so RSI/SMA/BB trigger clean trades
    t = np.arange(n, dtype=float)
    close = 30.0 + 0.08 * t + 3.5 * np.sin(t / 6.0)
    open_ = np.roll(close, 1)
    open_[0] = close[0]
    high = np.maximum(open_, close) + 0.6
    low = np.minimum(open_, close) - 0.6
    volume = np.full(n, 2_000_000, dtype=int)
    return pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close, "volume": volume},
        index=dates,
    )


def test_dsl_validation_dynamic_periods() -> None:
    rep, ast, inds = validate_dsl("RSI(7) < 32 AND CLOSE > SMA(15) AND CLOSE < BB_UPPER(18, 2.5)")
    assert rep.is_valid, rep.errors
    assert ast is not None
    assert "RSI(7)" in inds
    assert "SMA(15)" in inds
    assert "BB_UPPER(18, 2.5)" in inds
    assert rep.warmup_bars == 18


def test_dsl_rejects_invalid_syntax() -> None:
    rep, _, _ = validate_dsl("SMA(10) > UNKNOWN_IND(5)")
    assert not rep.is_valid
    assert len(rep.errors) > 0

    rep2, _, _ = validate_dsl("SMA() > 10")
    assert not rep2.is_valid


def test_backtest_determinism_and_dissection() -> None:
    df = _sample_df(160)
    cfg = BacktestConfig(
        initial_capital=100_000.0,
        commission_pct=0.1,
        slippage_bps=5.0,
        max_position_pct=100.0,
        stop_loss_pct=5.0,
        take_profit_pct=12.0,
        execution_timing="next_open",
    )

    out1 = run_dsl_backtest(
        df=df,
        ticker="2222.SR",
        entry_dsl="RSI(10) < 42",
        exit_dsl="RSI(10) > 62",
        config=cfg,
        benchmark_df=df,
    )
    out2 = run_dsl_backtest(
        df=df,
        ticker="2222.SR",
        entry_dsl="RSI(10) < 42",
        exit_dsl="RSI(10) > 62",
        config=cfg,
        benchmark_df=df,
    )

    assert out1.metrics == out2.metrics
    assert len(out1.equity_points) == len(df)
    assert out1.metrics["num_trades"] > 0
    assert out1.metrics["alpha_pct"] is not None
    assert out1.metrics["beta"] is not None

    first_trade = out1.trades[0]
    assert "entry" in first_trade["indicator_snapshot"]
    assert "RSI(10)" in first_trade["indicator_snapshot"]["entry"]
    assert first_trade["exit_reason"] in {"signal", "stop_loss", "take_profit", "trailing_stop"}


if __name__ == "__main__":
    test_dsl_validation_dynamic_periods()
    test_dsl_rejects_invalid_syntax()
    test_backtest_determinism_and_dissection()
    print("ALL_ENGINE_TESTS_PASSED")
