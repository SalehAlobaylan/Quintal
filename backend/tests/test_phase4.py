from __future__ import annotations

import numpy as np
import pandas as pd

from app.core.auth import is_authorized_request
from app.engine.backtester import BacktestConfig, run_dsl_backtest, run_python_backtest
from app.learning.curriculum import LEARNING_MODULES, get_module_by_slug, render_module_rules


def _sample_ohlcv(n: int = 280, seed: int = 19) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    idx = pd.date_range("2022-01-02", periods=n, freq="B", tz="UTC")
    t = np.arange(n, dtype=float)
    close = 100.0 * np.exp(0.0004 * t + 0.09 * np.sin(t / 12.0) + np.cumsum(rng.normal(0.0, 0.011, n)))
    open_ = close * (1.0 + rng.normal(0.0, 0.002, n))
    high = np.maximum(open_, close) * (1.0 + np.abs(rng.normal(0.0, 0.005, n)))
    low = np.minimum(open_, close) * (1.0 - np.abs(rng.normal(0.0, 0.005, n)))
    vol = rng.integers(500_000, 2_500_000, size=n)
    return pd.DataFrame({"open": open_, "high": high, "low": low, "close": close, "volume": vol}, index=idx)


def test_all_8_learning_modules_execute_cleanly() -> None:
    assert len(LEARNING_MODULES) == 8
    df = _sample_ohlcv()
    cfg = BacktestConfig()

    for mod in LEARNING_MODULES:
        assert mod["title_en"] and mod["title_ar"]
        assert mod["intuition_en"] and mod["intuition_ar"]
        assert get_module_by_slug(mod["slug"]) is mod

        rendered = render_module_rules(mod)
        if rendered["mode"] == "dsl":
            out = run_dsl_backtest(
                df=df,
                ticker=mod["default_ticker"],
                entry_dsl=rendered["entry_dsl"],
                exit_dsl=rendered["exit_dsl"],
                config=cfg,
            )
        else:
            out = run_python_backtest(
                df=df,
                ticker=mod["default_ticker"],
                python_code=rendered["python_code"],
                params=rendered["params"],
                config=cfg,
            )
        assert len(out.equity_points) == len(df), f"Module {mod['slug']} equity length mismatch"
        assert "sharpe_ratio" in out.metrics


def test_optional_api_key_auth() -> None:
    # Open local-first mode when no key is configured
    assert is_authorized_request(None, None, None) is True
    assert is_authorized_request("", None, None) is True

    # Protected mode when key is configured
    secret = "quintal-secret-key-2026"
    assert is_authorized_request(secret, None, None) is False
    assert is_authorized_request(secret, "Bearer wrong", None) is False
    assert is_authorized_request(secret, f"Bearer {secret}", None) is True
    assert is_authorized_request(secret, None, secret) is True


def test_provider_normalizers_and_parsers() -> None:
    # Test pure helper functions without requiring httpx if absent
    try:
        from app.data.eodhd_provider import normalize_eodhd_symbol, parse_eodhd_rows
        from app.data.twelvedata_provider import normalize_twelvedata_symbol, parse_twelvedata_values
    except ImportError:
        return

    assert normalize_twelvedata_symbol("2222.SR") == "2222:TADAWUL"
    assert normalize_twelvedata_symbol("SPY") == "SPY"
    td_recs = parse_twelvedata_values(
        [{"datetime": "2025-01-05", "open": "30.1", "high": "30.5", "low": "29.9", "close": "30.4", "volume": "1200000"}]
    )
    assert len(td_recs) == 1 and td_recs[0].close == 30.4 and td_recs[0].source == "twelvedata"

    assert normalize_eodhd_symbol("2222.SR") == "2222.SR"
    assert normalize_eodhd_symbol("SPY") == "SPY.US"
    eod_recs = parse_eodhd_rows(
        [{"date": "2025-01-05", "open": 30.1, "high": 30.5, "low": 29.9, "close": 30.4, "adjusted_close": 30.4, "volume": 1200000}]
    )
    assert len(eod_recs) == 1 and eod_recs[0].source == "eodhd"


if __name__ == "__main__":
    test_all_8_learning_modules_execute_cleanly()
    test_optional_api_key_auth()
    test_provider_normalizers_and_parsers()
    print("ALL_PHASE4_TESTS_PASSED")
