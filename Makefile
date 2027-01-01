.PHONY: help dev stop backend frontend db db-down migrate build test prod prod-down

SHELL := /bin/bash
BACKEND_DIR := backend
FRONTEND_DIR := frontend
PYTHON := $(BACKEND_DIR)/.venv/bin/python
UVICORN := $(BACKEND_DIR)/.venv/bin/uvicorn
ALEMBIC := $(BACKEND_DIR)/.venv/bin/alembic

help: ## Show available Quintal commands
	@echo ""
	@echo "  QUINTAL (قنطار) — Local Research Workbench"
	@echo "  ──────────────────────────────────────────"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36mmake %-14s\033[0m %s\n", $$1, $$2}'
	@echo ""

db: ## Start local Docker PostgreSQL 16 (port 5435)
	docker compose up -d postgres

db-down: ## Stop local Docker PostgreSQL 16
	docker compose down

stop: ## Stop any lingering processes on ports 3500 and 3501
	@pids=$$( (lsof -ti tcp:3500 2>/dev/null; lsof -ti tcp:3501 2>/dev/null) | sort -u | tr '\n' ' ' ); \
	if [ -n "$$(echo $$pids | tr -d ' ')" ]; then \
		echo "→ Clearing stale Quintal listeners on :3500/:3501 (PIDs: $$pids)"; \
		kill -9 $$pids 2>/dev/null || true; \
		sleep 0.5; \
	fi

migrate: db ## Run Alembic database migrations
	cd $(BACKEND_DIR) && .venv/bin/alembic upgrade head

backend: ## Run FastAPI backend & quintal-mcp on port 3501
	cd $(BACKEND_DIR) && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 3501 --reload

frontend: ## Run Vite React frontend on port 3500
	cd $(FRONTEND_DIR) && npm run dev

dev: db stop ## Start Postgres + Backend (:3501) + Frontend (:3500) together
	@echo "→ Starting Quintal Workbench (Frontend :3500 | Backend & MCP :3501 | Postgres :5435)"
	@set -e; \
	trap 'echo ""; echo "→ Stopping Quintal services..."; kill 0 2>/dev/null || true' INT TERM EXIT; \
	(cd $(BACKEND_DIR) && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 3501 --reload) & \
	(cd $(FRONTEND_DIR) && npm run dev) & \
	wait

build: ## Type-check and build production frontend bundle
	cd $(FRONTEND_DIR) && npm run build

test: ## Run backend pytest suite
	cd $(BACKEND_DIR) && .venv/bin/pytest

prod: ## Build and run full production Docker Compose stack
	docker compose -f docker-compose.prod.yml up --build -d

prod-down: ## Stop production Docker Compose stack
	docker compose -f docker-compose.prod.yml down
