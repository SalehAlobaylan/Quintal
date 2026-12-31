from __future__ import annotations

import csv
from datetime import date, datetime
import io
from typing import Any

import httpx
import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models import MacroObservation, MacroSeries

DEFAULT_MACRO_SEEDS: list[dict[str, Any]] = [
    {
        "code": "FRED:FEDFUNDS",
        "name_en": "US Federal Funds Effective Rate",
        "name_ar": "سعر الفائدة الفيدرالي الأمريكي",
        "source": "fred",
        "frequency": "monthly",
        "unit": "Percent",
        "country": "USA",
        "metadata_": {"series_id": "FEDFUNDS"},
    },
    {
        "code": "FRED:DGS10",
        "name_en": "US 10-Year Treasury Constant Maturity",
        "name_ar": "عائد سندات الخزانة الأمريكية (10 سنوات)",
        "source": "fred",
        "frequency": "daily",
        "unit": "Percent",
        "country": "USA",
        "metadata_": {"series_id": "DGS10"},
    },
    {
        "code": "FRED:T10Y2Y",
        "name_en": "US 10Y-2Y Treasury Yield Spread",
        "name_ar": "فارق منحنى العائد الأمريكي (10-2 سنوات)",
        "source": "fred",
        "frequency": "daily",
        "unit": "Percent",
        "country": "USA",
        "metadata_": {"series_id": "T10Y2Y"},
    },
    {
        "code": "FRED:CPIAUCSL",
        "name_en": "US Consumer Price Index (All Urban)",
        "name_ar": "مؤشر أسعار المستهلك الأمريكي (CPI)",
        "source": "fred",
        "frequency": "monthly",
        "unit": "Index 1982-1984=100",
        "country": "USA",
        "metadata_": {"series_id": "CPIAUCSL"},
    },
    {
        "code": "FRED:DCOILBRENTEU",
        "name_en": "Brent Crude Oil Spot Price (Europe)",
        "name_ar": "سعر خام برنت الفوري",
        "source": "fred",
        "frequency": "daily",
        "unit": "USD per Barrel",
        "country": "GLOBAL",
        "metadata_": {"series_id": "DCOILBRENTEU"},
    },
    {
        "code": "WB:SAU:FP.CPI.TOTL.ZG",
        "name_en": "Saudi Arabia Inflation (CPI Annual %)",
        "name_ar": "معدل التضخم السنوي في السعودية (%)",
        "source": "worldbank",
        "frequency": "annual",
        "unit": "Percent",
        "country": "SAU",
        "metadata_": {"country_iso": "SAU", "indicator": "FP.CPI.TOTL.ZG"},
    },
    {
        "code": "WB:SAU:NY.GDP.MKTP.KD.ZG",
        "name_en": "Saudi Arabia Real GDP Growth (Annual %)",
        "name_ar": "نمو الناتج المحلي الحقيقي السعودي (%)",
        "source": "worldbank",
        "frequency": "annual",
        "unit": "Percent",
        "country": "SAU",
        "metadata_": {"country_iso": "SAU", "indicator": "NY.GDP.MKTP.KD.ZG"},
    },
]


async def seed_default_macro_series(db: AsyncSession) -> int:
    created = 0
    for item in DEFAULT_MACRO_SEEDS:
        res = await db.execute(select(MacroSeries).where(MacroSeries.code == item["code"]))
        if res.scalar_one_or_none() is None:
            db.add(MacroSeries(**item))
            created += 1
    if created > 0:
        await db.commit()
    return created


async def list_macro_series(db: AsyncSession) -> list[dict[str, Any]]:
    res = await db.execute(select(MacroSeries).order_by(MacroSeries.country, MacroSeries.code))
    all_series = res.scalars().all()

    stats_res = await db.execute(
        select(
            MacroObservation.series_id,
            func.count(MacroObservation.id).label("obs_count"),
            func.min(MacroObservation.obs_date).label("first_date"),
            func.max(MacroObservation.obs_date).label("last_date"),
        ).group_by(MacroObservation.series_id)
    )
    stats_map = {row.series_id: row for row in stats_res.all()}

    items: list[dict[str, Any]] = []
    for s in all_series:
        st = stats_map.get(s.id)
        latest_val: float | None = None
        if st and st.last_date:
            lv_res = await db.execute(
                select(MacroObservation.value).where(
                    MacroObservation.series_id == s.id,
                    MacroObservation.obs_date == st.last_date,
                )
            )
            latest_val = lv_res.scalar_one_or_none()

        items.append(
            {
                "id": s.id,
                "code": s.code,
                "name_en": s.name_en,
                "name_ar": s.name_ar,
                "source": s.source,
                "frequency": s.frequency,
                "unit": s.unit,
                "country": s.country,
                "observation_count": int(st.obs_count) if st else 0,
                "first_date": st.first_date.isoformat() if st and st.first_date else None,
                "last_date": st.last_date.isoformat() if st and st.last_date else None,
                "latest_value": round(float(latest_val), 4) if latest_val is not None else None,
            }
        )
    return items


async def _fetch_fred_observations(
    series_id: str, start_date: date | None, end_date: date | None
) -> list[tuple[date, float]]:
    settings = get_settings()
    scheme = "https"
    rows: list[tuple[date, float]] = []

    async with httpx.AsyncClient(timeout=25.0) as client:
        if settings.fred_api_key:
            url = f"{scheme}://{settings.fred_api_host}/fred/series/observations"
            params: dict[str, str] = {
                "series_id": series_id,
                "api_key": settings.fred_api_key,
                "file_type": "json",
            }
            if start_date:
                params["observation_start"] = start_date.isoformat()
            if end_date:
                params["observation_end"] = end_date.isoformat()
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            payload = resp.json()
            for obs in payload.get("observations", []):
                val_str = obs.get("value", ".")
                if val_str in (".", "", None):
                    continue
                try:
                    rows.append((date.fromisoformat(obs["date"]), float(val_str)))
                except (ValueError, KeyError):
                    continue
        else:
            # Public FRED CSV endpoint requires no API key
            url = f"{scheme}://{settings.fred_web_host}/graph/fredgraph.csv"
            params = {"id": series_id}
            if start_date:
                params["cosd"] = start_date.isoformat()
            if end_date:
                params["coed"] = end_date.isoformat()
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            reader = csv.reader(io.StringIO(resp.text))
            next(reader, None)  # skip header
            for line in reader:
                if len(line) < 2 or line[1] in (".", "", None):
                    continue
                try:
                    d = date.fromisoformat(line[0].strip())
                    if start_date and d < start_date:
                        continue
                    if end_date and d > end_date:
                        continue
                    rows.append((d, float(line[1].strip())))
                except ValueError:
                    continue

    return rows


async def _fetch_worldbank_observations(
    country_iso: str, indicator: str, start_date: date | None, end_date: date | None
) -> list[tuple[date, float]]:
    settings = get_settings()
    scheme = "https"
    url = f"{scheme}://{settings.worldbank_api_host}/v2/country/{country_iso}/indicator/{indicator}"
    params: dict[str, str] = {"format": "json", "per_page": "200"}
    if start_date and end_date:
        params["date"] = f"{start_date.year}:{end_date.year}"

    async with httpx.AsyncClient(timeout=25.0) as client:
        resp = await client.get(url, params=params)
        resp.raise_for_status()
        payload = resp.json()

    if not isinstance(payload, list) or len(payload) < 2 or not isinstance(payload[1], list):
        return []

    rows: list[tuple[date, float]] = []
    for item in payload[1]:
        val = item.get("value")
        yr = item.get("date")
        if val is None or not yr:
            continue
        try:
            obs_d = date(int(yr), 12, 31)
            rows.append((obs_d, float(val)))
        except (ValueError, TypeError):
            continue
    return rows


async def sync_macro_series(
    db: AsyncSession,
    code: str,
    start_date: date | None = None,
    end_date: date | None = None,
) -> dict[str, Any]:
    norm_code = code.strip().upper()
    res = await db.execute(select(MacroSeries).where(MacroSeries.code == norm_code))
    series = res.scalar_one_or_none()

    if series is None:
        # Allow on-the-fly registration of FRED:<ID> or WB:<ISO>:<INDICATOR>
        parts = norm_code.split(":")
        if parts[0] == "FRED" and len(parts) == 2:
            series = MacroSeries(
                code=norm_code,
                name_en=f"FRED {parts[1]}",
                source="fred",
                frequency="daily",
                country="USA",
                metadata_={"series_id": parts[1]},
            )
            db.add(series)
            await db.flush()
        elif parts[0] == "WB" and len(parts) == 3:
            series = MacroSeries(
                code=norm_code,
                name_en=f"World Bank {parts[1]} {parts[2]}",
                source="worldbank",
                frequency="annual",
                country=parts[1],
                metadata_={"country_iso": parts[1], "indicator": parts[2]},
            )
            db.add(series)
            await db.flush()
        else:
            raise ValueError(
                f"Unknown macro series '{code}'. Use seeded code, 'FRED:<SERIES_ID>', or 'WB:<COUNTRY_ISO>:<INDICATOR>'."
            )

    meta = series.metadata_ or {}
    if series.source == "fred":
        series_id = meta.get("series_id") or norm_code.replace("FRED:", "")
        obs_rows = await _fetch_fred_observations(series_id, start_date, end_date)
    elif series.source == "worldbank":
        iso = meta.get("country_iso") or "SAU"
        ind = meta.get("indicator") or norm_code.split(":")[-1]
        obs_rows = await _fetch_worldbank_observations(iso, ind, start_date, end_date)
    else:
        raise ValueError(f"Unsupported macro source: {series.source}")

    if not obs_rows:
        await db.commit()
        return {"code": series.code, "observations_upserted": 0}

    payload = [
        {"series_id": series.id, "obs_date": d, "value": v}
        for d, v in obs_rows
    ]
    stmt = pg_insert(MacroObservation).values(payload)
    stmt = stmt.on_conflict_do_update(
        index_elements=["series_id", "obs_date"],
        set_={"value": stmt.excluded.value},
    )
    await db.execute(stmt)
    await db.commit()

    return {
        "code": series.code,
        "observations_upserted": len(payload),
        "first_date": min(d for d, _ in obs_rows).isoformat(),
        "last_date": max(d for d, _ in obs_rows).isoformat(),
    }


async def get_macro_observations(
    db: AsyncSession,
    code: str,
    start_date: date | None = None,
    end_date: date | None = None,
) -> list[dict[str, Any]]:
    norm_code = code.strip().upper()
    res = await db.execute(select(MacroSeries).where(MacroSeries.code == norm_code))
    series = res.scalar_one_or_none()
    if series is None:
        return []

    q = select(MacroObservation).where(MacroObservation.series_id == series.id)
    if start_date:
        q = q.where(MacroObservation.obs_date >= start_date)
    if end_date:
        q = q.where(MacroObservation.obs_date <= end_date)
    q = q.order_by(MacroObservation.obs_date.asc())

    obs_res = await db.execute(q)
    return [
        {"obs_date": row.obs_date.isoformat(), "value": float(row.value)}
        for row in obs_res.scalars().all()
    ]


async def load_macro_series_pd(
    db: AsyncSession,
    code: str,
    start_date: date | None = None,
    end_date: date | None = None,
) -> pd.Series:
    obs = await get_macro_observations(db, code, start_date, end_date)
    if not obs:
        return pd.Series(dtype=float)
    idx = pd.to_datetime([datetime.fromisoformat(o["obs_date"]) for o in obs], utc=True)
    return pd.Series([o["value"] for o in obs], index=idx, name=code.strip().upper())
