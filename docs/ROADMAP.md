# Implementation Roadmap (Clean Slate Rebuild)
## Quintal (قنطار) — FinTech, Financial Markets & Economics Research Workbench

This roadmap sequences the rebuild of **Quintal (قنطار)** into **5 focused phases**, prioritizing a working, zero-mock research core before adding advanced analytics and MCP workflows.

---

## Phase 0: Clean-Slate Archive & Local Foundation
**Goal:** Preserve the old Lovable prototype safely in git history, wipe legacy clutter, and stand up a clean local dev environment.

- [x] Create archival branch `archive/lovable-v1` (and tag `v1-lovable-archive`) before removing legacy root files (`src/`, `supabase/`, `FrontEnd/`, `Backend/`).
- [x] Add `docker-compose.yml` running **PostgreSQL 16** locally with persistent volume.
- [x] Scaffold `backend/` (Python 3.12, `pyproject.toml`, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic Settings).
- [x] Create initial Alembic migration covering core tables (`assets`, `market_candles`, `macro_series`, `macro_observations`, `strategies`, `strategy_versions`, `experiments`, `experiment_runs`, `run_equity_points`, `run_trades`, `robustness_results`, `research_jobs`, `mcp_connections`).
- [x] Scaffold `frontend/` (React 18 + Vite + TypeScript + Tailwind + bilingual RTL/LTR shell).

**Exit Criteria:** `docker compose up -d` + `alembic upgrade head` + `uvicorn` + `vite` boot cleanly with `/health` returning DB status `ok`.

---

## Phase 1: Data Hub + Dynamic Backtest Engine (MVP Research Core)
**Goal:** End-to-end real market data ingestion, dynamic strategy authoring, and reproducible backtesting with real interactive charts.

- [ ] Implement `DataProvider` adapter interface + **`yfinance` provider** (seeded with top TASI tickers `^TASI.SR`, `2222.SR`, `1180.SR`, `2010.SR`, `7010.SR`, `1010.SR`, `1211.SR`, plus `BZ=F` Brent Oil and `SPY`).
- [ ] Build **CSV/Parquet custom dataset importer** so researchers can load SAMA/GASTAT or custom datasets immediately.
- [ ] Build **`indicators.py` & `dsl_parser.py`** supporting dynamic periods (`SMA(n)`, `EMA(n)`, `RSI(n)`, `MACD(f,s,sig)`, `BB_UPPER(n,std)`, `BB_LOWER(n,std)`, `ATR(n)`, `ADX(n)`, `STOCH_K(k,d)`).
- [ ] Build **`backtester.py` & `metrics.py`** (next-bar-open or close execution, commission, slippage, SL/TP/trailing stop, full institutional metric suite, `indicator_snapshot` per trade, `data_snapshot_hash`).
- [ ] Build Frontend pages: **Data Hub**, **Strategy Lab (DSL mode + real backend validation)**, and **Experiments Runner** featuring **TradingView Lightweight Charts** (candlesticks + real Buy/Sell markers + real equity/drawdown curves).

**Exit Criteria:** Zero mock data anywhere. A user can sync 5 years of Aramco (`2222.SR`) & TASI, write a custom DSL strategy (e.g., `RSI(10) < 28 AND CLOSE > SMA(100)`), run a backtest, and dissect every trade on the candlestick chart.

---

## Phase 2: Deep Quant Analytics, Python SDK & Econometrics Lab
**Goal:** Elevate the workbench from basic backtesting to true financial & economic research.

- [ ] Add **Python Strategy SDK** (sandboxed execution with timeout/memory guards) supporting multi-asset & factor strategies.
- [ ] Implement **PostgreSQL-backed `job_runner.py`** for long-running research jobs with progress tracking.
- [ ] Build **Robustness Lab**:
  - Parameter Sensitivity Grid Search + Heatmap UI.
  - Walk-Forward Validation (rolling IS/OOS splits + degradation report).
  - Monte Carlo Trade Resampling (equity & drawdown confidence bands).
- [ ] Implement **FRED & World Bank macro adapters** (`FRED:FEDFUNDS`, `FRED:CPIAUCSL`, Saudi macro series).
- [ ] Build **Economics Lab** & **Compare Lab**:
  - Cross-asset + macro **Correlation Matrix** (rolling & static).
  - **Regime Detection** (Bull/Bear/High-Vol) with per-regime strategy attribution.
  - **Event Study** (Cumulative Abnormal Return around custom or macro dates).
  - Multi-run comparison overlay + diff viewer.

**Exit Criteria:** A researcher can test whether a TASI momentum strategy survives Walk-Forward validation and compare its Sharpe/Alpha across high-oil vs. low-oil or rate-hike vs. rate-cut regimes.

---

## Phase 3: MCP-Native Layer & Research Artifacts
**Goal:** Make the platform AI-agent operable and publication-ready.

- [ ] Implement **Platform MCP Server (`/mcp`)** via official Python MCP SDK exposing all 11 core tools (`sync_market_data`, `run_backtest`, `run_robustness_check`, `compare_runs`, `dissect_run_trades`, `run_econometrics`, `export_research_report`, etc.) and `research://*` resources.
- [ ] Add **MCP Hub UI** displaying connection config snippets (Claude Desktop, Cursor, Gemini CLI) and live tool call logs.
- [ ] Implement **BYO-MCP Registry** so researchers can connect external MCP servers into the workbench.
- [ ] Build **Research Exporter** generating publication-ready **Markdown**, **CSV**, **LaTeX tables**, and **PDF** briefs from any experiment or comparison.

**Exit Criteria:** An external MCP client can autonomously run a 3-strategy comparison on TASI, perform a Monte Carlo test on the winner, and export a LaTeX + Markdown summary that is also visible in the web UI.

---

## Phase 4: Learning Track, Polish & Deployment Readiness
**Goal:** Make the platform welcoming for learners and effortless to deploy whenever ready.

- [ ] Build **Learning Track** with 6–8 canonical strategies, interactive parameter playgrounds, and bilingual (AR/EN) mathematical explanations.
- [ ] Add optional **Twelve Data / EODHD** provider adapters for higher-tier market data.
- [ ] Add comprehensive automated test suite (`pytest` for quant math/metrics/DSL parser + Playwright/Vitest for UI).
- [ ] Add production `Dockerfile`s (backend + frontend) and optional auth toggle for multi-user deployment.
