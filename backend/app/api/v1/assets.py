from __future__ import annotations

from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.schemas import AssetOut, CandleOut, SyncCandlesRequest
from app.core.database import get_db
from app.data.csv_importer import parse_ohlcv_csv
from app.data.service import (
    get_asset_candle_stats,
    seed_default_assets,
    sync_asset_candles,
    upsert_candles,
)
from app.db.models import Asset, MarketCandle

router = APIRouter(prefix="/api/v1/assets", tags=["data-hub"])


@router.get("", response_model=list[AssetOut])
async def list_assets(db: AsyncSession = Depends(get_db)) -> list[AssetOut]:
    res = await db.execute(select(Asset).order_by(Asset.exchange, Asset.ticker))
    assets = list(res.scalars().all())
    stats = await get_asset_candle_stats(db)
    return [
        AssetOut(
            id=a.id,
            ticker=a.ticker,
            provider_symbol=a.provider_symbol,
            name_en=a.name_en,
            name_ar=a.name_ar,
            asset_class=a.asset_class,
            sector=a.sector,
            exchange=a.exchange,
            currency=a.currency,
            trading_days=a.trading_days,
            bar_count=stats.get(a.id, {}).get("bar_count", 0),
            first_ts=stats.get(a.id, {}).get("first_ts"),
            last_ts=stats.get(a.id, {}).get("last_ts"),
        )
        for a in assets
    ]


@router.post("/seed", response_model=list[AssetOut])
async def seed_assets(db: AsyncSession = Depends(get_db)) -> list[AssetOut]:
    await seed_default_assets(db)
    return await list_assets(db)


@router.post("/sync")
async def sync_candles(
    payload: SyncCandlesRequest, db: AsyncSession = Depends(get_db)
) -> dict:
    if payload.start_date > payload.end_date:
        raise HTTPException(status_code=400, detail="start_date must be <= end_date")
    asset, count = await sync_asset_candles(
        db=db,
        ticker=payload.ticker.upper(),
        start_date=payload.start_date,
        end_date=payload.end_date,
        timeframe=payload.timeframe,
    )
    return {
        "ticker": asset.ticker,
        "provider": "yfinance",
        "timeframe": payload.timeframe,
        "bars_upserted": count,
    }


@router.get("/{ticker}/candles", response_model=list[CandleOut])
async def get_candles(
    ticker: str,
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    timeframe: str = Query(default="1d"),
    limit: int = Query(default=1500, le=5000),
    db: AsyncSession = Depends(get_db),
) -> list[CandleOut]:
    res = await db.execute(select(Asset).where(Asset.ticker == ticker.upper()))
    asset = res.scalar_one_or_none()
    if asset is None:
        raise HTTPException(status_code=404, detail=f"Asset '{ticker}' not found")

    stmt = select(MarketCandle).where(
        MarketCandle.asset_id == asset.id,
        MarketCandle.timeframe == timeframe,
    )
    if start_date:
        stmt = stmt.where(
            MarketCandle.ts >= datetime.combine(start_date, datetime.min.time(), tzinfo=timezone.utc)
        )
    if end_date:
        stmt = stmt.where(
            MarketCandle.ts <= datetime.combine(end_date, datetime.max.time(), tzinfo=timezone.utc)
        )

    stmt = stmt.order_by(MarketCandle.ts.asc()).limit(limit)
    rows = (await db.execute(stmt)).scalars().all()
    return [
        CandleOut(
            ts=c.ts,
            open=c.open,
            high=c.high,
            low=c.low,
            close=c.close,
            volume=c.volume,
        )
        for c in rows
    ]


@router.post("/import-csv")
async def import_csv_dataset(
    ticker: str = Form(...),
    name_en: str = Form(...),
    name_ar: str | None = Form(default=None),
    exchange: str = Form(default="CUSTOM"),
    currency: str = Form(default="SAR"),
    timeframe: str = Form(default="1d"),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
) -> dict:
    raw = await file.read()
    try:
        records = parse_ohlcv_csv(raw, source="csv")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    norm_ticker = ticker.strip().upper()
    res = await db.execute(select(Asset).where(Asset.ticker == norm_ticker))
    asset = res.scalar_one_or_none()
    if asset is None:
        asset = Asset(
            ticker=norm_ticker,
            provider_symbol=norm_ticker,
            name_en=name_en.strip(),
            name_ar=name_ar.strip() if name_ar else None,
            asset_class="custom",
            sector="Custom Dataset",
            exchange=exchange,
            currency=currency,
            trading_days="SUN_THU" if currency == "SAR" else "MON_FRI",
        )
        db.add(asset)
        await db.commit()
        await db.refresh(asset)

    count = await upsert_candles(db, asset.id, records, timeframe=timeframe)
    return {"ticker": asset.ticker, "bars_imported": count, "source": "csv"}
