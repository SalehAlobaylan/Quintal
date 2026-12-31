from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any

import httpx

from app.core.config import get_settings
from app.data.base import CandleRecord, DataProvider


def normalize_eodhd_symbol(symbol: str) -> str:
    s = symbol.strip().upper()
    if "." in s:
        return s
    return f"{s}.US"


def parse_eodhd_rows(rows: list[dict[str, Any]]) -> list[CandleRecord]:
    records: list[CandleRecord] = []
    for row in rows:
        d_str = row.get("date")
        if not d_str:
            continue
        try:
            ts = datetime.fromisoformat(d_str).replace(tzinfo=timezone.utc)
            o = float(row["open"])
            h = float(row["high"])
            l = float(row["low"])
            c = float(row["close"])
            adj = float(row["adjusted_close"]) if row.get("adjusted_close") is not None else c
            v = int(float(row.get("volume") or 0))
            records.append(
                CandleRecord(
                    ts=ts,
                    open=o,
                    high=h,
                    low=l,
                    close=c,
                    adj_close=adj,
                    volume=v,
                    source="eodhd",
                )
            )
        except (ValueError, KeyError, TypeError):
            continue
    records.sort(key=lambda r: r.ts)
    return records


class EodhdProvider(DataProvider):
    name = "eodhd"

    def __init__(self, api_key: str | None = None, api_host: str = "eodhd.com") -> None:
        settings = get_settings()
        self.api_key = api_key or settings.eodhd_api_key
        self.api_host = api_host

    def fetch_candles(
        self,
        provider_symbol: str,
        start_date: date,
        end_date: date,
        timeframe: str = "1d",
    ) -> list[CandleRecord]:
        if not self.api_key:
            raise ValueError("EODHD_API_KEY is not configured in .env")

        period_map = {"1d": "d", "1wk": "w", "1mo": "m"}
        period = period_map.get(timeframe, "d")
        eod_sym = normalize_eodhd_symbol(provider_symbol)
        scheme = "https"
        url = f"{scheme}://{self.api_host}/api/eod/{eod_sym}"
        params = {
            "from": start_date.isoformat(),
            "to": end_date.isoformat(),
            "period": period,
            "api_token": self.api_key,
            "fmt": "json",
        }
        with httpx.Client(timeout=25.0) as client:
            resp = client.get(url, params=params)
            resp.raise_for_status()
            payload = resp.json()

        if not isinstance(payload, list):
            raise ValueError("Unexpected EODHD response payload")
        return parse_eodhd_rows(payload)
