import numpy as np
import pandas as pd

from app.engine.market_structure import compute_market_structure


def _make_ohlcv(seed: int, base: float, drift: float, days: int = 180) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    dates = pd.bdate_range("2025-01-05", periods=days, freq="C", weekmask="Sun Mon Tue Wed Thu")
    rets = rng.normal(drift, 0.012, size=days)
    close = base * np.exp(np.cumsum(rets))
    open_ = close * (1.0 + rng.normal(0, 0.002, size=days))
    high = np.maximum(open_, close) * 1.008
    low = np.minimum(open_, close) * 0.992
    volume = rng.integers(3_000_000, 12_000_000, size=days)
    return pd.DataFrame(
        {"open": open_, "high": high, "low": low, "close": close, "volume": volume},
        index=dates,
    )


def test_compute_market_structure_produces_rrg_mst_and_beeswarm():
    candles = {
        "2222.SR": _make_ohlcv(1, 30.0, 0.0005),
        "1120.SR": _make_ohlcv(2, 88.0, 0.0008),
        "7010.SR": _make_ohlcv(3, 41.0, 0.0003),
        "2010.SR": _make_ohlcv(4, 72.0, -0.0002),
        "^TASI.SR": _make_ohlcv(5, 11800.0, 0.0004),
    }

    res = compute_market_structure(candles, benchmark_ticker="^TASI.SR", num_slices=8)
    assert res["source"] == "postgres"
    assert res["benchmark"] == "^TASI.SR"
    assert res["snapshot_hash"] and len(res["snapshot_hash"]) == 12
    assert len(res["slices"]) == 8

    latest = res["slices"][-1]
    assert len(latest["mst_edges"]) == len(candles) - 1
    for edge in latest["mst_edges"]:
        assert -1.0 <= edge["rho"] <= 1.0
        assert edge["distance"] >= 0.0

    for ticker in candles:
        m = latest["assets"][ticker]
        assert 88.0 <= m["rs_ratio"] <= 112.0
        assert 88.0 <= m["rs_momentum"] <= 112.0
        assert m["volatility_pct"] > 0
        assert 0.25 <= m["liquidity_ratio"] <= 4.0
        assert 0.35 <= m["weight"] <= 1.0


def test_compute_market_structure_handles_empty_cold_start():
    res = compute_market_structure({}, benchmark_ticker="^TASI.SR")
    assert res["source"] == "empty"
    assert res["slices"] == []
