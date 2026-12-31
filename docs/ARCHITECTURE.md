# Technical Architecture & Database Design
## Quintal (قنطار) — FinTech, Financial Markets & Economics Research Workbench

**Product Name:** **Quintal** / **قنطار** *(MCP Server: `quintal-mcp`)*  
**Architecture Style:** Modular Two-Service Monorepo (Python Backend + React SPA) backed by Local PostgreSQL 16  
**Design Principle:** Maximum quantitative & research power with minimum operational dependencies.

---

## 1. System Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        Clients & Interfaces                             │
│  ┌──────────────────────────────────┐  ┌─────────────────────────────┐  │
│  │  Web Workbench (React + Vite)    │  │  External AI Agents         │  │
│  │  • Lightweight Charts (OHLCV)    │  │  (Claude, Gemini, Cursor)   │  │
│  │  • Strategy Lab & Comparison     │  │  via MCP Client             │  │
│  │  • Econometrics & Reports        │  └──────────────┬──────────────┘  │
│  └────────────────┬─────────────────┘                 │ MCP (Streamable │
│                   │ REST / SSE                        │ HTTP / stdio)   │
└───────────────────┼───────────────────────────────────┼─────────────────┘
                    ▼                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│            Unified Python Backend (FastAPI + FastMCP)                   │
│                                                                         │
│  ┌──────────────────┐  ┌───────────────────────┐  ┌──────────────────┐  │
│  │  REST API Layer  │  │  MCP Server Layer     │  │  BYO-MCP Client  │  │
│  │  (/api/v1/*)     │  │  (/mcp)               │  │  (External MCPs) │  │
│  └────────┬─────────┘  └───────────┬───────────┘  └────────┬─────────┘  │
│           └────────────────────────┼───────────────────────┘            │
│                                    ▼                                    │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                    Core Research Services                         │  │
│  │  • Quant Engine: Indicator Lib, DSL Parser, Python SDK Runner     │  │
│  │  • Simulation Engine: Portfolio Backtester, Risk & Execution      │  │
│  │  • Robustness Lab: Walk-Forward, Param Sweep, Monte Carlo         │  │
│  │  • Econometrics: Correlation, Regimes, Event Study (statsmodels)  │  │
│  │  • Data Service: Pluggable Adapters (yfinance, FRED, WorldBank,   │  │
│  │                  TwelveData, CSV/Parquet) + Snapshot Hashing      │  │
│  │  • Report Exporter: Markdown, CSV, LaTeX, PDF                     │  │
│  └─────────────────────────────────┬─────────────────────────────────┘  │
│                                    ▼                                    │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │  Async Job Runner (asyncio worker polling Postgres research_jobs) │  │
│  └─────────────────────────────────┬─────────────────────────────────┘  │
└────────────────────────────────────┼────────────────────────────────────┘
                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     PostgreSQL 16 (Local First)                         │
│  Market OHLCV • Macro Series • Strategies/Versions • Experiments/Runs   │
│  Trades/Equity • Robustness Results • Research Jobs • MCP Registry      │
└─────────────────────────────────────────────────────────────────────────┘
```

### Why This Stack Wins for This Project
1. **Single Backend Runtime (Python 3.12):** Avoids splitting API logic (Node) from quant math (Python). FastAPI serves REST, SSE progress streams, and the MCP server in one process.
2. **Zero Extra Infrastructure:** No Redis, no Celery, no Kafka, no Supabase cloud dependency. `research_jobs` in PostgreSQL with `SELECT ... FOR UPDATE SKIP LOCKED` handles background sweeps cleanly and scales effortlessly to a single VPS later.
3. **Zero Vendor Lock-In:** Standard PostgreSQL 16 + SQLAlchemy 2.0 + Alembic migrations work identically on local Postgres, Docker, Neon, or any cloud Postgres.

---

## 2. Repository Structure (Clean Slate)

```text
StockMarket/
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   └── ROADMAP.md
├── backend/
│   ├── pyproject.toml              # uv / pip dependencies (FastAPI, SQLAlchemy, pandas, scipy, statsmodels, mcp, yfinance)
│   ├── alembic.ini
│   ├── alembic/versions/           # Database migrations
│   └── app/
│       ├── main.py                 # FastAPI app + mounted MCP server + background worker lifespan
│       ├── core/
│       │   ├── config.py           # Pydantic Settings (DATABASE_URL, optional provider keys)
│       │   └── database.py         # Async SQLAlchemy engine & session factory
│       ├── db/
│       │   └── models.py           # Relational schema models
│       ├── data/
│       │   ├── base.py             # Abstract DataProvider interface
│       │   ├── yfinance_provider.py
│       │   ├── fred_provider.py
│       │   ├── worldbank_provider.py
│       │   ├── csv_importer.py
│       │   └── service.py          # Cache-first fetch, upsert, and snapshot hashing
│       ├── engine/
│       │   ├── indicators.py       # Dynamic vectorized indicators (SMA, EMA, RSI, MACD, BB, ATR, Stoch, ADX)
│       │   ├── dsl_parser.py       # Safe AST/recursive-descent parser (shared by validator + engine)
│       │   ├── python_sandbox.py   # Restricted runner for Python Strategy SDK
│       │   ├── backtester.py       # Event/vectorized simulator with commission, slippage, SL/TP/Trailing
│       │   ├── metrics.py          # Sharpe, Sortino, Calmar, Alpha/Beta, VaR/CVaR, Drawdown Duration
│       │   ├── robustness.py       # Parameter Sweep, Walk-Forward, Monte Carlo
│       │   └── econometrics.py     # Correlation Matrix, Regime Detection, Event Study
│       ├── mcp/
│       │   ├── server.py           # Platform MCP Server tools & resources
│       │   └── client_registry.py  # BYO-MCP connection manager
│       ├── reports/
│       │   └── exporter.py         # Markdown, CSV, LaTeX, PDF generators
│       ├── workers/
│       │   └── job_runner.py       # Postgres-backed async job consumer
│       └── api/v1/
│           ├── assets.py
│           ├── macro.py
│           ├── strategies.py
│           ├── experiments.py
│           ├── analytics.py
│           ├── datasets.py
│           └── mcp_config.py
├── frontend/
│   ├── package.json                # React 18, Vite, TS, Tailwind, shadcn/ui, lightweight-charts, recharts
│   └── src/
│       ├── api/                    # Typed API client (TanStack Query hooks)
│       ├── components/
│       │   ├── charts/             # Candlestick + trade markers, Equity overlay, Heatmap, Regime bands
│       │   ├── lab/                # DSL editor, Python editor, Indicator inspector
│       │   └── layout/             # RTL/LTR bilingual shell
│       └── pages/
│           ├── WorkspaceHome.tsx
│           ├── DataHub.tsx
│           ├── StrategyLab.tsx
│           ├── Experiments.tsx
│           ├── CompareLab.tsx
│           ├── RobustnessLab.tsx
│           ├── EconomicsLab.tsx
│           ├── McpHub.tsx
│           └── LearningTrack.tsx
└── docker-compose.yml              # PostgreSQL 16 local container + volume
```

---

## 3. PostgreSQL 16 Database Schema

All tables use standard PostgreSQL types (`UUID`, `TIMESTAMPTZ`, `NUMERIC`/`DOUBLE PRECISION`, `JSONB`) with composite B-Tree indexes for fast time-series range scans.

### 3.1 Market & Macro Data Domain
- **`assets`**
  - `id (UUID PK)`, `ticker (VARCHAR UNIQUE)`, `provider_symbol (VARCHAR)`, `name_en`, `name_ar`, `asset_class` (`equity`, `index`, `commodity`, `etf`, `fx`), `sector`, `exchange` (`TADAWUL`, `NASDAQ`, `NYSE`, `GLOBAL`), `currency` (`SAR`, `USD`), `trading_days` (`SUN_THU` | `MON_FRI`), `metadata (JSONB)`, `created_at`.
- **`market_candles`**
  - `id (BIGSERIAL PK)`, `asset_id (UUID FK -> assets)`, `timeframe` (`1d`, `1h`, `15m`), `ts (TIMESTAMPTZ)`, `open`, `high`, `low`, `close`, `adj_close`, `volume (BIGINT)`, `source (VARCHAR)`.
  - `UNIQUE (asset_id, timeframe, ts)` + `INDEX (asset_id, timeframe, ts DESC)`.
- **`macro_series`**
  - `id (UUID PK)`, `code (VARCHAR UNIQUE)` (e.g., `FRED:FEDFUNDS`, `WB:SAU_CPI`, `CUSTOM:SAMA_REPO`), `name_en`, `name_ar`, `source` (`fred`, `worldbank`, `custom`), `frequency` (`daily`, `monthly`, `quarterly`, `annual`), `unit`, `country`, `metadata (JSONB)`.
- **`macro_observations`**
  - `id (BIGSERIAL PK)`, `series_id (UUID FK -> macro_series)`, `obs_date (DATE)`, `value (DOUBLE PRECISION)`.
  - `UNIQUE (series_id, obs_date)`.

### 3.2 Strategy & Versioning Domain
- **`strategies`**
  - `id (UUID PK)`, `name`, `description`, `mode` (`dsl` | `python`), `category` (`momentum`, `mean_reversion`, `trend`, `factor`, `macro`, `learning`), `is_template (BOOL)`, `tags (TEXT[])`, `created_at`, `updated_at`.
- **`strategy_versions`**
  - `id (UUID PK)`, `strategy_id (UUID FK -> strategies ON DELETE CASCADE)`, `version_number (INT)`, `entry_dsl (TEXT)`, `exit_dsl (TEXT)`, `python_code (TEXT)`, `default_params (JSONB)`, `parsed_ast_meta (JSONB)`, `created_at`.
  - `UNIQUE (strategy_id, version_number)`.

### 3.3 Experiments, Runs & Dissection Domain
- **`experiments`** (Research grouping / hypothesis container)
  - `id (UUID PK)`, `title`, `hypothesis (TEXT)`, `notes (TEXT)`, `tags (TEXT[])`, `created_at`, `updated_at`.
- **`experiment_runs`** (Individual reproducible backtest execution)
  - `id (UUID PK)`, `experiment_id (UUID FK -> experiments)`, `strategy_version_id (UUID FK -> strategy_versions)`, `run_type` (`backtest`, `walk_forward`, `param_sweep`, `monte_carlo`), `status` (`queued`, `running`, `completed`, `failed`), `tickers (TEXT[])`, `benchmark_ticker (VARCHAR)`, `timeframe (VARCHAR)`, `start_date (DATE)`, `end_date (DATE)`, `config (JSONB)` (capital, commission, slippage, SL/TP/trailing, strategy params), `data_snapshot_hash (VARCHAR(64))`, `metrics (JSONB)` (Sharpe, Sortino, Calmar, Alpha, Beta, VaR, CVaR, WinRate, CAGR, MaxDD, etc.), `error_message (TEXT)`, `created_at`, `completed_at`.
- **`run_equity_points`**
  - `run_id (UUID FK -> experiment_runs ON DELETE CASCADE)`, `ts (TIMESTAMPTZ)`, `equity`, `cash`, `drawdown_pct`, `benchmark_equity`, `regime_label (VARCHAR)`.
  - `PRIMARY KEY (run_id, ts)`.
- **`run_trades`**
  - `id (BIGSERIAL PK)`, `run_id (UUID FK -> experiment_runs ON DELETE CASCADE)`, `ticker`, `side` (`BUY` | `SELL`), `entry_ts`, `exit_ts`, `entry_price`, `exit_price`, `quantity`, `commission`, `slippage`, `pnl`, `pnl_pct`, `holding_days`, `exit_reason` (`signal`, `stop_loss`, `take_profit`, `trailing_stop`, `end_of_period`), `indicator_snapshot (JSONB)` (exact indicator values at entry & exit for trade dissection).
- **`robustness_results`**
  - `id (UUID PK)`, `run_id (UUID FK -> experiment_runs ON DELETE CASCADE)`, `analysis_type` (`walk_forward`, `param_sweep`, `monte_carlo`, `event_study`), `payload (JSONB)`, `created_at`.

### 3.4 Async Jobs & MCP Domain
- **`research_jobs`**
  - `id (UUID PK)`, `job_type`, `status` (`pending`, `running`, `completed`, `failed`), `progress_pct (INT)`, `payload (JSONB)`, `result_ref (UUID)`, `error_message (TEXT)`, `created_at`, `started_at`, `finished_at`.
- **`mcp_connections`** (BYO-MCP registry)
  - `id (UUID PK)`, `name`, `transport` (`http_sse` | `streamable_http` | `stdio`), `endpoint_url`, `auth_header_env_key` (stores env var name, never raw secrets in plaintext), `enabled (BOOL)`, `discovered_tools (JSONB)`, `last_synced_at`.

---

## 4. MCP Server Specification (`/mcp`)

The platform exposes a first-class MCP server built with the official Python MCP SDK (`FastMCP`), supporting both **Streamable HTTP** (for remote/IDE clients) and **stdio** (for local Claude Desktop / CLI agents).

### Exposed MCP Tools (v2.0 Core Set)
| Tool Name | Purpose |
| :--- | :--- |
| `sync_market_data` | Fetch and cache OHLCV bars for TASI/global tickers into local Postgres |
| `sync_macro_series` | Fetch and cache FRED / World Bank macro time-series |
| `query_series` | Query cached market or macro data with summary stats |
| `validate_strategy` | Validate DSL or Python strategy syntax and return required indicators/warm-up period |
| `create_strategy` | Save a new versioned strategy to the Strategy Lab |
| `run_backtest` | Execute a reproducible backtest and persist the `experiment_run` |
| `run_robustness_check` | Run Walk-Forward, Parameter Sweep, or Monte Carlo on a strategy |
| `compare_runs` | Compare $2..N$ runs on return, risk, Alpha/Beta, and regime performance |
| `dissect_run_trades` | Return top winners/losers and indicator snapshots at entry/exit |
| `run_econometrics` | Compute correlation matrix, regime attribution, or event-study CAR |
| `export_research_report` | Generate a Markdown or LaTeX report from an experiment |

### Exposed MCP Resources
- `research://assets` — Catalog of cached assets and date coverage
- `research://macro` — Catalog of cached macroeconomic series
- `research://strategies` — List of strategies and latest versions
- `research://experiments/{id}` — Full structured summary of an experiment and its runs

---

## 5. Key Engineering Guardrails

1. **Single Source of Truth for DSL:** Both the live validation endpoint (`POST /api/v1/strategies/validate`) and the backtest engine import the exact same `dsl_parser.py` and `indicators.py` modules. Any indicator written in the UI is dynamically computed with its exact user-specified periods.
2. **No Silent Mock Data:** If market data is missing for a requested ticker/range, the API explicitly attempts to fetch from the configured provider or returns a clear structured error—never silently substituting random-walk fake candles.
3. **Lookahead Bias Prevention:** Indicators at bar $t$ strictly use data $\le t$; signals generated at bar $t$ close execute on bar $t$ close (with slippage) or bar $t+1$ open (configurable, defaulting to next-bar open for institutional rigor).
4. **Clean Secrets Management:** Optional API keys (`FRED_API_KEY`, `TWELVE_DATA_API_KEY`, LLM keys) live exclusively in `.env` (gitignored) and are never committed or stored raw in Postgres.
