<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/quintal-lockup-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="docs/assets/quintal-lockup-light.png" />
    <img alt="QUINTAL | قنطار" src="docs/assets/quintal-lockup-light.png" width="460" />
  </picture>
</div>

**FinTech, Financial Markets & Economics Research Workbench** · *قنطار المالية للأبحاث*

> **Quintal** (*قنطار*) is a local-first, reproducible quantitative finance, macroeconomics, and Saudi Vision 2030 policy-intelligence workbench. It combines Saudi Stock Market (**Tadawul / TASI**) backtesting, **6 structural macroeconomic simulators**, a **30-PDF / 1,773-page Vision 2030 vectorized document intelligence engine**, and native **Model Context Protocol (MCP)** support — fully bilingual in **Arabic (RTL)** and **English (LTR)**.

---

## Visual Tour: Vision 2030 & Economics Capabilities

### 1. Vision 2030 Document Intelligence & 48-Entity Semantic Vector Constellation
Every Vision 2030 program, national strategy, regulatory authority, development fund, and international monitor (**48 entities**) is vectorized directly across the **30-PDF / 1,773-page** bilingual corpus using **TF-IDF + 2D Truncated SVD** and cosine similarity (`7,758` lexical dimensions). Clicking any node or card opens an inline **Entity Intelligence Synthesis Panel** with nearest semantic neighbors, 5-category corpus footprint, ranked PDF evidence excerpts, linked KPIs, TASI equity tickers, and a 1-click **Macro Simulator Bridge**.

![Vision 2030 48-Entity Semantic Vector Constellation and PIF Intelligence Panel](docs/screenshots/vision2030-vector-constellation.png)

### 2. Bilingual 2027 Real-Data Progress Pulse & 28 Thriving Economy KPIs (RTL / LTR)
Track **28 Vision 2030 Thriving Economy KPIs** benchmarked against 2016 baselines, 2025–2027 audited actuals, and tightened 2030 targets — with clickable pace-status filtering, exact PDF page citations (`[C1]`, `[C2]`), TASI ticker jumps, local PDF drop-in ingestion, and full native **Arabic (RTL)** / **English (LTR)** parity.

![Vision 2030 KPIs Workbench in Arabic RTL with 30-PDF Source Library](docs/screenshots/vision2030-kpis-workbench.png)

### 3. Economics Research Lab: Unit-Normalized Sovereign Country Dossiers
Compare **Saudi Arabia (SAU)** against structural peer benchmarks (**Norway**, **Sweden**, and **Eurozone EA-20**) on unified `% of GDP`, `PPP / Capita`, `PPP $Bn`, and `Nominal $Bn` scales — surfacing exchange-rate regimes, sovereign wealth fund mandates (`PIF` vs. `GPFG` vs. `AP Funds` vs. `ESM`), real policy rates, Maastricht 60% debt anchors, and SHA-256 official budget provenance.

![Economics Research Lab Sovereign Country Dossiers](docs/screenshots/economics-sovereign-dossiers.png)

### 4. Vision 2030 → Macro Simulator Deep-Link & Oil / SWF Breakeven Engine
Jumping from any Vision 2030 entity (such as **PIF**, **MoF / NDMC**, **SAMA**, or **OPEC+**) opens the exact matched structural solver with an inline **Vision 2030 Bridge context bar** and 1-click return path. Stress-test Saudi Arabia's FY2027 budget and Norway's 3% GPFG rule across Brent crude (`$45 → $115`), output (`mbpd`), and SWF withdrawal rates.

![Oil Fiscal Breakeven and SWF Simulator with Live Vision 2030 PIF Bridge](docs/screenshots/economics-oil-swf-bridge.png)

### 5. Structural Macroeconomic Solvers (Leontief IO, Debt DSA, Solow, FX Peg/Float, Taylor NK)
Interactive NumPy/SciPy structural models cover **Leontief Input-Output cross-sector ripple propagation** (`Δx = (I - A)⁻¹ · Δf`), **1,000-path stochastic Debt Sustainability Analysis (DSA)** fan charts, **Solow-Swan Golden Rule** steady-state growth, **Mundell-Fleming** fixed-peg vs. free-float dynamics, **New Keynesian 3-Equation** Blanchard-Kahn determinacy checks, and a **PDF Report Reconciliation Gate** that verifies fiscal arithmetic identities before persisting bitemporal assets to PostgreSQL.

![Leontief Input-Output Cross-Sector Ripple Propagation Simulator](docs/screenshots/economics-leontief-io.png)

---

## Core Capabilities Summary

| Module | What It Delivers |
| :--- | :--- |
| **Vision 2030 & Policy Intelligence** | 30-PDF / 1,773-page bilingual corpus, Reciprocal Rank Fusion (RRF) hybrid search, 28 audited Thriving Economy KPIs, 48-entity TF-IDF/SVD Vector Constellation, local PDF drop-in ingestion, and researcher review queue with Markdown export. |
| **Macroeconomics Research Lab** | Unit-normalized Sovereign Dossiers (`SAU`, `NOR`, `SWE`, `EUR`), 6 interactive structural solvers (`Debt DSA`, `Oil & SWF`, `Solow`, `Mundell-Fleming FX`, `Taylor NK`, `Leontief IO`), Vision 2030 entity deep-linking, and Human-in-the-Loop PDF Report Reconciliation Gate. |
| **Quantitative Research Studio** | Split-stage TASI / multi-market strategy lab (AST-verified DSL & Python), live equity/drawdown curves, walk-forward robustness testing, multi-run comparison tray, and deterministic brief exports. |
| **Native MCP Server (`quintal-mcp`)** | Built-in FastMCP endpoint (`/mcp`) exposing portfolio, macro, and policy-document intelligence tools directly to AI agents. |

---

## Core Architecture

- **Database:** Local **PostgreSQL 16** with `pgvector` (zero Redis, zero Kafka, zero cloud lock-in).
- **Backend (`backend/`):** **Python 3.12 + FastAPI + SQLAlchemy 2.0 + Alembic + NumPy/SciPy + Official MCP SDK (`FastMCP`)** — unified REST API, quantitative backtesting & econometrics engine, TF-IDF/SVD policy vectorization, Postgres-backed async job queue, and `/mcp` server (`quintal-mcp`).
- **Frontend (`frontend/`):** **React 18 + Vite + TypeScript + Tailwind CSS + TradingView Lightweight Charts + Recharts** — bilingual Arabic (RTL) & English (LTR) research workbench.

## Documentation

- [Product Requirements Document (PRD)](docs/PRD.md)
- [Technical Architecture & Database Design](docs/ARCHITECTURE.md)
- [Economics Research Lab Blueprint](docs/ECONOMICS_LAB_BLUEPRINT.md)
- [Vision 2030 Document Intelligence Architecture](docs/VISION2030_DOC_INTELLIGENCE_ARCHITECTURE.md)
- [Implementation Roadmap](docs/ROADMAP.md)

---

## Dedicated Local Ports

| Service | Port | URL |
| :--- | :---: | :--- |
| Frontend (Vite Dev / Nginx Prod) | `3500` | `http://localhost:3500` |
| Backend API & `quintal-mcp` | `3501` | `http://localhost:3501` (`/health`, `/mcp`) |
| PostgreSQL 16 (Local Docker) | `5435` | `postgresql://quintal:quintal@localhost:5435/quintal` |

## Local Quickstart (v1.0.0)

### 1. Start Local PostgreSQL 16
```bash
cp .env.example .env
docker compose up -d
```

### 2. Run the Python Backend & Migrations
```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
uvicorn app.main:app --reload --port 3501
```
Verify health at `http://localhost:3501/health` and `quintal-mcp` at `http://localhost:3501/mcp`.

### 3. Run the Frontend Workbench
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3500`.

### Production Docker Compose (Single Command)
```bash
docker compose -f docker-compose.prod.yml up --build -d
```
Opens the production workbench at `http://localhost:3500` (API & MCP at `http://localhost:3501`).

---

*Legacy v1 Lovable prototype is archived on branch `archive/lovable-v1` (tag `v1-lovable-archive`).*
