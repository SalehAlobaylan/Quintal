from __future__ import annotations

from typing import Any

PROTOCOL_VERSION = "2024-11-05"
SERVER_INFO = {"name": "quintal-mcp", "version": "0.3.0"}

MCP_TOOLS: list[dict[str, Any]] = [
    {
        "name": "sync_market_data",
        "description": "Fetch and cache OHLCV market candles for a Tadawul (e.g. 2222.SR, ^TASI.SR) or global ticker into local PostgreSQL.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "ticker": {"type": "string", "description": "Ticker symbol (e.g. 2222.SR, ^TASI.SR, BZ=F, SPY)"},
                "start_date": {"type": "string", "description": "ISO date YYYY-MM-DD"},
                "end_date": {"type": "string", "description": "ISO date YYYY-MM-DD"},
                "timeframe": {"type": "string", "default": "1d"},
            },
            "required": ["ticker", "start_date", "end_date"],
        },
    },
    {
        "name": "sync_macro_series",
        "description": "Fetch and cache FRED or World Bank macroeconomic series (e.g. FRED:DCOILBRENTEU, FRED:FEDFUNDS, WB:SAU:FP.CPI.TOTL.ZG).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "code": {"type": "string", "description": "Macro series code"},
                "start_date": {"type": "string", "description": "Optional start date YYYY-MM-DD"},
                "end_date": {"type": "string", "description": "Optional end date YYYY-MM-DD"},
            },
            "required": ["code"],
        },
    },
    {
        "name": "query_series",
        "description": "Query cached market candles or macroeconomic observations from PostgreSQL with summary statistics.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "series_type": {"type": "string", "enum": ["market", "macro"], "default": "market"},
                "symbol": {"type": "string", "description": "Ticker or macro code"},
                "start_date": {"type": "string"},
                "end_date": {"type": "string"},
                "limit": {"type": "integer", "default": 20},
            },
            "required": ["symbol"],
        },
    },
    {
        "name": "validate_strategy",
        "description": "Validate Dynamic DSL equations or sandboxed Python SDK strategy code via the backend AST validator.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "mode": {"type": "string", "enum": ["dsl", "python"], "default": "dsl"},
                "entry_dsl": {"type": "string"},
                "exit_dsl": {"type": "string"},
                "python_code": {"type": "string"},
            },
            "required": ["mode"],
        },
    },
    {
        "name": "create_strategy",
        "description": "Create and persist a validated DSL or Python SDK strategy (v1) in the Quintal Strategy Lab.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "description": {"type": "string"},
                "mode": {"type": "string", "enum": ["dsl", "python"], "default": "dsl"},
                "category": {"type": "string", "default": "momentum"},
                "entry_dsl": {"type": "string"},
                "exit_dsl": {"type": "string"},
                "python_code": {"type": "string"},
                "default_params": {"type": "object"},
            },
            "required": ["name"],
        },
    },
    {
        "name": "run_backtest",
        "description": "Execute a deterministic backtest for a saved strategy_version_id and persist the experiment run, equity curve, and trades.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "strategy_version_id": {"type": "string"},
                "ticker": {"type": "string"},
                "benchmark_ticker": {"type": "string", "default": "^TASI.SR"},
                "start_date": {"type": "string"},
                "end_date": {"type": "string"},
                "initial_capital": {"type": "number", "default": 100000},
                "commission_pct": {"type": "number", "default": 0.1},
                "slippage_bps": {"type": "number", "default": 5.0},
            },
            "required": ["strategy_version_id", "ticker", "start_date", "end_date"],
        },
    },
    {
        "name": "run_robustness_check",
        "description": "Run overfitting & tail-risk checks: 'param_sweep', 'walk_forward', or 'monte_carlo'.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "analysis_type": {"type": "string", "enum": ["param_sweep", "walk_forward", "monte_carlo"]},
                "run_id": {"type": "string", "description": "Required for monte_carlo"},
                "strategy_version_id": {"type": "string", "description": "Required for walk_forward"},
                "ticker": {"type": "string"},
                "start_date": {"type": "string"},
                "end_date": {"type": "string"},
                "entry_template": {"type": "string"},
                "exit_template": {"type": "string"},
                "param_x_name": {"type": "string"},
                "param_x_values": {"type": "array", "items": {"type": "number"}},
                "param_y_name": {"type": "string"},
                "param_y_values": {"type": "array", "items": {"type": "number"}},
                "num_folds": {"type": "integer", "default": 4},
                "iterations": {"type": "integer", "default": 1000},
            },
            "required": ["analysis_type"],
        },
    },
    {
        "name": "compare_runs",
        "description": "Compare 2 to 6 completed experiment runs across quantitative metrics and identify best-in-class winners.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "run_ids": {"type": "array", "items": {"type": "string"}, "minItems": 2},
            },
            "required": ["run_ids"],
        },
    },
    {
        "name": "dissect_run_trades",
        "description": "Dissect an experiment run: top winning trades, worst losing trades, exit-reason breakdown, and indicator snapshots.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "run_id": {"type": "string"},
                "top_n": {"type": "integer", "default": 5},
            },
            "required": ["run_id"],
        },
    },
    {
        "name": "run_econometrics",
        "description": "Run econometric analyses: 'correlation' (cross-asset/macro), 'regimes' (Bull/Bear x Vol attribution), or 'event_study' (CAR + t-stat).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "analysis_type": {"type": "string", "enum": ["correlation", "regimes", "event_study"]},
                "tickers": {"type": "array", "items": {"type": "string"}},
                "macro_codes": {"type": "array", "items": {"type": "string"}},
                "run_id": {"type": "string"},
                "market_ticker": {"type": "string", "default": "^TASI.SR"},
                "ticker": {"type": "string"},
                "benchmark_ticker": {"type": "string", "default": "^TASI.SR"},
                "event_dates": {"type": "array", "items": {"type": "string"}},
                "start_date": {"type": "string"},
                "end_date": {"type": "string"},
            },
            "required": ["analysis_type"],
        },
    },
    {
        "name": "export_research_report",
        "description": "Export a publication-ready Markdown or LaTeX research brief from a completed experiment run.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "run_id": {"type": "string"},
                "format": {"type": "string", "enum": ["markdown", "latex", "csv"], "default": "markdown"},
            },
            "required": ["run_id"],
        },
    },
    {
        "name": "search_vision2030_docs",
        "description": "Bilingual Arabic/English RRF hybrid search across archived Saudi Vision 2030 Founding PDFs and 2025 Annual Reports returning exact page citations.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Arabic or English search query"},
                "doc_slugs": {"type": "array", "items": {"type": "string"}},
                "limit": {"type": "integer", "default": 10},
            },
            "required": ["query"],
        },
    },
    {
        "name": "get_vision2030_kpis",
        "description": "Retrieve Thriving Economy (اقتصاد مزدهر) Vision 2030 economic KPIs with 2016 baseline, 2025/2026 actuals, 2030 target, Time-Pace status, TASI links, and PDF citations.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "vrp": {"type": "string", "description": "Optional VRP filter (FSDP, NIDLP, PIF, NTP, NIS, NIndS)"},
                "pace_status": {"type": "string", "enum": ["surpassed", "ahead_of_pace", "on_track", "behind_pace"]},
            },
        },
    },
    {
        "name": "get_vision2030_taxonomy",
        "description": "Retrieve the Saudi Vision 2030 Thriving Economy strategic hierarchy (Pillar -> L1 -> L2 -> VRPs & TASI sectors).",
        "inputSchema": {"type": "object", "properties": {}},
    },
]

MCP_RESOURCES: list[dict[str, Any]] = [
    {
        "uri": "research://assets",
        "name": "Cached Market Assets",
        "description": "Catalog of Tadawul & global assets cached in local PostgreSQL with bar counts and date ranges.",
        "mimeType": "application/json",
    },
    {
        "uri": "research://macro",
        "name": "Cached Macro Series",
        "description": "Catalog of FRED & World Bank macroeconomic series stored in PostgreSQL.",
        "mimeType": "application/json",
    },
    {
        "uri": "research://strategies",
        "name": "Strategy Library",
        "description": "Saved DSL and Python SDK strategies with latest immutable version metadata.",
        "mimeType": "application/json",
    },
    {
        "uri": "research://runs/{run_id}",
        "name": "Experiment Run Detail",
        "description": "Structured summary, configuration, snapshot hash, and metrics for a specific experiment run.",
        "mimeType": "application/json",
    },
]
