from __future__ import annotations

from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


# --- Assets & Market Data ---
class AssetOut(BaseModel):
    id: UUID
    ticker: str
    provider_symbol: str
    name_en: str
    name_ar: str | None = None
    asset_class: str
    sector: str | None = None
    exchange: str
    currency: str
    trading_days: str
    bar_count: int = 0
    first_ts: str | None = None
    last_ts: str | None = None


class SyncCandlesRequest(BaseModel):
    ticker: str = Field(..., examples=["2222.SR"])
    start_date: date
    end_date: date
    timeframe: str = "1d"


class CandleOut(BaseModel):
    ts: datetime
    open: float
    high: float
    low: float
    close: float
    volume: int


# --- Strategies ---
class ValidateStrategyRequest(BaseModel):
    entry_dsl: str
    exit_dsl: str


class ValidateEquationOut(BaseModel):
    is_valid: bool
    errors: list[str]
    warnings: list[str]
    indicators: list[str]
    variables: list[str]
    warmup_bars: int


class ValidateStrategyResponse(BaseModel):
    is_valid: bool
    entry: ValidateEquationOut
    exit: ValidateEquationOut
    warmup_bars: int
    indicators_used: list[str]


class CreateStrategyRequest(BaseModel):
    name: str
    description: str | None = None
    category: str = "momentum"
    entry_dsl: str
    exit_dsl: str
    tags: list[str] = Field(default_factory=list)


class StrategyVersionOut(BaseModel):
    id: UUID
    version_number: int
    entry_dsl: str | None
    exit_dsl: str | None
    parsed_ast_meta: dict[str, Any]
    created_at: datetime


class StrategyOut(BaseModel):
    id: UUID
    name: str
    description: str | None
    mode: str
    category: str
    is_template: bool
    tags: list[str]
    latest_version: StrategyVersionOut | None = None
    created_at: datetime
    updated_at: datetime


# --- Backtest Runs ---
class RunBacktestRequest(BaseModel):
    strategy_version_id: UUID
    ticker: str
    benchmark_ticker: str | None = "^TASI.SR"
    start_date: date
    end_date: date
    timeframe: str = "1d"
    initial_capital: float = 100_000.0
    commission_pct: float = 0.1
    slippage_bps: float = 5.0
    max_position_pct: float = 100.0
    stop_loss_pct: float | None = None
    take_profit_pct: float | None = None
    trailing_stop_pct: float | None = None
    execution_timing: str = "next_open"
    auto_sync_data: bool = True


class EquityPointOut(BaseModel):
    ts: datetime
    equity: float
    cash: float
    drawdown_pct: float
    benchmark_equity: float | None = None


class TradeOut(BaseModel):
    id: int
    ticker: str
    side: str
    entry_ts: datetime
    exit_ts: datetime | None
    entry_price: float
    exit_price: float | None
    quantity: float
    commission: float
    slippage: float
    pnl: float | None
    pnl_pct: float | None
    holding_days: int | None
    exit_reason: str | None
    indicator_snapshot: dict[str, Any]


class RunSummaryOut(BaseModel):
    id: UUID
    strategy_version_id: UUID
    run_type: str
    status: str
    tickers: list[str]
    benchmark_ticker: str | None
    timeframe: str
    start_date: date
    end_date: date
    config: dict[str, Any]
    data_snapshot_hash: str | None
    metrics: dict[str, Any]
    created_at: datetime
    completed_at: datetime | None


class RunDetailOut(RunSummaryOut):
    equity_points: list[EquityPointOut]
    trades: list[TradeOut]
