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

export interface MacroSeries {
  id: string;
  code: string;
  name_en: string;
  name_ar: string | null;
  source: string;
  frequency: string;
  unit: string | null;
  country: string | null;
  observation_count: number;
  first_date: string | null;
  last_date: string | null;
  latest_value: number | null;
}

export interface MacroObservation {
  obs_date: string;
  value: number;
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

export interface PythonValidationResponse {
  is_valid: boolean;
  errors: string[];
}

export interface StrategyVersion {
  id: string;
  version_number: number;
  entry_dsl: string | null;
  exit_dsl: string | null;
  python_code: string | null;
  default_params: Record<string, unknown>;
  parsed_ast_meta: Record<string, unknown>;
  created_at: string;
}

export interface Strategy {
  id: string;
  name: string;
  description: string | null;
  mode: "dsl" | "python" | string;
  category: string;
  is_template: boolean;
  tags: string[];
  latest_version: StrategyVersion | null;
  version_count?: number;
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
  strategy_name?: string | null;
  strategy_mode?: string | null;
  version_number?: number | null;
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

export interface CompareRunsResponse {
  runs: {
    id: string;
    label: string;
    strategy_name: string;
    strategy_mode: string;
    version_number: number;
    tickers: string[];
    start_date: string;
    end_date: string;
    entry_dsl: string | null;
    exit_dsl: string | null;
    metrics: Record<string, number | null>;
  }[];
  best_by_metric: Record<string, string>;
  normalized_equity_overlay: Record<string, string | number>[];
}

export interface SweepCell {
  x: number;
  y: number | null;
  total_return_pct: number;
  sharpe_ratio: number;
  max_drawdown_pct: number;
  win_rate_pct: number;
  num_trades: number;
  error?: string;
}

export interface ParameterSweepResponse {
  param_x_name: string;
  param_x_values: number[];
  param_y_name: string | null;
  param_y_values: number[] | null;
  stability_pct: number;
  best_cell: SweepCell | null;
  cells: SweepCell[];
}

export interface WalkForwardFold {
  fold: number;
  is_start: string;
  is_end: string;
  oos_start: string;
  oos_end: string;
  is_return_pct: number;
  oos_return_pct: number;
  is_sharpe: number;
  oos_sharpe: number;
  is_max_dd_pct: number;
  oos_max_dd_pct: number;
  oos_trades: number;
}

export interface WalkForwardResponse {
  num_folds: number;
  in_sample_ratio: number;
  avg_is_sharpe: number;
  avg_oos_sharpe: number;
  oos_consistency_pct: number;
  degradation_ratio: number | null;
  folds: WalkForwardFold[];
}

export interface Percentiles {
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
}

export interface MonteCarloResponse {
  iterations: number;
  num_trades_per_path: number;
  initial_capital: number;
  seed: number;
  final_equity_percentiles: Percentiles;
  max_drawdown_percentiles: Percentiles;
  prob_profit_pct: number;
  prob_drawdown_over_20_pct: number;
}

export interface CorrelationMatrixResponse {
  labels: string[];
  observations: number;
  start_date: string;
  end_date: string;
  matrix: number[][];
}

export interface RegimeRow {
  regime: string;
  bars: number;
  pct_of_time: number;
  cumulative_return_pct: number;
  annualized_return_pct: number;
  sharpe_ratio: number;
  win_days_pct: number;
}

export interface RegimeAttributionResponse {
  vol_threshold_annualized_pct: number;
  total_bars_analyzed: number;
  regimes: RegimeRow[];
}

export interface EventStudyResponse {
  events_analyzed: number;
  event_dates_matched: string[];
  pre_window: number;
  post_window: number;
  cumulative_abnormal_return_pct: number;
  t_stat: number;
  series: { day: number; aar_pct: number; car_pct: number }[];
}

export interface MarketStructureAssetMetrics {
  rs_ratio: number;
  rs_momentum: number;
  return_pct: number;
  volatility_pct: number;
  liquidity_ratio: number;
  weight: number;
}

export interface MarketStructureMstEdge {
  source: string;
  target: string;
  rho: number;
  distance: number;
}

export interface MarketStructureSlice {
  date: string;
  label: string;
  assets: Record<string, MarketStructureAssetMetrics>;
  mst_edges: MarketStructureMstEdge[];
}

export interface MarketStructureResponse {
  source: "postgres" | "empty";
  benchmark: string;
  snapshot_hash: string | null;
  tickers: string[];
  slices: MarketStructureSlice[];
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

  // Macro Series
  listMacroSeries: () => request<MacroSeries[]>("/api/v1/macro"),
  syncMacroSeries: (payload: { code: string; start_date?: string; end_date?: string }) =>
    request<{ code: string; observations_upserted: number }>("/api/v1/macro/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  getMacroObservations: (code: string, startDate?: string, endDate?: string) => {
    const params = new URLSearchParams();
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request<MacroObservation[]>(`/api/v1/macro/${encodeURIComponent(code)}/observations${qs}`);
  },

  // Strategies (DSL + Python SDK + Versioning)
  listStrategies: () => request<Strategy[]>("/api/v1/strategies"),
  validateStrategy: (entry_dsl: string, exit_dsl: string) =>
    request<StrategyValidationResponse>("/api/v1/strategies/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entry_dsl, exit_dsl }),
    }),
  validatePythonStrategy: (python_code: string) =>
    request<PythonValidationResponse>("/api/v1/strategies/validate-python", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ python_code }),
    }),
  createStrategy: (payload: {
    name: string;
    description?: string;
    mode: "dsl" | "python";
    category: string;
    entry_dsl?: string;
    exit_dsl?: string;
    python_code?: string;
    default_params?: Record<string, unknown>;
  }) =>
    request<Strategy>("/api/v1/strategies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  createStrategyVersion: (
    strategyId: string,
    payload: {
      entry_dsl?: string;
      exit_dsl?: string;
      python_code?: string;
      default_params?: Record<string, unknown>;
    }
  ) =>
    request<StrategyVersion>(`/api/v1/strategies/${strategyId}/versions`, {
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

  // Phase 2: Compare, Robustness & Econometrics
  getMarketStructure: (benchmark = "^TASI.SR", slices = 11) =>
    request<MarketStructureResponse>(
      `/api/v1/analytics/market-structure?benchmark=${encodeURIComponent(benchmark)}&slices=${slices}`
    ),
  compareRuns: (run_ids: string[]) =>
    request<CompareRunsResponse>("/api/v1/analytics/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ run_ids }),
    }),
  runParameterSweep: (payload: {
    ticker: string;
    start_date: string;
    end_date: string;
    entry_template: string;
    exit_template: string;
    param_x_name: string;
    param_x_values: number[];
    param_y_name?: string | null;
    param_y_values?: number[] | null;
    initial_capital?: number;
    commission_pct?: number;
    slippage_bps?: number;
    auto_sync_data?: boolean;
  }) =>
    request<ParameterSweepResponse>("/api/v1/analytics/robustness/sweep", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  runWalkForward: (payload: {
    strategy_version_id: string;
    ticker: string;
    start_date: string;
    end_date: string;
    num_folds: number;
    in_sample_ratio: number;
    auto_sync_data?: boolean;
  }) =>
    request<WalkForwardResponse>("/api/v1/analytics/robustness/walk-forward", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  runMonteCarlo: (payload: { run_id: string; iterations: number; seed: number }) =>
    request<MonteCarloResponse>("/api/v1/analytics/robustness/monte-carlo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  runCorrelation: (payload: {
    tickers: string[];
    macro_codes: string[];
    start_date: string;
    end_date: string;
    auto_sync_data?: boolean;
  }) =>
    request<CorrelationMatrixResponse>("/api/v1/analytics/econometrics/correlation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  runRegimeAttribution: (payload: {
    run_id: string;
    market_ticker: string;
    trend_window: number;
    vol_window: number;
    auto_sync_data?: boolean;
  }) =>
    request<RegimeAttributionResponse>("/api/v1/analytics/econometrics/regimes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  runEventStudy: (payload: {
    ticker: string;
    benchmark_ticker: string;
    event_dates: string[];
    pre_window: number;
    post_window: number;
    estimation_window: number;
    start_date: string;
    end_date: string;
    auto_sync_data?: boolean;
  }) =>
    request<EventStudyResponse>("/api/v1/analytics/econometrics/event-study", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  // Phase 3: MCP Hub & Research Exporter
  getMcpStatus: () => request<McpStatusResponse>("/api/v1/mcp/status"),
  testMcpTool: (name: string, argumentsObj: Record<string, unknown>) =>
    request<{ status: string; output: unknown }>("/api/v1/mcp/test-tool", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, arguments: argumentsObj }),
    }),
  listMcpConnections: () => request<McpConnectionItem[]>("/api/v1/mcp/connections"),
  addMcpConnection: (payload: {
    name: string;
    endpoint_url: string;
    transport: string;
    auth_header_env_key?: string;
  }) =>
    request<McpConnectionItem>("/api/v1/mcp/connections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  toggleMcpConnection: (id: string, enabled: boolean) =>
    request<{ id: string; enabled: boolean }>(`/api/v1/mcp/connections/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    }),
  syncMcpConnection: (id: string) =>
    request<{ id: string; name: string; tools_count: number }>(`/api/v1/mcp/connections/${id}/sync`, {
      method: "POST",
    }),
  deleteMcpConnection: (id: string) =>
    request<void>(`/api/v1/mcp/connections/${id}`, { method: "DELETE" }),

  runExportUrl: (runId: string, format: "markdown" | "csv" | "latex" | "pdf") =>
    `/api/v1/reports/runs/${encodeURIComponent(runId)}?format=${format}`,
  downloadComparisonReport: async (
    runIds: string[],
    format: "markdown" | "csv" | "latex" | "pdf"
  ) => {
    const res = await fetch("/api/v1/reports/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ run_ids: runIds, format }),
    });
    if (!res.ok) throw new Error("Export failed");
    const blob = await res.blob();
    const extMap = { markdown: "md", csv: "csv", latex: "tex", pdf: "pdf" };
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quintal_comparison.${extMap[format]}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Phase 4: Learning Track
  listLearningModules: () => request<LearningModule[]>("/api/v1/learning/modules"),
  runLearningPlayground: (payload: {
    slug: string;
    ticker?: string;
    start_date: string;
    end_date: string;
    params: Record<string, number>;
    auto_sync_data?: boolean;
  }) =>
    request<LearningPlaygroundResponse>("/api/v1/learning/playground", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  cloneLearningModule: (
    slug: string,
    payload: { params: Record<string, number>; custom_name?: string }
  ) =>
    request<{ strategy_id: string; strategy_version_id: string; name: string; mode: string }>(
      `/api/v1/learning/clone/${encodeURIComponent(slug)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    ),
};

export interface LearningParamDef {
  name: string;
  label_en: string;
  label_ar: string;
  min: number;
  max: number;
  step: number;
  default: number;
}

export interface LearningModule {
  slug: string;
  title_en: string;
  title_ar: string;
  difficulty: string;
  category: string;
  mode: "dsl" | "python";
  default_ticker: string;
  formula_latex: string;
  summary_en: string;
  summary_ar: string;
  intuition_en: string;
  intuition_ar: string;
  pitfalls_en: string;
  pitfalls_ar: string;
  entry_template?: string;
  exit_template?: string;
  python_code?: string;
  params: LearningParamDef[];
}

export interface LearningPlaygroundResponse {
  slug: string;
  ticker: string;
  rendered: {
    mode: string;
    entry_dsl: string | null;
    exit_dsl: string | null;
    python_code: string | null;
    params: Record<string, number>;
  };
  metrics: Record<string, number | null>;
  equity_curve: { date: string; equity: number; drawdown_pct: number }[];
  num_trades: number;
}

export interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpResourceDef {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

export interface McpCallLog {
  ts: string;
  tool: string;
  source: string;
  arguments: Record<string, unknown>;
  status: string;
  duration_ms: number;
  error: string | null;
}

export interface McpStatusResponse {
  server: { name: string; version: string };
  endpoint: string;
  transports: string[];
  tools: McpToolDef[];
  resources: McpResourceDef[];
  call_logs: McpCallLog[];
  client_configs: Record<string, unknown>;
}

export interface McpConnectionItem {
  id: string;
  name: string;
  transport: string;
  endpoint_url: string;
  auth_header_env_key: string | null;
  enabled: boolean;
  discovered_tools: { name: string; description?: string }[];
  last_synced_at: string | null;
  created_at: string;
}
