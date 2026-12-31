from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.schemas import (
    CreateStrategyRequest,
    StrategyOut,
    StrategyVersionOut,
    ValidateEquationOut,
    ValidateStrategyRequest,
    ValidateStrategyResponse,
)
from app.core.database import get_db
from app.db.models import Strategy, StrategyVersion
from app.engine.dsl_parser import validate_dsl

router = APIRouter(prefix="/api/v1/strategies", tags=["strategy-lab"])


def _to_strategy_out(strategy: Strategy) -> StrategyOut:
    latest = None
    if strategy.versions:
        ver = sorted(strategy.versions, key=lambda v: v.version_number)[-1]
        latest = StrategyVersionOut(
            id=ver.id,
            version_number=ver.version_number,
            entry_dsl=ver.entry_dsl,
            exit_dsl=ver.exit_dsl,
            parsed_ast_meta=ver.parsed_ast_meta or {},
            created_at=ver.created_at,
        )
    return StrategyOut(
        id=strategy.id,
        name=strategy.name,
        description=strategy.description,
        mode=strategy.mode,
        category=strategy.category,
        is_template=strategy.is_template,
        tags=strategy.tags or [],
        latest_version=latest,
        created_at=strategy.created_at,
        updated_at=strategy.updated_at,
    )


@router.post("/validate", response_model=ValidateStrategyResponse)
async def validate_strategy_dsl(payload: ValidateStrategyRequest) -> ValidateStrategyResponse:
    entry_rep, _, _ = validate_dsl(payload.entry_dsl)
    exit_rep, _, _ = validate_dsl(payload.exit_dsl)
    all_inds = sorted(set(entry_rep.indicators) | set(exit_rep.indicators))
    return ValidateStrategyResponse(
        is_valid=entry_rep.is_valid and exit_rep.is_valid,
        entry=ValidateEquationOut(
            is_valid=entry_rep.is_valid,
            errors=entry_rep.errors,
            warnings=entry_rep.warnings,
            indicators=entry_rep.indicators,
            variables=entry_rep.variables,
            warmup_bars=entry_rep.warmup_bars,
        ),
        exit=ValidateEquationOut(
            is_valid=exit_rep.is_valid,
            errors=exit_rep.errors,
            warnings=exit_rep.warnings,
            indicators=exit_rep.indicators,
            variables=exit_rep.variables,
            warmup_bars=exit_rep.warmup_bars,
        ),
        warmup_bars=max(entry_rep.warmup_bars, exit_rep.warmup_bars),
        indicators_used=all_inds,
    )


@router.get("", response_model=list[StrategyOut])
async def list_strategies(db: AsyncSession = Depends(get_db)) -> list[StrategyOut]:
    res = await db.execute(
        select(Strategy)
        .options(selectinload(Strategy.versions))
        .order_by(Strategy.updated_at.desc())
    )
    return [_to_strategy_out(s) for s in res.scalars().all()]


@router.post("", response_model=StrategyOut, status_code=201)
async def create_strategy(
    payload: CreateStrategyRequest, db: AsyncSession = Depends(get_db)
) -> StrategyOut:
    entry_rep, _, _ = validate_dsl(payload.entry_dsl)
    exit_rep, _, _ = validate_dsl(payload.exit_dsl)
    if not (entry_rep.is_valid and exit_rep.is_valid):
        raise HTTPException(
            status_code=400,
            detail={
                "entry_errors": entry_rep.errors,
                "exit_errors": exit_rep.errors,
            },
        )

    strategy = Strategy(
        name=payload.name.strip(),
        description=payload.description,
        mode="dsl",
        category=payload.category,
        tags=payload.tags,
    )
    version = StrategyVersion(
        strategy=strategy,
        version_number=1,
        entry_dsl=payload.entry_dsl.strip(),
        exit_dsl=payload.exit_dsl.strip(),
        parsed_ast_meta={
            "indicators": sorted(set(entry_rep.indicators) | set(exit_rep.indicators)),
            "variables": sorted(set(entry_rep.variables) | set(exit_rep.variables)),
            "warmup_bars": max(entry_rep.warmup_bars, exit_rep.warmup_bars),
        },
    )
    db.add(strategy)
    db.add(version)
    await db.commit()

    res = await db.execute(
        select(Strategy)
        .options(selectinload(Strategy.versions))
        .where(Strategy.id == strategy.id)
    )
    return _to_strategy_out(res.scalar_one())


@router.delete("/{strategy_id}", status_code=204)
async def delete_strategy(strategy_id: UUID, db: AsyncSession = Depends(get_db)) -> None:
    res = await db.execute(select(Strategy).where(Strategy.id == strategy_id))
    strategy = res.scalar_one_or_none()
    if strategy is None:
        raise HTTPException(status_code=404, detail="Strategy not found")
    await db.delete(strategy)
    await db.commit()
