from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

import pandas as pd

from app.data.base import CandleRecord, DataProvider


class YFinanceProvider(DataProvider):
    name = "yfinance"

    def fetch_candles(
        self,
        provider_symbol: str,
        start_date: date,
        end_date: date,
        timeframe: str = "1d",
    ) -> list[CandleRecord]:
        import yfinance as yf

        # yfinance end date is exclusive; add 1 day so end_date is included
        end_exclusive = end_date + timedelta(days=1)
        df = yf.download(
            tickers=provider_symbol,
            start=start_date.isoformat(),
            end=end_exclusive.isoformat(),
            interval=timeframe,
            auto_adjust=False,
            progress=False,
            threads=False,
        )

        if df is None or df.empty:
            return []

        # Flatten MultiIndex columns if returned by yfinance >= 0.2.40
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = [col[0] for col in df.columns]

        records: list[CandleRecord] = []
        for idx, row in df.iterrows():
            ts = idx.to_pydatetime() if hasattr(idx, "to_pydatetime") else datetime.fromisoformat(str(idx))
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)

            if pd.isna(row.get("Close")) or pd.isna(row.get("Open")):
                continue

            adj_val = row.get("Adj Close")
            vol_val = row.get("Volume", 0)
            records.append(
                CandleRecord(
                    ts=ts,
                    open=float(row["Open"]),
                    high=float(row["High"]),
                    low=float(row["Low"]),
                    close=float(row["Close"]),
                    adj_close=None if pd.isna(adj_val) else float(adj_val),
                    volume=0 if pd.isna(vol_val) else int(vol_val),
                    source=self.name,
                )
            )
        return records
