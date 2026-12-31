# Product Requirements Document (PRD)
## Quintal (قنطار) — FinTech, Financial Markets & Economics Research Workbench

**Status:** Draft v2.0 (Full Pivot — Clean Slate)  
**Product Name:** **Quintal** / **قنطار** *(Descriptor: Quintal Financial Research / قنطار المالية / FinQuintal)*  
**Repository:** `StockMarket` (`quintal-mcp`)  
**Primary Focus:** Saudi Stock Market (Tadawul / TASI), Global Equities, Macro-Economics & FinTech Quantitative Research  
**Languages:** Bilingual (Arabic-first with full RTL + English LTR)

---

## 1. Executive Summary & Vision

The original repository began as a lightweight retail backtesting prototype. This v2.0 pivot rebuilds the platform from the ground up into a **research-grade FinTech, Financial Markets, and Economics Workbench**.

The platform empowers researchers, quantitative analysts, economics scholars, and advanced learners to **design, execute, dissect, stress-test, and compare financial algorithms and economic hypotheses** in a single reproducible workspace—with **first-class Model Context Protocol (MCP) support** so researchers can work seamlessly from both the visual UI and their own AI agents.

### Core Positioning
- **Not** a broker or live trading terminal.
- **Not** a toy retail paper-trading app.
- **Yes:** A local-first, reproducible quantitative & economic research workbench with deep Saudi market (TASI) precision, multi-market/macro extensibility, and native MCP interoperability.

---

## 2. Target Personas

1. **Quantitative & Financial Markets Researcher (Primary)**
   - Builds, tests, and compares systematic trading strategies, factor models, and portfolio rules.
   - Needs reproducible experiment tracking, realistic execution modeling (commission, slippage, position sizing), trade-by-trade dissection, and robustness testing (Walk-Forward, Monte Carlo, Parameter Sensitivity).
2. **Economics & FinTech Researcher (Primary)**
   - Studies relationships between equities, sectors, and macroeconomic indicators (interest rates, inflation, Brent/WTI oil, GDP, SAMA/GASTAT datasets).
   - Needs correlation matrices, regime analysis, event studies, and custom CSV/Parquet dataset ingestion.
3. **AI-Augmented Researcher (Power User)**
   - Uses Claude, Gemini, Cursor, or custom agents via **MCP** to run batch experiments, query cached market/macro series, compare runs, and generate structured research tables.
   - Connects external MCP servers (news, proprietary datasets, Obsidian research vaults) into the workbench.
4. **Finance / Economics Learner (Secondary)**
   - Explores pre-built, mathematically explained strategy templates and guided experiments to understand how indicators, risk controls, and market regimes work in practice.

---

## 3. Product Pillars & Functional Requirements

### Pillar 1: Unified Market & Macro Data Hub
- **Pluggable Data Providers:** Adapter-based ingestion supporting:
  - **Equities & Commodities:** `yfinance` (default free provider covering TASI `*.SR`, `^TASI.SR`, US/global equities, Brent oil `BZ=F`, gold) + optional adapters for Twelve Data / EODHD.
  - **Macroeconomic Series:** FRED API (rates, CPI, yield curve) and World Bank API (Saudi & global macro indicators).
  - **Custom Researcher Datasets:** Upload and register CSV/Parquet files (e.g., SAMA, GASTAT, custom FinTech time-series) as first-class queryable series.
- **Local-First PostgreSQL Cache & Snapshots:** All fetched series are persisted in local PostgreSQL (`market_candles`, `macro_observations`) to eliminate rate-limit flakiness and guarantee **dataset version reproducibility** across historical experiments.
- **Market Calendar Awareness:** Explicit exchange metadata (e.g., Tadawul Sun–Thu trading week, `Asia/Riyadh`, SAR currency; NYSE/NASDAQ Mon–Fri, USD).

### Pillar 2: Algorithm & Strategy Lab
- **Dual Authoring Modes:**
  1. **Structured Equation DSL (Accessible & Safe):** Dynamic indicator parser supporting arbitrary periods and parameters (`SMA(n)`, `EMA(n)`, `RSI(n)`, `MACD(fast, slow, sig)`, `BB_UPPER(n, std)`, `BB_LOWER(n, std)`, `ATR(n)`, `STOCH_K(k, d)`, `ADX(n)`, plus price/volume and macro-series references). Validated in real time by the backend parser—zero mismatch between editor, validator, AI, and engine.
  2. **Python Strategy SDK (Advanced Research):** Sandboxed Python strategy interface (`on_bar` / vectorized signal API) supporting multi-asset portfolios, factor ranking, pairs trading, and custom rebalancing.
- **Strategy Versioning:** Every edit creates an immutable `strategy_version` so past experiment results always point to the exact code/equation that produced them.

### Pillar 3: Backtesting & Experiment Tracking Engine
- **Execution Simulation:**
  - Configurable initial capital, currency, commission (%), slippage (bps), max position size (%), allow-short toggle, and benchmark ticker (default `^TASI.SR` for Saudi stocks).
  - Risk controls: fixed Stop Loss, Take Profit, Trailing Stop, and Max Drawdown circuit breaker.
- **Reproducible Experiment Runs:**
  - Every run records: `strategy_version_id`, universe/assets, date window, execution/risk config, data snapshot hash, status, timestamps, and researcher notes/tags.
  - Long-running sweeps run asynchronously via a PostgreSQL-backed job queue (`research_jobs`) with live progress polling—no Redis/Celery required.
- **Comprehensive Performance Metrics:**
  - **Returns:** Total Return, CAGR, Excess Return vs. Benchmark.
  - **Risk-Adjusted:** Sharpe Ratio, Sortino Ratio, Calmar Ratio, Information Ratio, Alpha ($\alpha$), Beta ($\beta$), Correlation, $R^2$.
  - **Drawdown & Tail Risk:** Max Drawdown (%), Max Drawdown Duration (days), Value at Risk (VaR 95%), Conditional VaR (CVaR).
  - **Trade Quality:** Total Trades, Win Rate, Profit Factor, Expectancy, Avg Win / Avg Loss, Exit Reason Breakdown (`signal`, `stop_loss`, `take_profit`, `trailing_stop`).

### Pillar 4: Deep Dissection, Comparison & Robustness Lab
- **Trade-Level Dissection:** Clicking any trade highlights the exact candle window on an interactive **TradingView Lightweight Chart** with entry/exit markers, indicator values at execution time, and exit trigger metadata.
- **Multi-Experiment Comparison:** Overlay $N$ experiment equity curves + benchmark, inspect side-by-side metric tables with best-in-class highlights, and compare parameter/code diffs.
- **Robustness & Overfitting Detection:**
  - **Parameter Sensitivity Sweep (Heatmap):** Grid-search 1–2 parameters and visualize Sharpe/Return stability across the parameter surface.
  - **Walk-Forward Validation:** Automated rolling In-Sample (IS) / Out-of-Sample (OOS) splits to measure degradation.
  - **Monte Carlo Resampling:** Bootstrap trade-sequence permutations (e.g., 1,000 iterations) to estimate confidence intervals for final equity and max drawdown.

### Pillar 5: Economics & Macro Analysis Workbench
- **Cross-Asset & Macro Correlation Matrix:** Compute rolling and full-period correlations across selected stocks, sectors, commodities (Brent oil), and macro indicators.
- **Market Regime Detection & Attribution:** Segment historical periods into regimes (Bull, Bear, High-Volatility, Low-Volatility, Rate-Hike vs. Rate-Cut) and break down algorithm performance per regime.
- **Event Study Tool:** Measure abnormal returns (CAR — Cumulative Abnormal Return) over $[-T, +T]$ windows around custom or macro events (earnings dates, central bank rate decisions, oil shocks).

### Pillar 6: MCP-Native Research Layer
- **Platform as an MCP Server (`/mcp`):** Exposes structured tools and read-only resources so any MCP-compatible AI client can operate the workbench programmatically (data queries, running backtests, comparing experiments, running robustness checks, exporting reports).
- **Bring Your Own MCP (BYO-MCP) Registry:** Workspace configuration allowing researchers to register external MCP server endpoints (e.g., news feeds, private databases, Obsidian vaults) so the platform's in-app Research Assistant can synthesize external context alongside quantitative runs.

### Pillar 7: Research Artifacts & Learning Mode
- **Publication-Ready Exports:** Export any experiment, comparison, or event study as:
  - **Markdown** research brief
  - **CSV / JSON** raw trade & equity series
  - **LaTeX** formatted metrics tables
  - **PDF** summary report
- **Learning Track:** Curated library of canonical strategies (Momentum, Mean Reversion, Volatility Breakout, Pairs Trading, Macro-Regime Filter) with plain-language + mathematical explanations of *when they work and when they fail*.

---

## 4. Non-Functional Requirements & Constraints

- **Local-First & Low-Dependency:** Must run locally with **PostgreSQL 16 + Python (FastAPI) + Vite (React)** only. Zero mandatory Redis, Kafka, Elasticsearch, or cloud-vendor lock-in (removing all Lovable/Supabase proprietary dependencies).
- **Deployment-Ready Later:** Clean environment-variable configuration (`DATABASE_URL`, optional API keys) so future deployment to a single VPS, Railway/Render, or Neon + Fly.io requires no architectural rewrite.
- **Determinism & Integrity:** Given identical data snapshots and parameters, the backtest engine must produce bit-for-bit identical metrics and trade logs.
- **Security (Safe Execution):** Equation DSL evaluated via an AST / recursive-descent parser (never `eval`). Python Strategy SDK restricted to a controlled execution sandbox with timeouts and memory caps.
- **Bilingual UX:** Full Arabic (RTL) and English (LTR) support across UI, reports, and documentation, with clean financial typography (tabular numerals, high-contrast dark research aesthetic).

---

## 5. Out of Scope (v2.0)
- Live brokerage order routing / real-money execution.
- High-frequency tick/order-book (L2/L3) microsecond simulation (v2.0 focuses on daily and intraday 1h/15m bars).
- Multi-user SaaS billing, public social feed, or complex cloud cluster orchestration (single-researcher local-first auth/workspace first; multi-user auth layer can be enabled cleanly later).

---

## 6. Success Criteria
1. A researcher can ingest 5 years of TASI + Brent Oil + FRED interest rate data into local Postgres in under 30 seconds.
2. A researcher can author a strategy (DSL or Python), run a backtest, inspect every trade on a candlestick chart, run a Walk-Forward + Monte Carlo check, and export a Markdown/LaTeX report—all with 100% real data and zero mock fallbacks.
3. An external AI agent connected via MCP can execute a multi-strategy comparison experiment end-to-end and persist the results so they immediately appear in the web UI.
