export interface Asset {
  id: string;
  ticker: string;
  provider_symbol: string;
  name_en: string;
  name_ar: string | null;
  asset_class: string;
  sector: string | null;
  exchange: string;
  currency: string;
  trading_days: string;
  bar_count: number;
  first_ts: string | null;
  last_ts: string | null;
}

export interface Candle {
  ts: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface EquationValidation {
  is_valid: boolean;
  errors: string[];
  warnings: string[];
  indicators: string[];
  variables: string[];
  warmup_bars: number;
}

export interface StrategyValidationResponse {
  is_valid: boolean;
  entry: EquationValidation;
  exit: EquationValidation;
  warmup_bars: number;
  indicators_used: string[];
}

export interface StrategyVersion {
  id: string;
  version_number: number;
  entry_dsl: string | null;
  exit_dsl: string | null;
  parsed_ast_meta: Record<string, unknown>;
  created_at: string;
}

export interface Strategy {
  id: string;
  name: string;
  description: string | null;
  mode: string;
  category: string;
  is_template: boolean;
  tags: string[];
  latest_version: StrategyVersion | null;
  created_at: string;
  updated_at: string;
}

export interface EquityPoint {
  ts: string;
  equity: number;
  cash: number;
  drawdown_pct: number;
  benchmark_equity: number | null;
}

export interface RunTrade {
  id: number;
  ticker: string;
  side: string;
  entry_ts: string;
  exit_ts: string | null;
  entry_price: number;
  exit_price: number | null;
  quantity: number;
  commission: number;
  slippage: number;
  pnl: number | null;
  pnl_pct: number | null;
  holding_days: number | null;
  exit_reason: string | null;
  indicator_snapshot: {
    entry?: Record<string, number | null>;
    exit?: Record<string, number | null>;
  };
}

export interface RunSummary {
  id: string;
  strategy_version_id: string;
  run_type: string;
  status: string;
  tickers: string[];
  benchmark_ticker: string | null;
  timeframe: string;
  start_date: string;
  end_date: string;
  config: Record<string, unknown>;
  data_snapshot_hash: string | null;
  metrics: Record<string, number | string | null | Record<string, number>>;
  created_at: string;
  completed_at: string | null;
}

export interface RunDetail extends RunSummary {
  equity_points: EquityPoint[];
  trades: RunTrade[];
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    const msg =
      typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail || res.statusText);
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  // Assets & Data Hub
  listAssets: () => request<Asset[]>("/api/v1/assets"),
  seedAssets: () => request<Asset[]>("/api/v1/assets/seed", { method: "POST" }),
  syncCandles: (payload: {
    ticker: string;
    start_date: string;
    end_date: string;
    timeframe?: string;
  }) =>
    request<{ ticker: string; bars_upserted: number }>("/api/v1/assets/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  getCandles: (ticker: string, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request<Candle[]>(`/api/v1/assets/${encodeURIComponent(ticker)}/candles${qs}`);
  },
  importCsv: (formData: FormData) =>
    request<{ ticker: string; bars_imported: number }>("/api/v1/assets/import-csv", {
      method: "POST",
      body: formData,
    }),

  // Strategies
  listStrategies: () => request<Strategy[]>("/api/v1/strategies"),
  validateStrategy: (entry_dsl: string, exit_dsl: string) =>
    request<StrategyValidationResponse>("/api/v1/strategies/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entry_dsl, exit_dsl }),
    }),
  createStrategy: (payload: {
    name: string;
    description?: string;
    category: string;
    entry_dsl: string;
    exit_dsl: string;
  }) =>
    request<Strategy>("/api/v1/strategies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  deleteStrategy: (id: string) =>
    request<void>(`/api/v1/strategies/${id}`, { method: "DELETE" }),

  // Runs & Backtests
  listRuns: () => request<RunSummary[]>("/api/v1/runs"),
  getRun: (id: string) => request<RunDetail>(`/api/v1/runs/${id}`),
  runBacktest: (payload: {
    strategy_version_id: string;
    ticker: string;
    benchmark_ticker?: string | null;
    start_date: string;
    end_date: string;
    initial_capital: number;
    commission_pct: number;
    slippage_bps: number;
    max_position_pct: number;
    stop_loss_pct: number | null;
    take_profit_pct: number | null;
    trailing_stop_pct: number | null;
    execution_timing: "next_open" | "close";
    auto_sync_data: boolean;
  }) =>
    request<RunDetail>("/api/v1/runs/backtest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};
