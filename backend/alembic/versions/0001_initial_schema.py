"""Initial Quintal schema (13 core tables)

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-31
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "assets",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("ticker", sa.String(32), nullable=False, unique=True),
        sa.Column("provider_symbol", sa.String(64), nullable=False),
        sa.Column("name_en", sa.String(255), nullable=False),
        sa.Column("name_ar", sa.String(255), nullable=True),
        sa.Column("asset_class", sa.String(32), nullable=False, server_default="equity"),
        sa.Column("sector", sa.String(128), nullable=True),
        sa.Column("exchange", sa.String(32), nullable=False, server_default="TADAWUL"),
        sa.Column("currency", sa.String(16), nullable=False, server_default="SAR"),
        sa.Column("trading_days", sa.String(16), nullable=False, server_default="SUN_THU"),
        sa.Column("metadata", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_assets_ticker", "assets", ["ticker"], unique=True)

    op.create_table(
        "market_candles",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "asset_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("assets.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("timeframe", sa.String(16), nullable=False, server_default="1d"),
        sa.Column("ts", sa.DateTime(timezone=True), nullable=False),
        sa.Column("open", sa.Double(), nullable=False),
        sa.Column("high", sa.Double(), nullable=False),
        sa.Column("low", sa.Double(), nullable=False),
        sa.Column("close", sa.Double(), nullable=False),
        sa.Column("adj_close", sa.Double(), nullable=True),
        sa.Column("volume", sa.BigInteger(), nullable=False, server_default="0"),
        sa.Column("source", sa.String(32), nullable=False, server_default="yfinance"),
        sa.UniqueConstraint("asset_id", "timeframe", "ts", name="uq_market_candles_asset_tf_ts"),
    )
    op.create_index(
        "ix_market_candles_asset_tf_ts_desc", "market_candles", ["asset_id", "timeframe", "ts"]
    )

    op.create_table(
        "macro_series",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(128), nullable=False, unique=True),
        sa.Column("name_en", sa.String(255), nullable=False),
        sa.Column("name_ar", sa.String(255), nullable=True),
        sa.Column("source", sa.String(32), nullable=False),
        sa.Column("frequency", sa.String(32), nullable=False, server_default="monthly"),
        sa.Column("unit", sa.String(64), nullable=True),
        sa.Column("country", sa.String(64), nullable=True),
        sa.Column("metadata", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_macro_series_code", "macro_series", ["code"], unique=True)

    op.create_table(
        "macro_observations",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "series_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("macro_series.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("obs_date", sa.Date(), nullable=False),
        sa.Column("value", sa.Double(), nullable=False),
        sa.UniqueConstraint("series_id", "obs_date", name="uq_macro_obs_series_date"),
    )
    op.create_index("ix_macro_obs_series_date", "macro_observations", ["series_id", "obs_date"])

    op.create_table(
        "strategies",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("mode", sa.String(16), nullable=False, server_default="dsl"),
        sa.Column("category", sa.String(64), nullable=False, server_default="momentum"),
        sa.Column("is_template", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("tags", postgresql.ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table(
        "strategy_versions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "strategy_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("strategies.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("version_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("entry_dsl", sa.Text(), nullable=True),
        sa.Column("exit_dsl", sa.Text(), nullable=True),
        sa.Column("python_code", sa.Text(), nullable=True),
        sa.Column("default_params", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("parsed_ast_meta", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("strategy_id", "version_number", name="uq_strategy_version_num"),
    )

    op.create_table(
        "experiments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("hypothesis", sa.Text(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("tags", postgresql.ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table(
        "experiment_runs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "experiment_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("experiments.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "strategy_version_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("strategy_versions.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("run_type", sa.String(32), nullable=False, server_default="backtest"),
        sa.Column("status", sa.String(32), nullable=False, server_default="queued"),
        sa.Column("tickers", postgresql.ARRAY(sa.Text()), nullable=False, server_default="{}"),
        sa.Column("benchmark_ticker", sa.String(32), nullable=True),
        sa.Column("timeframe", sa.String(16), nullable=False, server_default="1d"),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("config", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("data_snapshot_hash", sa.String(64), nullable=True),
        sa.Column("metrics", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "run_equity_points",
        sa.Column(
            "run_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("experiment_runs.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("ts", sa.DateTime(timezone=True), primary_key=True),
        sa.Column("equity", sa.Double(), nullable=False),
        sa.Column("cash", sa.Double(), nullable=False),
        sa.Column("drawdown_pct", sa.Double(), nullable=False, server_default="0"),
        sa.Column("benchmark_equity", sa.Double(), nullable=True),
        sa.Column("regime_label", sa.String(32), nullable=True),
    )

    op.create_table(
        "run_trades",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "run_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("experiment_runs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("ticker", sa.String(32), nullable=False),
        sa.Column("side", sa.String(8), nullable=False),
        sa.Column("entry_ts", sa.DateTime(timezone=True), nullable=False),
        sa.Column("exit_ts", sa.DateTime(timezone=True), nullable=True),
        sa.Column("entry_price", sa.Double(), nullable=False),
        sa.Column("exit_price", sa.Double(), nullable=True),
        sa.Column("quantity", sa.Double(), nullable=False),
        sa.Column("commission", sa.Double(), nullable=False, server_default="0"),
        sa.Column("slippage", sa.Double(), nullable=False, server_default="0"),
        sa.Column("pnl", sa.Double(), nullable=True),
        sa.Column("pnl_pct", sa.Double(), nullable=True),
        sa.Column("holding_days", sa.Integer(), nullable=True),
        sa.Column("exit_reason", sa.String(32), nullable=True),
        sa.Column("indicator_snapshot", postgresql.JSONB(), nullable=False, server_default="{}"),
    )
    op.create_index("ix_run_trades_run_id", "run_trades", ["run_id"])

    op.create_table(
        "robustness_results",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "run_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("experiment_runs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("analysis_type", sa.String(32), nullable=False),
        sa.Column("payload", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table(
        "research_jobs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("job_type", sa.String(64), nullable=False),
        sa.Column("status", sa.String(32), nullable=False, server_default="pending"),
        sa.Column("progress_pct", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("payload", postgresql.JSONB(), nullable=False, server_default="{}"),
        sa.Column("result_ref", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_research_jobs_status_created", "research_jobs", ["status", "created_at"])

    op.create_table(
        "mcp_connections",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(128), nullable=False, unique=True),
        sa.Column("transport", sa.String(32), nullable=False, server_default="streamable_http"),
        sa.Column("endpoint_url", sa.Text(), nullable=False),
        sa.Column("auth_header_env_key", sa.String(128), nullable=True),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("discovered_tools", postgresql.JSONB(), nullable=False, server_default="[]"),
        sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("mcp_connections")
    op.drop_table("research_jobs")
    op.drop_table("robustness_results")
    op.drop_table("run_trades")
    op.drop_table("run_equity_points")
    op.drop_table("experiment_runs")
    op.drop_table("experiments")
    op.drop_table("strategy_versions")
    op.drop_table("strategies")
    op.drop_table("macro_observations")
    op.drop_table("macro_series")
    op.drop_table("market_candles")
    op.drop_table("assets")
