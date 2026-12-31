from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.schemas import MacroObservationOut, MacroSeriesOut, SyncMacroRequest
from app.core.database import get_db
from app.data.macro_providers import (
    get_macro_observations,
    list_macro_series,
    seed_default_macro_series,
    sync_macro_series,
)

router = APIRouter(prefix="/api/v1/macro", tags=["macro-economics"])


@router.get("", response_model=list[MacroSeriesOut])
async def get_macro_catalog(db: AsyncSession = Depends(get_db)) -> list[MacroSeriesOut]:
    items = await list_macro_series(db)
    if not items:
        await seed_default_macro_series(db)
        items = await list_macro_series(db)
    return [MacroSeriesOut(**item) for item in items]


@router.post("/seed")
async def seed_macro(db: AsyncSession = Depends(get_db)) -> dict:
    created = await seed_default_macro_series(db)
    return {"created": created}


@router.post("/sync")
async def sync_macro(
    payload: SyncMacroRequest, db: AsyncSession = Depends(get_db)
) -> dict:
    try:
        return await sync_macro_series(
            db,
            code=payload.code,
            start_date=payload.start_date,
            end_date=payload.end_date,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Macro sync failed: {exc}") from exc


@router.get("/{code:path}/observations", response_model=list[MacroObservationOut])
async def macro_observations(
    code: str,
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> list[MacroObservationOut]:
    obs = await get_macro_observations(db, code, start_date, end_date)
    return [MacroObservationOut(**o) for o in obs]
