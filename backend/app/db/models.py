from datetime import date, datetime
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Double,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Asset(Base):
    __tablename__ = "assets"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    ticker: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    provider_symbol: Mapped[str] = mapped_column(String(64), nullable=False)
    name_en: Mapped[str] = mapped_column(String(255), nullable=False)
    name_ar: Mapped[str | None] = mapped_column(String(255), nullable=True)
    asset_class: Mapped[str] = mapped_column(String(32), nullable=False, default="equity")
    sector: Mapped[str | None] = mapped_column(String(128), nullable=True)
    exchange: Mapped[str] = mapped_column(String(32), nullable=False, default="TADAWUL")
    currency: Mapped[str] = mapped_column(String(16), nullable=False, default="SAR")
    trading_days: Mapped[str] = mapped_column(String(16), nullable=False, default="SUN_THU")
    metadata_: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    candles: Mapped[list["MarketCandle"]] = relationship(
        back_populates="asset", cascade="all, delete-orphan"
    )


class MarketCandle(Base):
    __tablename__ = "market_candles"
    __table_args__ = (
        UniqueConstraint("asset_id", "timeframe", "ts", name="uq_market_candles_asset_tf_ts"),
        Index("ix_market_candles_asset_tf_ts_desc", "asset_id", "timeframe", "ts"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    asset_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("assets.id", ondelete="CASCADE"), nullable=False
    )
    timeframe: Mapped[str] = mapped_column(String(16), nullable=False, default="1d")
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    open: Mapped[float] = mapped_column(Double, nullable=False)
    high: Mapped[float] = mapped_column(Double, nullable=False)
    low: Mapped[float] = mapped_column(Double, nullable=False)
    close: Mapped[float] = mapped_column(Double, nullable=False)
    adj_close: Mapped[float | None] = mapped_column(Double, nullable=True)
    volume: Mapped[int] = mapped_column(BigInteger, nullable=False, default=0)
    source: Mapped[str] = mapped_column(String(32), nullable=False, default="yfinance")

    asset: Mapped["Asset"] = relationship(back_populates="candles")


class MacroSeries(Base):
    __tablename__ = "macro_series"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    code: Mapped[str] = mapped_column(String(128), unique=True, nullable=False, index=True)
    name_en: Mapped[str] = mapped_column(String(255), nullable=False)
    name_ar: Mapped[str | None] = mapped_column(String(255), nullable=True)
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    frequency: Mapped[str] = mapped_column(String(32), nullable=False, default="monthly")
    unit: Mapped[str | None] = mapped_column(String(64), nullable=True)
    country: Mapped[str | None] = mapped_column(String(64), nullable=True)
    metadata_: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    observations: Mapped[list["MacroObservation"]] = relationship(
        back_populates="series", cascade="all, delete-orphan"
    )


class MacroObservation(Base):
    __tablename__ = "macro_observations"
    __table_args__ = (
        UniqueConstraint("series_id", "obs_date", name="uq_macro_obs_series_date"),
        Index("ix_macro_obs_series_date", "series_id", "obs_date"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    series_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("macro_series.id", ondelete="CASCADE"), nullable=False
    )
    obs_date: Mapped[date] = mapped_column(Date, nullable=False)
    value: Mapped[float] = mapped_column(Double, nullable=False)

    series: Mapped["MacroSeries"] = relationship(back_populates="observations")


class Strategy(Base):
    __tablename__ = "strategies"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    mode: Mapped[str] = mapped_column(String(16), nullable=False, default="dsl")
    category: Mapped[str] = mapped_column(String(64), nullable=False, default="momentum")
    is_template: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    versions: Mapped[list["StrategyVersion"]] = relationship(
        back_populates="strategy", cascade="all, delete-orphan"
    )


class StrategyVersion(Base):
    __tablename__ = "strategy_versions"
    __table_args__ = (
        UniqueConstraint("strategy_id", "version_number", name="uq_strategy_version_num"),
    )

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    strategy_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("strategies.id", ondelete="CASCADE"), nullable=False
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    entry_dsl: Mapped[str | None] = mapped_column(Text, nullable=True)
    exit_dsl: Mapped[str | None] = mapped_column(Text, nullable=True)
    python_code: Mapped[str | None] = mapped_column(Text, nullable=True)
    default_params: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    parsed_ast_meta: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    strategy: Mapped["Strategy"] = relationship(back_populates="versions")


class Experiment(Base):
    __tablename__ = "experiments"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    hypothesis: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    runs: Mapped[list["ExperimentRun"]] = relationship(
        back_populates="experiment", cascade="all, delete-orphan"
    )


class ExperimentRun(Base):
    __tablename__ = "experiment_runs"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    experiment_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("experiments.id", ondelete="SET NULL"), nullable=True
    )
    strategy_version_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("strategy_versions.id", ondelete="RESTRICT"), nullable=False
    )
    run_type: Mapped[str] = mapped_column(String(32), nullable=False, default="backtest")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="queued")
    tickers: Mapped[list[str]] = mapped_column(ARRAY(Text), nullable=False, default=list)
    benchmark_ticker: Mapped[str | None] = mapped_column(String(32), nullable=True)
    timeframe: Mapped[str] = mapped_column(String(16), nullable=False, default="1d")
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    config: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    data_snapshot_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    metrics: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    experiment: Mapped["Experiment | None"] = relationship(back_populates="runs")
    equity_points: Mapped[list["RunEquityPoint"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )
    trades: Mapped[list["RunTrade"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )
    robustness_results: Mapped[list["RobustnessResult"]] = relationship(
        back_populates="run", cascade="all, delete-orphan"
    )


class RunEquityPoint(Base):
    __tablename__ = "run_equity_points"

    run_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("experiment_runs.id", ondelete="CASCADE"),
        primary_key=True,
    )
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    equity: Mapped[float] = mapped_column(Double, nullable=False)
    cash: Mapped[float] = mapped_column(Double, nullable=False)
    drawdown_pct: Mapped[float] = mapped_column(Double, nullable=False, default=0.0)
    benchmark_equity: Mapped[float | None] = mapped_column(Double, nullable=True)
    regime_label: Mapped[str | None] = mapped_column(String(32), nullable=True)

    run: Mapped["ExperimentRun"] = relationship(back_populates="equity_points")


class RunTrade(Base):
    __tablename__ = "run_trades"
    __table_args__ = (Index("ix_run_trades_run_id", "run_id"),)

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    run_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("experiment_runs.id", ondelete="CASCADE"), nullable=False
    )
    ticker: Mapped[str] = mapped_column(String(32), nullable=False)
    side: Mapped[str] = mapped_column(String(8), nullable=False)
    entry_ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    exit_ts: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    entry_price: Mapped[float] = mapped_column(Double, nullable=False)
    exit_price: Mapped[float | None] = mapped_column(Double, nullable=True)
    quantity: Mapped[float] = mapped_column(Double, nullable=False)
    commission: Mapped[float] = mapped_column(Double, nullable=False, default=0.0)
    slippage: Mapped[float] = mapped_column(Double, nullable=False, default=0.0)
    pnl: Mapped[float | None] = mapped_column(Double, nullable=True)
    pnl_pct: Mapped[float | None] = mapped_column(Double, nullable=True)
    holding_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    exit_reason: Mapped[str | None] = mapped_column(String(32), nullable=True)
    indicator_snapshot: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)

    run: Mapped["ExperimentRun"] = relationship(back_populates="trades")


class RobustnessResult(Base):
    __tablename__ = "robustness_results"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    run_id: Mapped[UUID] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("experiment_runs.id", ondelete="CASCADE"), nullable=False
    )
    analysis_type: Mapped[str] = mapped_column(String(32), nullable=False)
    payload: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    run: Mapped["ExperimentRun"] = relationship(back_populates="robustness_results")


class ResearchJob(Base):
    __tablename__ = "research_jobs"
    __table_args__ = (Index("ix_research_jobs_status_created", "status", "created_at"),)

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    job_type: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="pending")
    progress_pct: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    payload: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    result_ref: Mapped[UUID | None] = mapped_column(PGUUID(as_uuid=True), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class McpConnection(Base):
    __tablename__ = "mcp_connections"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    name: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    transport: Mapped[str] = mapped_column(String(32), nullable=False, default="streamable_http")
    endpoint_url: Mapped[str] = mapped_column(Text, nullable=False)
    auth_header_env_key: Mapped[str | None] = mapped_column(String(128), nullable=True)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    discovered_tools: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    last_synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class CountryProfile(Base):
    __tablename__ = "country_profiles"

    iso3: Mapped[str] = mapped_column(String(8), primary_key=True)
    name_en: Mapped[str] = mapped_column(String(128), nullable=False)
    name_ar: Mapped[str] = mapped_column(String(128), nullable=False)
    currency: Mapped[str] = mapped_column(String(8), nullable=False)
    exchange_regime: Mapped[str] = mapped_column(String(32), nullable=False)
    swf_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    metadata_: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class EconomicDocument(Base):
    """Official economic reports (IMF Article IV, MoF Budgets, SAMA/Norges Bank) as SHA-256 assets."""

    __tablename__ = "economic_documents"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    sha256_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    country_iso3: Mapped[str] = mapped_column(
        String(8), ForeignKey("country_profiles.iso3", ondelete="CASCADE"), nullable=False, index=True
    )
    publisher: Mapped[str] = mapped_column(String(64), nullable=False)
    doc_type: Mapped[str] = mapped_column(String(64), nullable=False)
    title_en: Mapped[str] = mapped_column(String(255), nullable=False)
    title_ar: Mapped[str | None] = mapped_column(String(255), nullable=True)
    publication_date: Mapped[date] = mapped_column(Date, nullable=False)
    fiscal_year_label: Mapped[str | None] = mapped_column(String(64), nullable=True)
    language: Mapped[str] = mapped_column(String(16), nullable=False, default="en")
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    local_blob_path: Mapped[str | None] = mapped_column(Text, nullable=True)
    extracted_assumptions: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    reconciliation_passed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    human_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    superseded_by_doc_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("economic_documents.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class EconomicObservation(Base):
    """Bitemporal macro observation separating valid_period, vintage_date, unit_code & gdp_scope."""

    __tablename__ = "economic_observations"
    __table_args__ = (
        UniqueConstraint(
            "country_iso3",
            "indicator_code",
            "period_start",
            "vintage_date",
            "gdp_scope",
            "obs_status",
            name="uq_econ_obs_bitemporal",
        ),
        Index("ix_econ_obs_country_ind_period", "country_iso3", "indicator_code", "period_start"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    country_iso3: Mapped[str] = mapped_column(
        String(8), ForeignKey("country_profiles.iso3", ondelete="CASCADE"), nullable=False
    )
    indicator_code: Mapped[str] = mapped_column(String(64), nullable=False)
    period_start: Mapped[date] = mapped_column(Date, nullable=False)
    period_end: Mapped[date] = mapped_column(Date, nullable=False)
    frequency: Mapped[str] = mapped_column(String(8), nullable=False, default="Q")
    value_numeric: Mapped[float] = mapped_column(Double, nullable=False)
    unit_code: Mapped[str] = mapped_column(String(32), nullable=False)
    gdp_scope: Mapped[str] = mapped_column(String(24), nullable=False, default="total")
    adjustment_flag: Mapped[str] = mapped_column(String(16), nullable=False, default="NSA")
    obs_status: Mapped[str] = mapped_column(String(24), nullable=False, default="actual")
    vintage_date: Mapped[date] = mapped_column(Date, nullable=False)
    source_doc_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("economic_documents.id", ondelete="SET NULL"), nullable=True
    )
    source_page_no: Mapped[int | None] = mapped_column(Integer, nullable=True)
    source_bbox: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    ingested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PolicyEvent(Base):
    """Dated fiscal/monetary/structural milestones for event-study & causal policy models."""

    __tablename__ = "policy_events"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    country_iso3: Mapped[str] = mapped_column(
        String(8), ForeignKey("country_profiles.iso3", ondelete="CASCADE"), nullable=False, index=True
    )
    event_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    title_en: Mapped[str] = mapped_column(String(255), nullable=False)
    title_ar: Mapped[str | None] = mapped_column(String(255), nullable=True)
    source_doc_id: Mapped[UUID | None] = mapped_column(
        PGUUID(as_uuid=True), ForeignKey("economic_documents.id", ondelete="SET NULL"), nullable=True
    )
    metadata_: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
