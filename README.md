# Quintal (قنطار)
**FinTech, Financial Markets & Economics Research Workbench** · *قنطار المالية للأبحاث*

> **Quintal** (*قنطار*) is a local-first, reproducible quantitative finance and economics research workbench with deep Saudi Stock Market (Tadawul / TASI) precision, multi-market & macroeconomic analytics, and native **Model Context Protocol (MCP)** support.

---

## Core Architecture

- **Database:** Local **PostgreSQL 16** (zero Redis, zero Kafka, zero cloud lock-in).
- **Backend (`backend/`):** **Python 3.12 + FastAPI + SQLAlchemy 2.0 + Alembic + Official MCP SDK (`FastMCP`)** — unified REST API, quantitative backtesting & econometrics engine, Postgres-backed async job queue, and `/mcp` server (`quintal-mcp`).
- **Frontend (`frontend/`):** **React 18 + Vite + TypeScript + Tailwind CSS + TradingView Lightweight Charts + Recharts** — bilingual Arabic (RTL) & English (LTR) research workbench.

## Documentation

- [Product Requirements Document (PRD)](docs/PRD.md)
- [Technical Architecture & Database Design](docs/ARCHITECTURE.md)
- [Implementation Roadmap](docs/ROADMAP.md)

---

## Local Quickstart (Phase 0)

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
uvicorn app.main:app --reload --port 8000
```
Verify health at `http://localhost:8000/health` and OpenAPI docs at `http://localhost:8000/docs`.

### 3. Run the Frontend Workbench
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

---

*Legacy v1 Lovable prototype is archived on branch `archive/lovable-v1` (tag `v1-lovable-archive`).*
