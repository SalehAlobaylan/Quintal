from __future__ import annotations

import asyncio
import hashlib
from datetime import date, datetime, timezone
from typing import Any
from uuid import UUID

import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.data.base import CandleRecord, DataProvider, DEFAULT_ASSET_SEEDS
from app.data.eodhd_provider import EodhdProvider
from app.data.twelvedata_provider import TwelveDataProvider
from app.data.yfinance_provider import YFinanceProvider
from app.db.models import Asset, MarketCandle


def resolve_market_provider(provider_name: str = "auto") -> DataProvider:
    settings = get_settings()
    name = (provider_name or "auto").strip().lower()
    if name == "twelvedata":
        return TwelveDataProvider()
    if name == "eodhd":
        return EodhdProvider()
    if name == "yfinance":
        return YFinanceProvider()
    # Auto: prefer configured premium provider if present, else local-first yfinance
    if settings.twelve_data_api_key:
        return TwelveDataProvider()
    if settings.eodhd_api_key:
        return EodhdProvider()
    return YFinanceProvider()


async def seed_default_assets(db: AsyncSession) -> list[Asset]:
    for seed in DEFAULT_ASSET_SEEDS:
        stmt = (
            pg_insert(Asset)
            .values(
                ticker=seed.ticker,
                provider_symbol=seed.provider_symbol,
                name_en=seed.name_en,
                name_ar=seed.name_ar,
                asset_class=seed.asset_class,
                sector=seed.sector,
                exchange=seed.exchange,
                currency=seed.currency,
                trading_days=seed.trading_days,
            )
            .on_conflict_do_nothing(index_elements=["ticker"])
        )
        await db.execute(stmt)
    await db.commit()
    result = await db.execute(select(Asset).order_by(Asset.exchange, Asset.ticker))
    return list(result.scalars().all())


async def upsert_candles(
    db: AsyncSession, asset_id: UUID, records: list[CandleRecord], timeframe: str = "1d"
) -> int:
    if not records:
        return 0

    rows = [
        {
            "asset_id": asset_id,
            "timeframe": timeframe,
            "ts": rec.ts,
            "open": rec.open,
            "high": rec.high,
            "low": rec.low,
            "close": rec.close,
            "adj_close": rec.adj_close,
            "volume": rec.volume,
            "source": rec.source,
        }
        for rec in records
    ]

    chunk_size = 500
    for i in range(0, len(rows), chunk_size):
        chunk = rows[i : i + chunk_size]
        stmt = pg_insert(MarketCandle).values(chunk)
        stmt = stmt.on_conflict_do_update(
            constraint="uq_market_candles_asset_tf_ts",
            set_={
                "open": stmt.excluded.open,
                "high": stmt.excluded.high,
                "low": stmt.excluded.low,
                "close": stmt.excluded.close,
                "adj_close": stmt.excluded.adj_close,
                "volume": stmt.excluded.volume,
                "source": stmt.excluded.source,
            },
        )
        await db.execute(stmt)

    await db.commit()
    return len(rows)


async def sync_asset_candles(
    db: AsyncSession,
    ticker: str,
    start_date: date,
    end_date: date,
    timeframe: str = "1d",
    provider_name: str = "auto",
) -> tuple[Asset, int]:
    result = await db.execute(select(Asset).where(Asset.ticker == ticker))
    asset = result.scalar_one_or_none()
    if asset is None:
        asset = Asset(
            ticker=ticker,
            provider_symbol=ticker,
            name_en=ticker,
            asset_class="equity",
            exchange="TADAWUL" if ticker.endswith(".SR") else "GLOBAL",
            currency="SAR" if ticker.endswith(".SR") else "USD",
            trading_days="SUN_THU" if ticker.endswith(".SR") else "MON_FRI",
        )
        db.add(asset)
        await db.commit()
        await db.refresh(asset)

    provider = resolve_market_provider(provider_name)
    try:
        records = await asyncio.to_thread(
            provider.fetch_candles, asset.provider_symbol, start_date, end_date, timeframe
        )
    except Exception:
        if provider_name == "auto" and provider.name != "yfinance":
            fallback = YFinanceProvider()
            records = await asyncio.to_thread(
                fallback.fetch_candles, asset.provider_symbol, start_date, end_date, timeframe
            )
        else:
            raise
    count = await upsert_candles(db, asset.id, records, timeframe=timeframe)
    return asset, count


async def load_candles_df(
    db: AsyncSession,
    ticker: str,
    start_date: date,
    end_date: date,
    timeframe: str = "1d",
) -> pd.DataFrame:
    asset_res = await db.execute(select(Asset).where(Asset.ticker == ticker))
    asset = asset_res.scalar_one_or_none()
    if asset is None:
        return pd.DataFrame()

    start_dt = datetime.combine(start_date, datetime.min.time(), tzinfo=timezone.utc)
    end_dt = datetime.combine(end_date, datetime.max.time(), tzinfo=timezone.utc)

    res = await db.execute(
        select(MarketCandle)
        .where(
            MarketCandle.asset_id == asset.id,
            MarketCandle.timeframe == timeframe,
            MarketCandle.ts >= start_dt,
            MarketCandle.ts <= end_dt,
        )
        .order_by(MarketCandle.ts.asc())
    )
    candles = res.scalars().all()
    if not candles:
        return pd.DataFrame()

    df = pd.DataFrame(
        [
            {
                "ts": c.ts,
                "open": c.open,
                "high": c.high,
                "low": c.low,
                "close": c.close,
                "volume": c.volume,
            }
            for c in candles
        ]
    ).set_index("ts")
    return df


def compute_snapshot_hash(df: pd.DataFrame) -> str:
    """Deterministic SHA-256 hash of OHLCV dataset for experiment reproducibility."""
    if df.empty:
        return hashlib.sha256(b"empty").hexdigest()
    payload = df[["open", "high", "low", "close", "volume"]].to_csv().encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


async def get_asset_candle_stats(db: AsyncSession) -> dict[UUID, dict]:
    stmt = select(
        MarketCandle.asset_id,
        func.count(MarketCandle.id).label("bar_count"),
        func.min(MarketCandle.ts).label("first_ts"),
        func.max(MarketCandle.ts).label("last_ts"),
    ).group_by(MarketCandle.asset_id)
    res = await db.execute(stmt)
    return {
        row.asset_id: {
            "bar_count": row.bar_count,
            "first_ts": row.first_ts.isoformat() if row.first_ts else None,
            "last_ts": row.last_ts.isoformat() if row.last_ts else None,
        }
        for row in res.all()
    }


async def list_assets_with_stats(db: AsyncSession) -> list[dict[str, Any]]:
    res = await db.execute(select(Asset).order_by(Asset.exchange, Asset.ticker))
    assets = res.scalars().all()
    stats = await get_asset_candle_stats(db)
    return [
        {
            "id": str(a.id),
            "ticker": a.ticker,
            "name_en": a.name_en,
            "name_ar": a.name_ar,
            "exchange": a.exchange,
            "currency": a.currency,
            "bar_count": stats.get(a.id, {}).get("bar_count", 0),
            "first_ts": stats.get(a.id, {}).get("first_ts"),
            "last_ts": stats.get(a.id, {}).get("last_ts"),
        }
        for a in assets
    ]
