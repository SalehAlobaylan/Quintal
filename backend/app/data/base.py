from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import date, datetime


@dataclass(frozen=True)
class AssetSeed:
    ticker: str
    provider_symbol: str
    name_en: str
    name_ar: str
    asset_class: str
    sector: str
    exchange: str
    currency: str
    trading_days: str


@dataclass(frozen=True)
class CandleRecord:
    ts: datetime
    open: float
    high: float
    low: float
    close: float
    adj_close: float | None
    volume: int
    source: str


DEFAULT_ASSET_SEEDS: list[AssetSeed] = [
    AssetSeed("^TASI.SR", "^TASI.SR", "Tadawul All Share Index", "مؤشر السوق الرئيسية تاسي", "index", "Index", "TADAWUL", "SAR", "SUN_THU"),
    AssetSeed("2222.SR", "2222.SR", "Saudi Aramco", "أرامكو السعودية", "equity", "Energy", "TADAWUL", "SAR", "SUN_THU"),
    AssetSeed("1180.SR", "1180.SR", "Al Rajhi Bank", "مصرف الراجحي", "equity", "Banking", "TADAWUL", "SAR", "SUN_THU"),
    AssetSeed("2010.SR", "2010.SR", "SABIC", "سابك", "equity", "Materials", "TADAWUL", "SAR", "SUN_THU"),
    AssetSeed("7010.SR", "7010.SR", "stc", "إس تي سي", "equity", "Telecom", "TADAWUL", "SAR", "SUN_THU"),
    AssetSeed("1010.SR", "1010.SR", "Riyad Bank", "بنك الرياض", "equity", "Banking", "TADAWUL", "SAR", "SUN_THU"),
    AssetSeed("1211.SR", "1211.SR", "Ma'aden", "معادن", "equity", "Materials", "TADAWUL", "SAR", "SUN_THU"),
    AssetSeed("2280.SR", "2280.SR", "Almarai", "المراعي", "equity", "Food & Beverages", "TADAWUL", "SAR", "SUN_THU"),
    AssetSeed("BZ=F", "BZ=F", "Brent Crude Oil Futures", "عقود نفط برنت", "commodity", "Energy", "GLOBAL", "USD", "MON_FRI"),
    AssetSeed("SPY", "SPY", "SPDR S&P 500 ETF", "صندوق مؤشر S&P 500", "etf", "Index", "NYSE", "USD", "MON_FRI"),
]


class DataProvider(ABC):
    name: str

    @abstractmethod
    def fetch_candles(
        self,
        provider_symbol: str,
        start_date: date,
        end_date: date,
        timeframe: str = "1d",
    ) -> list[CandleRecord]:
        raise NotImplementedError
