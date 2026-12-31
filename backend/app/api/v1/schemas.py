from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal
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


# --- Macro Series ---
class MacroSeriesOut(BaseModel):
    id: UUID
    code: str
    name_en: str
    name_ar: str | None = None
    source: str
    frequency: str
    unit: str | None = None
    country: str | None = None
    observation_count: int = 0
    first_date: str | None = None
    last_date: str | None = None
    latest_value: float | None = None


class SyncMacroRequest(BaseModel):
    code: str = Field(..., examples=["FRED:DCOILBRENTEU"])
    start_date: date | None = None
    end_date: date | None = None


class MacroObservationOut(BaseModel):
    obs_date: str
    value: float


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


class ValidatePythonRequest(BaseModel):
    python_code: str


class ValidatePythonResponse(BaseModel):
    is_valid: bool
    errors: list[str]


class CreateStrategyRequest(BaseModel):
    name: str
    description: str | None = None
    mode: Literal["dsl", "python"] = "dsl"
    category: str = "momentum"
    entry_dsl: str | None = None
    exit_dsl: str | None = None
    python_code: str | None = None
    default_params: dict[str, Any] = Field(default_factory=dict)
    tags: list[str] = Field(default_factory=list)


class CreateStrategyVersionRequest(BaseModel):
    entry_dsl: str | None = None
    exit_dsl: str | None = None
    python_code: str | None = None
    default_params: dict[str, Any] = Field(default_factory=dict)


class StrategyVersionOut(BaseModel):
    id: UUID
    version_number: int
    entry_dsl: str | None = None
    exit_dsl: str | None = None
    python_code: str | None = None
    default_params: dict[str, Any] = Field(default_factory=dict)
    parsed_ast_meta: dict[str, Any] = Field(default_factory=dict)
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
    version_count: int = 1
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
    params_override: dict[str, Any] | None = None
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
    strategy_name: str | None = None
    strategy_mode: str | None = None
    version_number: int | None = None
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


# --- Phase 2: Compare, Robustness, Econometrics & Jobs ---
class CompareRunsRequest(BaseModel):
    run_ids: list[UUID] = Field(..., min_length=2, max_length=6)


class ParameterSweepRequest(BaseModel):
    ticker: str
    start_date: date
    end_date: date
    timeframe: str = "1d"
    entry_template: str = Field(..., examples=["EMA({fast}) > EMA({slow})"])
    exit_template: str = Field(..., examples=["EMA({fast}) < EMA({slow})"])
    param_x_name: str = Field(..., examples=["fast"])
    param_x_values: list[float] = Field(..., min_length=2, max_length=12)
    param_y_name: str | None = Field(default=None, examples=["slow"])
    param_y_values: list[float] | None = Field(default=None, max_length=12)
    initial_capital: float = 100_000.0
    commission_pct: float = 0.1
    slippage_bps: float = 5.0
    auto_sync_data: bool = True


class WalkForwardRequest(BaseModel):
    strategy_version_id: UUID
    ticker: str
    start_date: date
    end_date: date
    timeframe: str = "1d"
    num_folds: int = Field(default=4, ge=2, le=8)
    in_sample_ratio: float = Field(default=0.7, ge=0.5, le=0.85)
    initial_capital: float = 100_000.0
    commission_pct: float = 0.1
    slippage_bps: float = 5.0
    auto_sync_data: bool = True


class MonteCarloRequest(BaseModel):
    run_id: UUID
    iterations: int = Field(default=1000, ge=100, le=5000)
    seed: int = 42


class CorrelationRequest(BaseModel):
    tickers: list[str] = Field(default_factory=list)
    macro_codes: list[str] = Field(default_factory=list)
    start_date: date
    end_date: date
    timeframe: str = "1d"
    auto_sync_data: bool = True


class RegimeAttributionRequest(BaseModel):
    run_id: UUID
    market_ticker: str = "^TASI.SR"
    trend_window: int = Field(default=50, ge=10, le=200)
    vol_window: int = Field(default=20, ge=5, le=100)
    auto_sync_data: bool = True


class EventStudyRequest(BaseModel):
    ticker: str
    benchmark_ticker: str = "^TASI.SR"
    event_dates: list[str] = Field(..., min_length=1, max_length=25)
    pre_window: int = Field(default=10, ge=2, le=30)
    post_window: int = Field(default=10, ge=2, le=30)
    estimation_window: int = Field(default=90, ge=30, le=250)
    start_date: date
    end_date: date
    auto_sync_data: bool = True


class ResearchJobOut(BaseModel):
    id: UUID
    job_type: str
    status: str
    progress_pct: int
    payload: dict[str, Any]
    result_ref: UUID | None = None
    error_message: str | None = None
    created_at: datetime
    started_at: datetime | None = None
    finished_at: datetime | None = None
