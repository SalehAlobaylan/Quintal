from __future__ import annotations

import io
from datetime import datetime, timezone

import pandas as pd

from app.data.base import CandleRecord

COLUMN_ALIASES = {
    "ts": ["ts", "timestamp", "date", "datetime", "time"],
    "open": ["open", "o"],
    "high": ["high", "h"],
    "low": ["low", "l"],
    "close": ["close", "c", "price", "value"],
    "adj_close": ["adj_close", "adj close", "adjusted_close"],
    "volume": ["volume", "vol", "v"],
}


def _find_col(columns: list[str], aliases: list[str]) -> str | None:
    lower_map = {c.strip().lower(): c for c in columns}
    for alias in aliases:
        if alias in lower_map:
            return lower_map[alias]
    return None


def parse_ohlcv_csv(content: bytes, source: str = "csv") -> list[CandleRecord]:
    df = pd.read_csv(io.BytesIO(content))
    if df.empty:
        raise ValueError("Uploaded CSV is empty")

    cols = list(df.columns)
    ts_col = _find_col(cols, COLUMN_ALIASES["ts"])
    close_col = _find_col(cols, COLUMN_ALIASES["close"])
    if not ts_col or not close_col:
        raise ValueError("CSV must contain at least a date/timestamp column and a close/price column")

    open_col = _find_col(cols, COLUMN_ALIASES["open"]) or close_col
    high_col = _find_col(cols, COLUMN_ALIASES["high"]) or close_col
    low_col = _find_col(cols, COLUMN_ALIASES["low"]) or close_col
    adj_col = _find_col(cols, COLUMN_ALIASES["adj_close"])
    vol_col = _find_col(cols, COLUMN_ALIASES["volume"])

    df[ts_col] = pd.to_datetime(df[ts_col], utc=True, errors="coerce")
    df = df.dropna(subset=[ts_col, close_col]).sort_values(ts_col)

    records: list[CandleRecord] = []
    for _, row in df.iterrows():
        ts: datetime = row[ts_col].to_pydatetime()
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        records.append(
            CandleRecord(
                ts=ts,
                open=float(row[open_col]),
                high=float(row[high_col]),
                low=float(row[low_col]),
                close=float(row[close_col]),
                adj_close=None if not adj_col or pd.isna(row[adj_col]) else float(row[adj_col]),
                volume=0 if not vol_col or pd.isna(row[vol_col]) else int(row[vol_col]),
                source=source,
            )
        )
    return records
