from __future__ import annotations

import numpy as np
import pandas as pd


def sma(series: pd.Series, period: int) -> pd.Series:
    return series.rolling(window=period, min_periods=period).mean()


def ema(series: pd.Series, period: int) -> pd.Series:
    return series.ewm(span=period, adjust=False, min_periods=period).mean()


def rsi(series: pd.Series, period: int = 14) -> pd.Series:
    delta = series.diff()
    gains = delta.clip(lower=0.0)
    losses = (-delta).clip(lower=0.0)
    avg_gain = gains.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()
    avg_loss = losses.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()
    rs = avg_gain / avg_loss.replace(0.0, np.nan)
    result = 100.0 - (100.0 / (1.0 + rs))
    return result.where(avg_loss != 0.0, 100.0).where(avg_gain.notna())


def macd(
    series: pd.Series, fast: int = 12, slow: int = 26, signal: int = 9
) -> tuple[pd.Series, pd.Series, pd.Series]:
    macd_line = ema(series, fast) - ema(series, slow)
    signal_line = macd_line.ewm(span=signal, adjust=False, min_periods=signal).mean()
    hist = macd_line - signal_line
    return macd_line, signal_line, hist


def bollinger_bands(
    series: pd.Series, period: int = 20, num_std: float = 2.0
) -> tuple[pd.Series, pd.Series, pd.Series]:
    mid = sma(series, period)
    std = series.rolling(window=period, min_periods=period).std(ddof=0)
    upper = mid + num_std * std
    lower = mid - num_std * std
    return upper, mid, lower


def atr(df: pd.DataFrame, period: int = 14) -> pd.Series:
    prev_close = df["close"].shift(1)
    tr = pd.concat(
        [
            df["high"] - df["low"],
            (df["high"] - prev_close).abs(),
            (df["low"] - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)
    return tr.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()


def stochastic(
    df: pd.DataFrame, k_period: int = 14, d_period: int = 3
) -> tuple[pd.Series, pd.Series]:
    low_min = df["low"].rolling(window=k_period, min_periods=k_period).min()
    high_max = df["high"].rolling(window=k_period, min_periods=k_period).max()
    denom = (high_max - low_min).replace(0.0, np.nan)
    k = ((df["close"] - low_min) / denom) * 100.0
    k = k.fillna(50.0).where(low_min.notna())
    d = k.rolling(window=d_period, min_periods=d_period).mean()
    return k, d


def adx(df: pd.DataFrame, period: int = 14) -> pd.Series:
    up_move = df["high"].diff()
    down_move = -df["low"].diff()
    plus_dm = pd.Series(
        np.where((up_move > down_move) & (up_move > 0), up_move, 0.0), index=df.index
    )
    minus_dm = pd.Series(
        np.where((down_move > up_move) & (down_move > 0), down_move, 0.0), index=df.index
    )
    prev_close = df["close"].shift(1)
    tr = pd.concat(
        [
            df["high"] - df["low"],
            (df["high"] - prev_close).abs(),
            (df["low"] - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)

    smooth_tr = tr.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()
    smooth_plus = plus_dm.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()
    smooth_minus = minus_dm.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()

    plus_di = 100.0 * (smooth_plus / smooth_tr.replace(0.0, np.nan))
    minus_di = 100.0 * (smooth_minus / smooth_tr.replace(0.0, np.nan))
    dx = 100.0 * ((plus_di - minus_di).abs() / (plus_di + minus_di).replace(0.0, np.nan))
    return dx.ewm(alpha=1.0 / period, adjust=False, min_periods=period).mean()


def compute_indicator(df: pd.DataFrame, name: str, params: tuple[float, ...]) -> pd.Series:
    """Dynamically compute any supported indicator with arbitrary user parameters."""
    fn = name.upper()
    if fn == "SMA":
        return sma(df["close"], int(params[0]))
    if fn == "EMA":
        return ema(df["close"], int(params[0]))
    if fn == "RSI":
        period = int(params[0]) if params else 14
        return rsi(df["close"], period)
    if fn in ("MACD", "MACD_LINE", "MACD_SIGNAL", "MACD_HIST"):
        fast = int(params[0]) if len(params) >= 1 else 12
        slow = int(params[1]) if len(params) >= 2 else 26
        sig = int(params[2]) if len(params) >= 3 else 9
        line, signal_line, hist = macd(df["close"], fast, slow, sig)
        if fn == "MACD_SIGNAL":
            return signal_line
        if fn == "MACD_HIST":
            return hist
        return line
    if fn in ("BB_UPPER", "BB_MIDDLE", "BB_LOWER"):
        period = int(params[0]) if len(params) >= 1 else 20
        num_std = float(params[1]) if len(params) >= 2 else 2.0
        upper, mid, lower = bollinger_bands(df["close"], period, num_std)
        if fn == "BB_UPPER":
            return upper
        if fn == "BB_LOWER":
            return lower
        return mid
    if fn == "ATR":
        period = int(params[0]) if params else 14
        return atr(df, period)
    if fn in ("STOCH_K", "STOCH_D"):
        k_p = int(params[0]) if len(params) >= 1 else 14
        d_p = int(params[1]) if len(params) >= 2 else 3
        k, d = stochastic(df, k_p, d_p)
        return k if fn == "STOCH_K" else d
    if fn == "ADX":
        period = int(params[0]) if params else 14
        return adx(df, period)

    raise ValueError(f"Unsupported indicator: {name}")
