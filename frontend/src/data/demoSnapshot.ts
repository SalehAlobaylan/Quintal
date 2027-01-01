import type {
  Asset,
  Candle,
  CompareRunsResponse,
  EquityPoint,
  LearningModule,
  MacroSeries,
  McpStatusResponse,
  RunDetail,
  RunSummary,
  RunTrade,
  Strategy,
} from "@/api/client";

export function generateDemoCandles(basePrice: number, count = 150): Candle[] {
  const out: Candle[] = [];
  let price = basePrice;
  const start = new Date("2025-07-01T00:00:00Z");
  for (let i = 0; i < count; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    if (d.getUTCDay() === 5 || d.getUTCDay() === 6) continue;
    const wave = Math.sin(i * 0.14) * 0.42 + Math.cos(i * 0.05) * 0.25;
    const drift = 0.03 + wave * 0.22;
    const open = Number(price.toFixed(2));
    const close = Number(Math.max(basePrice * 0.72, open + drift).toFixed(2));
    const high = Number((Math.max(open, close) + 0.26 + Math.abs(Math.sin(i)) * 0.2).toFixed(2));
    const low = Number((Math.min(open, close) - 0.22 - Math.abs(Math.cos(i)) * 0.16).toFixed(2));
    const volume = Math.round(6200000 + Math.abs(Math.sin(i * 0.37)) * 8400000);
    out.push({ ts: d.toISOString().slice(0, 10), open, high, low, close, volume });
    price = close;
  }
  return out;
}

export function generateDemoEquityCurve(
  fast = 20,
  slow = 50,
  count = 130
): EquityPoint[] {
  const out: EquityPoint[] = [];
  let eq = 100000;
  let bm = 100000;
  let peak = eq;
  const ratioBoost = Math.max(-0.0008, Math.min(0.0012, (slow - fast - 20) * 0.00002));
  const start = new Date("2025-01-05T00:00:00Z");
  for (let i = 0; i < count; i++) {
    const d = new Date(start.getTime() + i * 3 * 86400000);
    const stratRet =
      0.002 + ratioBoost + Math.sin(i * 0.16 + fast * 0.03) * 0.0085 + Math.cos(i * 0.06) * 0.0045;
    const bmRet = 0.001 + Math.sin(i * 0.15 + 0.4) * 0.0078;
    eq = eq * (1 + stratRet);
    bm = bm * (1 + bmRet);
    if (eq > peak) peak = eq;
    const dd = ((eq - peak) / peak) * 100;
    out.push({
      ts: d.toISOString().slice(0, 10),
      equity: Number(eq.toFixed(2)),
      cash: Number((eq * 0.18).toFixed(2)),
      drawdown_pct: Number(dd.toFixed(2)),
      benchmark_equity: Number(bm.toFixed(2)),
    });
  }
  return out;
}

export const DEMO_ASSETS: Asset[] = [
  {
    id: "demo-2222",
    ticker: "2222.SR",
    provider_symbol: "2222.SR",
    name_en: "Saudi Aramco",
    name_ar: "أرامكو السعودية",
    asset_class: "equity",
    sector: "Energy",
    exchange: "Tadawul",
    currency: "SAR",
    trading_days: "Sun-Thu",
    bar_count: 1248,
    first_ts: "2021-01-03",
    last_ts: "2026-04-02",
  },
  {
    id: "demo-1120",
    ticker: "1120.SR",
    provider_symbol: "1120.SR",
    name_en: "Al Rajhi Bank",
    name_ar: "مصرف الراجحي",
    asset_class: "equity",
    sector: "Banks",
    exchange: "Tadawul",
    currency: "SAR",
    trading_days: "Sun-Thu",
    bar_count: 1248,
    first_ts: "2021-01-03",
    last_ts: "2026-04-02",
  },
  {
    id: "demo-7010",
    ticker: "7010.SR",
    provider_symbol: "7010.SR",
    name_en: "Saudi Telecom (stc)",
    name_ar: "شركة الاتصالات السعودية",
    asset_class: "equity",
    sector: "Telecom",
    exchange: "Tadawul",
    currency: "SAR",
    trading_days: "Sun-Thu",
    bar_count: 1248,
    first_ts: "2021-01-03",
    last_ts: "2026-04-02",
  },
  {
    id: "demo-tasi",
    ticker: "^TASI.SR",
    provider_symbol: "^TASI.SR",
    name_en: "Tadawul All Share Index",
    name_ar: "مؤشر السوق الرئيسية (تاسي)",
    asset_class: "index",
    sector: "Benchmark",
    exchange: "Tadawul",
    currency: "SAR",
    trading_days: "Sun-Thu",
    bar_count: 1248,
    first_ts: "2021-01-03",
    last_ts: "2026-04-02",
  },
  {
    id: "demo-2010",
    ticker: "2010.SR",
    provider_symbol: "2010.SR",
    name_en: "SABIC",
    name_ar: "سابك",
    asset_class: "equity",
    sector: "Materials",
    exchange: "Tadawul",
    currency: "SAR",
    trading_days: "Sun-Thu",
    bar_count: 1248,
    first_ts: "2021-01-03",
    last_ts: "2026-04-02",
  },
];

export const DEMO_STRATEGIES: Strategy[] = [
  {
    id: "demo-strat-1",
    name: "SMA 20/50 Trend Regime (TASI)",
    description: "Dual moving-average trend filter with RSI confirmation calibrated for Tadawul Sun–Thu cycles.",
    mode: "dsl",
    category: "trend",
    is_template: false,
    tags: ["tasi", "trend"],
    version_count: 3,
    latest_version: {
      id: "demo-ver-1",
      version_number: 3,
      entry_dsl: "SMA(close, 20) > SMA(close, 50) AND RSI(close, 14) > 52",
      exit_dsl: "SMA(close, 20) < SMA(close, 50) OR RSI(close, 14) > 78",
      python_code: null,
      default_params: { fast: 20, slow: 50, rsi: 14 },
      parsed_ast_meta: { warmup_bars: 50, indicators: ["SMA", "RSI"] },
      created_at: "2026-03-28T10:15:00Z",
    },
    created_at: "2026-03-10T09:00:00Z",
    updated_at: "2026-03-28T10:15:00Z",
  },
  {
    id: "demo-strat-2",
    name: "RSI(14) Mean Reversion · Al Rajhi",
    description: "Oversold reversion entry with Bollinger lower-band filter and 12% trailing profit lock.",
    mode: "dsl",
    category: "mean_reversion",
    is_template: true,
    tags: ["banks", "mean-reversion"],
    version_count: 2,
    latest_version: {
      id: "demo-ver-2",
      version_number: 2,
      entry_dsl: "RSI(close, 14) < 32 AND close < BB_LOWER(close, 20, 2.0)",
      exit_dsl: "RSI(close, 14) > 64",
      python_code: null,
      default_params: { rsi_low: 32, rsi_high: 64 },
      parsed_ast_meta: { warmup_bars: 20, indicators: ["RSI", "BB_LOWER"] },
      created_at: "2026-03-22T14:00:00Z",
    },
    created_at: "2026-03-05T11:00:00Z",
    updated_at: "2026-03-22T14:00:00Z",
  },
];

export const DEMO_TRADES: RunTrade[] = [
  {
    id: 1,
    ticker: "2222.SR",
    side: "LONG",
    entry_ts: "2025-02-09",
    exit_ts: "2025-03-18",
    entry_price: 28.45,
    exit_price: 30.82,
    quantity: 3200,
    commission: 148.2,
    slippage: 42.1,
    pnl: 7393.7,
    pnl_pct: 8.12,
    holding_days: 37,
    exit_reason: "signal_exit",
    indicator_snapshot: { entry: { sma20: 28.5, sma50: 28.1, rsi14: 55.2 }, exit: { rsi14: 78.4 } },
  },
  {
    id: 2,
    ticker: "2222.SR",
    side: "LONG",
    entry_ts: "2025-04-20",
    exit_ts: "2025-05-14",
    entry_price: 29.9,
    exit_price: 29.15,
    quantity: 3100,
    commission: 141.5,
    slippage: 38.4,
    pnl: -2504.9,
    pnl_pct: -2.69,
    holding_days: 24,
    exit_reason: "stop_loss",
    indicator_snapshot: { entry: { sma20: 30.0, sma50: 29.7, rsi14: 53.8 }, exit: { rsi14: 41.2 } },
  },
  {
    id: 3,
    ticker: "2222.SR",
    side: "LONG",
    entry_ts: "2025-06-15",
    exit_ts: "2025-08-19",
    entry_price: 29.4,
    exit_price: 32.95,
    quantity: 3350,
    commission: 156.1,
    slippage: 45.0,
    pnl: 11691.4,
    pnl_pct: 11.88,
    holding_days: 65,
    exit_reason: "take_profit",
    indicator_snapshot: { entry: { sma20: 29.6, sma50: 29.1, rsi14: 58.1 }, exit: { rsi14: 79.1 } },
  },
  {
    id: 4,
    ticker: "2222.SR",
    side: "LONG",
    entry_ts: "2025-10-05",
    exit_ts: "2025-12-04",
    entry_price: 31.1,
    exit_price: 33.85,
    quantity: 3400,
    commission: 162.4,
    slippage: 47.2,
    pnl: 9140.4,
    pnl_pct: 8.64,
    holding_days: 60,
    exit_reason: "signal_exit",
    indicator_snapshot: { entry: { sma20: 31.2, sma50: 30.8, rsi14: 54.6 }, exit: { rsi14: 74.0 } },
  },
];

export const DEMO_RUNS: RunSummary[] = [
  {
    id: "demo-run-01",
    strategy_version_id: "demo-ver-1",
    strategy_name: "SMA 20/50 Trend Regime (TASI)",
    strategy_mode: "dsl",
    version_number: 3,
    run_type: "backtest",
    status: "completed",
    tickers: ["2222.SR"],
    benchmark_ticker: "^TASI.SR",
    timeframe: "1d",
    start_date: "2025-01-05",
    end_date: "2026-04-02",
    config: { initial_capital: 100000, commission_pct: 0.155, slippage_bps: 5 },
    data_snapshot_hash: "8f4c2b91a0e7d53c61b4f920e8a1d7c3",
    metrics: {
      total_return_pct: 28.42,
      cagr_pct: 22.15,
      sharpe_ratio: 1.84,
      sortino_ratio: 2.36,
      max_drawdown_pct: 8.64,
      calmar_ratio: 2.56,
      win_rate_pct: 64.2,
      profit_factor: 2.14,
      num_trades: 14,
      benchmark_return_pct: 13.9,
      alpha_pct: 14.52,
      beta: 0.78,
      var_95_pct: -1.42,
      cvar_95_pct: -2.08,
    },
    created_at: "2026-04-02T11:20:00Z",
    completed_at: "2026-04-02T11:20:02Z",
  },
  {
    id: "demo-run-02",
    strategy_version_id: "demo-ver-2",
    strategy_name: "RSI(14) Mean Reversion · Al Rajhi",
    strategy_mode: "dsl",
    version_number: 2,
    run_type: "backtest",
    status: "completed",
    tickers: ["1120.SR"],
    benchmark_ticker: "^TASI.SR",
    timeframe: "1d",
    start_date: "2025-01-05",
    end_date: "2026-04-02",
    config: { initial_capital: 100000, commission_pct: 0.155, slippage_bps: 5 },
    data_snapshot_hash: "3a91e5b2c7d4109f44c0e7a2b5d8190e",
    metrics: {
      total_return_pct: 19.75,
      cagr_pct: 15.6,
      sharpe_ratio: 1.48,
      sortino_ratio: 1.92,
      max_drawdown_pct: 6.92,
      calmar_ratio: 2.25,
      win_rate_pct: 68.0,
      profit_factor: 1.88,
      num_trades: 19,
      benchmark_return_pct: 13.9,
      alpha_pct: 5.85,
      beta: 0.64,
      var_95_pct: -1.18,
      cvar_95_pct: -1.74,
    },
    created_at: "2026-04-01T15:05:00Z",
    completed_at: "2026-04-01T15:05:01Z",
  },
];

export function getDemoRunDetail(runId: string, fast = 20, slow = 50): RunDetail {
  const base = DEMO_RUNS.find((r) => r.id === runId) ?? DEMO_RUNS[0];
  return {
    ...base,
    equity_points: generateDemoEquityCurve(fast, slow, 130),
    trades: DEMO_TRADES,
  };
}

export const DEMO_MACRO_SERIES: MacroSeries[] = [
  {
    id: "demo-macro-sama",
    code: "SAMA_REPO",
    name_en: "SAMA Official Repo Rate",
    name_ar: "معدل اتفاقيات إعادة الشراء (الريبو) — ساما",
    source: "SAMA",
    frequency: "monthly",
    unit: "%",
    country: "SA",
    observation_count: 60,
    first_date: "2021-01-01",
    last_date: "2026-03-01",
    latest_value: 5.0,
  },
  {
    id: "demo-macro-cpi",
    code: "SAU_CPI_YOY",
    name_en: "Saudi CPI Inflation (YoY)",
    name_ar: "التضخم السنوي لأسعار المستهلك — السعودية",
    source: "GASTAT / World Bank",
    frequency: "monthly",
    unit: "%",
    country: "SA",
    observation_count: 60,
    first_date: "2021-01-01",
    last_date: "2026-03-01",
    latest_value: 1.9,
  },
  {
    id: "demo-macro-brent",
    code: "DCOILBRENTEU",
    name_en: "Brent Crude Oil Spot",
    name_ar: "سعر خام برنت الفوري",
    source: "FRED",
    frequency: "daily",
    unit: "USD/bbl",
    country: "GLOBAL",
    observation_count: 1200,
    first_date: "2021-01-04",
    last_date: "2026-04-01",
    latest_value: 76.4,
  },
];

export const DEMO_LEARNING_MODULES: LearningModule[] = [
  {
    slug: "dual-sma-crossover",
    title_en: "Dual Moving Average Crossover",
    title_ar: "تقاطع المتوسطات المتحركة المزدوج",
    difficulty: "beginner",
    category: "trend",
    mode: "dsl",
    default_ticker: "2222.SR",
    formula_latex: "Signal_t = I(SMA_fast(C_t) > SMA_slow(C_t)), fast < slow",
    summary_en: "Captures sustained directional trends on Tadawul equities by comparing a fast reaction mean against a slower structural baseline.",
    summary_ar: "تلتقط الاتجاهات المستمرة في أسهم تداول عبر مقارنة متوسط سريع الاستجابة بمتوسط بطيء يمثل المسار الهيكلي للسعر.",
    intuition_en: "When short-term buyers clear above the 50-day equilibrium, momentum persistence historically outweighs mean reversion.",
    intuition_ar: "عندما يتفوق الزخم الشرائي قصير الأجل باستمرار فوق توازن 50 يوماً، تميل استمرارية الاتجاه للتفوق على الارتداد المتوسطي.",
    pitfalls_en: "Generates whipsaw losses during sideways low-volatility regimes; pair with ATR or RSI confirmation.",
    pitfalls_ar: "تولّد إشارات خاطئة متكررة في الأسواق العرضية منخفضة التقلب؛ يُنصح بدمجها مع مرشح تقلبات مثل ATR.",
    entry_template: "SMA({fast}) > SMA({slow})",
    exit_template: "SMA({fast}) < SMA({slow})",
    params: [
      { name: "fast", label_en: "Fast SMA Window", label_ar: "نافذة المتوسط السريع", min: 5, max: 50, step: 5, default: 20 },
      { name: "slow", label_en: "Slow SMA Window", label_ar: "نافذة المتوسط البطيء", min: 30, max: 200, step: 10, default: 50 },
    ],
  },
  {
    slug: "rsi-trend-reversion",
    title_en: "RSI(14) Mean Reversion",
    title_ar: "الارتداد المتوسطي بمؤشر القوة النسبية RSI",
    difficulty: "beginner",
    category: "mean_reversion",
    mode: "dsl",
    default_ticker: "1120.SR",
    formula_latex: "RSI_t = 100 - 100 / (1 + EMA(U_t, n) / EMA(D_t, n))",
    summary_en: "Buys statistically oversold pullbacks in liquid banking leaders and exits when momentum normalizes.",
    summary_ar: "تستهدف الارتدادات البيعية المفرطة إحصائياً في الأسهم القيادية وتخرج عند عودة الزخم لمستوى التوازن.",
    intuition_en: "Short-term liquidity shocks temporarily dislocate large-cap prices away from fundamental value.",
    intuition_ar: "صدمات السيولة المؤقتة تُبعد أسعار الشركات الكبرى لفترة وجيزة عن قيمتها العادلة قبل أن ترتد.",
    pitfalls_en: "Falling-knife risk during structural earnings downgrades; always enforce a hard stop-loss.",
    pitfalls_ar: "مخاطر الشراء أثناء هبوط هيكلي حاد؛ يجب دائماً تفعيل أمر وقف خسارة صارم.",
    entry_template: "RSI({period}) < {oversold} AND CLOSE > SMA(100)",
    exit_template: "RSI({period}) > 68",
    params: [
      { name: "period", label_en: "RSI Period", label_ar: "فترة مؤشر RSI", min: 7, max: 28, step: 1, default: 14 },
      { name: "oversold", label_en: "Oversold Threshold", label_ar: "حد التشبع البيعي", min: 15, max: 40, step: 1, default: 30 },
    ],
  },
  {
    slug: "bollinger-volatility-reversion",
    title_en: "Bollinger Volatility Reversion",
    title_ar: "ارتداد نطاقات بولينجر التكيفية",
    difficulty: "intermediate",
    category: "mean_reversion",
    mode: "dsl",
    default_ticker: "7010.SR",
    formula_latex: "Lower_t = mu_n - k * sigma_n, Entry: C_t < Lower_t",
    summary_en: "Uses rolling standard deviation envelopes to enter statistically extreme dips and exit at the rolling mean.",
    summary_ar: "تستخدم نطاقات الانحراف المعياري المتحرك للدخول عند الانحرافات المتطرفة والخروج عند العودة للمتوسط.",
    intuition_en: "Volatility clusters: adaptive bands widen in turbulent regimes and tighten in calm markets.",
    intuition_ar: "التقلبات تتعنقَد زمنياً: تتسع النطاقات تلقائياً في الفترات المتقلبة وتضيق في الفترات الهادئة.",
    pitfalls_en: "Band walks during strong downtrends can cause deep drawdowns without a stop-loss.",
    pitfalls_ar: "المشي على النطاق السفلي أثناء الهبوط القوي قد يسبب تراجعات حادة دون وقف خسارة.",
    entry_template: "CLOSE < BB_LOWER({window}, {std_k})",
    exit_template: "CLOSE > BB_MIDDLE({window}, {std_k})",
    params: [
      { name: "window", label_en: "Lookback Window", label_ar: "نافذة القياس", min: 10, max: 40, step: 5, default: 20 },
      { name: "std_k", label_en: "Std Dev Multiplier", label_ar: "معامل الانحراف المعياري", min: 1.5, max: 3.0, step: 0.25, default: 2.0 },
    ],
  },
  {
    slug: "donchian-channel",
    title_en: "Donchian Channel Trend (Turtle)",
    title_ar: "قناة دونتشيان لاختراق القمم",
    difficulty: "intermediate",
    category: "trend",
    mode: "dsl",
    default_ticker: "^TASI.SR",
    formula_latex: "H_t(N) = max(High[t-N..t]), L_t(M) = min(Low[t-M..t])",
    summary_en: "Classic breakout system entering on N-day highs and trailing exits on M-day lows.",
    summary_ar: "نظام اختراق كلاسيكي يدخل عند أعلى سعر خلال N يوماً ويخرج عند كسر أدنى سعر خلال M يوماً.",
    intuition_en: "Asymmetric payoff profile: many small losses offset by rare, convex multi-month trend winners.",
    intuition_ar: "عائد غير متماثل: خسائر صغيرة محدودة تعوّضها موجات صعود طويلة نادرة وكبيرة العائد.",
    pitfalls_en: "Low win rate (35–42%) demands disciplined sizing and patience through flat periods.",
    pitfalls_ar: "نسبة فوز منخفضة نسبياً تتطلب انضباطاً عالياً في إدارة حجم الصفقة.",
    entry_template: "CLOSE > HIGHEST(high, {entry_n})",
    exit_template: "CLOSE < LOWEST(low, {exit_m})",
    params: [
      { name: "entry_n", label_en: "Entry High Window", label_ar: "نافذة اختراق القمة", min: 10, max: 55, step: 5, default: 20 },
      { name: "exit_m", label_en: "Exit Low Window", label_ar: "نافذة كسر القاع", min: 5, max: 30, step: 5, default: 10 },
    ],
  },
];

export const DEMO_COMPARE: CompareRunsResponse = {
  runs: DEMO_RUNS.map((r) => ({
    id: r.id,
    label: r.strategy_name ?? r.id,
    strategy_name: r.strategy_name ?? r.id,
    strategy_mode: r.strategy_mode ?? "dsl",
    version_number: r.version_number ?? 1,
    tickers: r.tickers,
    start_date: r.start_date,
    end_date: r.end_date,
    entry_dsl: "SMA(close, 20) > SMA(close, 50) AND RSI(close, 14) > 52",
    exit_dsl: "SMA(close, 20) < SMA(close, 50)",
    metrics: {
      total_return_pct: Number(r.metrics.total_return_pct ?? 0),
      cagr_pct: Number(r.metrics.cagr_pct ?? 0),
      sharpe_ratio: Number(r.metrics.sharpe_ratio ?? 0),
      sortino_ratio: Number(r.metrics.sortino_ratio ?? 0),
      max_drawdown_pct: Number(r.metrics.max_drawdown_pct ?? 0),
      win_rate_pct: Number(r.metrics.win_rate_pct ?? 0),
      profit_factor: Number(r.metrics.profit_factor ?? 0),
    },
  })),
  best_by_metric: {
    total_return_pct: "demo-run-01",
    sharpe_ratio: "demo-run-01",
    max_drawdown_pct: "demo-run-02",
    win_rate_pct: "demo-run-02",
  },
  normalized_equity_overlay: generateDemoEquityCurve(20, 50, 60).map((p, i) => ({
    ts: p.ts,
    "demo-run-01": Number((100 + i * 0.48 + Math.sin(i * 0.28) * 2.1).toFixed(2)),
    "demo-run-02": Number((100 + i * 0.34 + Math.cos(i * 0.22) * 1.5).toFixed(2)),
  })),
};

export const DEMO_MCP_STATUS: McpStatusResponse = {
  server: { name: "quintal-mcp", version: "0.4.0" },
  endpoint: "/mcp",
  transports: ["Streamable HTTP", "STDIO"],
  tools: [
    { name: "list_assets", description: "List tracked TASI and global assets with bar coverage.", inputSchema: {} },
    { name: "run_backtest", description: "Execute deterministic backtest with SHA-256 snapshot.", inputSchema: {} },
    { name: "compare_runs", description: "Compare Sharpe, Drawdown, and normalized equity across runs.", inputSchema: {} },
    { name: "run_walk_forward", description: "Evaluate out-of-sample stability across rolling folds.", inputSchema: {} },
  ],
  resources: [
    { uri: "quintal://catalog/assets", name: "Asset Catalog", description: "Tracked securities", mimeType: "application/json" },
    { uri: "quintal://runs/recent", name: "Recent Runs", description: "Latest backtest summaries", mimeType: "application/json" },
  ],
  call_logs: [
    {
      ts: "2026-04-02T11:20:01Z",
      tool: "run_backtest",
      source: "quintal-mcp",
      arguments: { ticker: "2222.SR" },
      status: "ok",
      duration_ms: 142,
      error: null,
    },
  ],
  client_configs: { claude_desktop: { command: "quintal-mcp" } },
};
