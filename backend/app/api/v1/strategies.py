from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.v1.schemas import (
    CreateStrategyRequest,
    CreateStrategyVersionRequest,
    StrategyOut,
    StrategyVersionOut,
    ValidateEquationOut,
    ValidatePythonRequest,
    ValidatePythonResponse,
    ValidateStrategyRequest,
    ValidateStrategyResponse,
)
from app.core.database import get_db
from app.db.models import Strategy, StrategyVersion
from app.engine.dsl_parser import validate_dsl
from app.engine.python_sandbox import validate_python_strategy

router = APIRouter(prefix="/api/v1/strategies", tags=["strategy-lab"])


def _to_version_out(ver: StrategyVersion) -> StrategyVersionOut:
    return StrategyVersionOut(
        id=ver.id,
        version_number=ver.version_number,
        entry_dsl=ver.entry_dsl,
        exit_dsl=ver.exit_dsl,
        python_code=ver.python_code,
        default_params=ver.default_params or {},
        parsed_ast_meta=ver.parsed_ast_meta or {},
        created_at=ver.created_at,
    )


def _to_strategy_out(strategy: Strategy) -> StrategyOut:
    latest = None
    vers = sorted(strategy.versions, key=lambda v: v.version_number) if strategy.versions else []
    if vers:
        latest = _to_version_out(vers[-1])
    return StrategyOut(
        id=strategy.id,
        name=strategy.name,
        description=strategy.description,
        mode=strategy.mode,
        category=strategy.category,
        is_template=strategy.is_template,
        tags=strategy.tags or [],
        latest_version=latest,
        version_count=len(vers),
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


@router.post("/validate-python", response_model=ValidatePythonResponse)
async def validate_strategy_python(payload: ValidatePythonRequest) -> ValidatePythonResponse:
    is_valid, errors = validate_python_strategy(payload.python_code)
    return ValidatePythonResponse(is_valid=is_valid, errors=errors)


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
    parsed_meta: dict = {}
    entry_dsl = payload.entry_dsl.strip() if payload.entry_dsl else None
    exit_dsl = payload.exit_dsl.strip() if payload.exit_dsl else None
    python_code = payload.python_code.strip() if payload.python_code else None

    if payload.mode == "dsl":
        if not entry_dsl or not exit_dsl:
            raise HTTPException(
                status_code=400, detail="DSL strategies require both entry_dsl and exit_dsl"
            )
        entry_rep, _, _ = validate_dsl(entry_dsl)
        exit_rep, _, _ = validate_dsl(exit_dsl)
        if not (entry_rep.is_valid and exit_rep.is_valid):
            raise HTTPException(
                status_code=400,
                detail={
                    "entry_errors": entry_rep.errors,
                    "exit_errors": exit_rep.errors,
                },
            )
        parsed_meta = {
            "indicators": sorted(set(entry_rep.indicators) | set(exit_rep.indicators)),
            "variables": sorted(set(entry_rep.variables) | set(exit_rep.variables)),
            "warmup_bars": max(entry_rep.warmup_bars, exit_rep.warmup_bars),
        }
    else:
        if not python_code:
            raise HTTPException(status_code=400, detail="Python strategies require python_code")
        is_valid, errors = validate_python_strategy(python_code)
        if not is_valid:
            raise HTTPException(status_code=400, detail={"python_errors": errors})
        parsed_meta = {"runtime": "python_sandbox_v1", "entrypoint": "generate_signals"}

    strategy = Strategy(
        name=payload.name.strip(),
        description=payload.description,
        mode=payload.mode,
        category=payload.category,
        tags=payload.tags,
    )
    version = StrategyVersion(
        strategy=strategy,
        version_number=1,
        entry_dsl=entry_dsl if payload.mode == "dsl" else None,
        exit_dsl=exit_dsl if payload.mode == "dsl" else None,
        python_code=python_code if payload.mode == "python" else None,
        default_params=payload.default_params or {},
        parsed_ast_meta=parsed_meta,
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


@router.get("/{strategy_id}/versions", response_model=list[StrategyVersionOut])
async def list_strategy_versions(
    strategy_id: UUID, db: AsyncSession = Depends(get_db)
) -> list[StrategyVersionOut]:
    res = await db.execute(
        select(StrategyVersion)
        .where(StrategyVersion.strategy_id == strategy_id)
        .order_by(StrategyVersion.version_number.desc())
    )
    return [_to_version_out(v) for v in res.scalars().all()]


@router.post("/{strategy_id}/versions", response_model=StrategyVersionOut, status_code=201)
async def create_strategy_version(
    strategy_id: UUID,
    payload: CreateStrategyVersionRequest,
    db: AsyncSession = Depends(get_db),
) -> StrategyVersionOut:
    res = await db.execute(
        select(Strategy)
        .options(selectinload(Strategy.versions))
        .where(Strategy.id == strategy_id)
    )
    strategy = res.scalar_one_or_none()
    if strategy is None:
        raise HTTPException(status_code=404, detail="Strategy not found")

    next_ver = max((v.version_number for v in strategy.versions), default=0) + 1
    parsed_meta: dict = {}

    if strategy.mode == "dsl":
        if not payload.entry_dsl or not payload.exit_dsl:
            raise HTTPException(status_code=400, detail="entry_dsl and exit_dsl are required")
        entry_rep, _, _ = validate_dsl(payload.entry_dsl)
        exit_rep, _, _ = validate_dsl(payload.exit_dsl)
        if not (entry_rep.is_valid and exit_rep.is_valid):
            raise HTTPException(
                status_code=400,
                detail={"entry_errors": entry_rep.errors, "exit_errors": exit_rep.errors},
            )
        parsed_meta = {
            "indicators": sorted(set(entry_rep.indicators) | set(exit_rep.indicators)),
            "variables": sorted(set(entry_rep.variables) | set(exit_rep.variables)),
            "warmup_bars": max(entry_rep.warmup_bars, exit_rep.warmup_bars),
        }
    else:
        if not payload.python_code:
            raise HTTPException(status_code=400, detail="python_code is required")
        is_valid, errors = validate_python_strategy(payload.python_code)
        if not is_valid:
            raise HTTPException(status_code=400, detail={"python_errors": errors})
        parsed_meta = {"runtime": "python_sandbox_v1", "entrypoint": "generate_signals"}

    ver = StrategyVersion(
        strategy_id=strategy.id,
        version_number=next_ver,
        entry_dsl=payload.entry_dsl.strip() if strategy.mode == "dsl" and payload.entry_dsl else None,
        exit_dsl=payload.exit_dsl.strip() if strategy.mode == "dsl" and payload.exit_dsl else None,
        python_code=payload.python_code.strip() if strategy.mode == "python" and payload.python_code else None,
        default_params=payload.default_params or {},
        parsed_ast_meta=parsed_meta,
    )
    db.add(ver)
    await db.commit()
    await db.refresh(ver)
    return _to_version_out(ver)


@router.delete("/{strategy_id}", status_code=204)
async def delete_strategy(strategy_id: UUID, db: AsyncSession = Depends(get_db)) -> None:
    res = await db.execute(select(Strategy).where(Strategy.id == strategy_id))
    strategy = res.scalar_one_or_none()
    if strategy is None:
        raise HTTPException(status_code=404, detail="Strategy not found")
    await db.delete(strategy)
    await db.commit()
