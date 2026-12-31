from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any

import httpx

from app.core.config import get_settings
from app.data.base import CandleRecord, DataProvider


def normalize_twelvedata_symbol(symbol: str) -> str:
    s = symbol.strip().upper()
    if s.endswith(".SR"):
        return f"{s[:-3]}:TADAWUL"
    return s


def parse_twelvedata_values(values: list[dict[str, Any]]) -> list[CandleRecord]:
    records: list[CandleRecord] = []
    for row in values:
        dt_str = row.get("datetime")
        if not dt_str:
            continue
        try:
            ts = datetime.fromisoformat(dt_str).replace(tzinfo=timezone.utc)
            o = float(row["open"])
            h = float(row["high"])
            l = float(row["low"])
            c = float(row["close"])
            v = int(float(row.get("volume") or 0))
            records.append(
                CandleRecord(
                    ts=ts,
                    open=o,
                    high=h,
                    low=l,
                    close=c,
                    adj_close=c,
                    volume=v,
                    source="twelvedata",
                )
            )
        except (ValueError, KeyError, TypeError):
            continue
    records.sort(key=lambda r: r.ts)
    return records


class TwelveDataProvider(DataProvider):
    name = "twelvedata"

    def __init__(self, api_key: str | None = None, api_host: str = "api.twelvedata.com") -> None:
        settings = get_settings()
        self.api_key = api_key or settings.twelve_data_api_key
        self.api_host = api_host

    def fetch_candles(
        self,
        provider_symbol: str,
        start_date: date,
        end_date: date,
        timeframe: str = "1d",
    ) -> list[CandleRecord]:
        if not self.api_key:
            raise ValueError("TWELVE_DATA_API_KEY is not configured in .env")

        interval_map = {"1d": "1day", "1h": "1h", "15m": "15min", "1wk": "1week"}
        interval = interval_map.get(timeframe, "1day")
        td_symbol = normalize_twelvedata_symbol(provider_symbol)
        scheme = "https"
        url = f"{scheme}://{self.api_host}/time_series"
        params = {
            "symbol": td_symbol,
            "interval": interval,
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
            "outputsize": "5000",
            "apikey": self.api_key,
        }
        with httpx.Client(timeout=25.0) as client:
            resp = client.get(url, params=params)
            resp.raise_for_status()
            payload = resp.json()

        if payload.get("status") == "error":
            raise ValueError(f"Twelve Data error: {payload.get('message', 'Unknown error')}")

        return parse_twelvedata_values(payload.get("values") or [])
