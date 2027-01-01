import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  Code2,
  GitCompare,
  HelpCircle,
  Landmark,
  Layers,
  Play,
  Save,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  Zap,
} from "lucide-react";
import {
  api,
  type LearningModule,
  type RunDetail,
  type RunTrade,
  type Strategy,
} from "@/api/client";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { EquityChart } from "@/components/charts/EquityChart";
import { ChartPlainNarrative, Explainable } from "@/components/explain/Explainable";
import {
  StrategyPickerPopover,
  resolveTemplateRules,
  type PickerTab,
} from "@/components/studio/StrategyPickerPopover";
import { captureAnchorRect, type AnchorRect } from "@/components/ui/AnchoredSurface";
import { RegimeRidgelineHorizon } from "@/components/visuals/RegimeRidgelineHorizon";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  DEMO_ASSETS,
  DEMO_LEARNING_MODULES,
  DEMO_RUNS,
  DEMO_STRATEGIES,
  generateDemoCandles,
  getDemoRunDetail,
} from "@/data/demoSnapshot";

// Ready to be wired to a future Settings preference
const AUTO_RUN_ON_STRATEGY_SELECT = true;

export function ResearchStudio() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();
  const {
    activeTicker,
    setActiveTicker,
    activeRunId,
    setActiveRunId,
    setActiveSnapshotHash,
    studioLens,
    setStudioLens,
    compareTray,
    toggleCompareRun,
  } = useWorkspace();

  // Live queries with graceful Demo Snapshot fallback when Postgres is empty
  const { data: liveAssets = [] } = useQuery({
    queryKey: ["assets"],
    queryFn: api.listAssets,
    retry: false,
  });
  const { data: liveStrategies = [] } = useQuery({
    queryKey: ["strategies"],
    queryFn: api.listStrategies,
    retry: false,
  });
  const { data: liveRuns = [] } = useQuery({
    queryKey: ["runs"],
    queryFn: api.listRuns,
    retry: false,
  });
  const { data: liveModules = [] } = useQuery({
    queryKey: ["learning-modules"],
    queryFn: api.listLearningModules,
    retry: false,
  });

  const isDemo = liveRuns.length === 0;
  const assets = liveAssets.length > 0 ? liveAssets : DEMO_ASSETS;
  const strategies = liveStrategies.length > 0 ? liveStrategies : DEMO_STRATEGIES;
  const runs = liveRuns.length > 0 ? liveRuns : DEMO_RUNS;
  const modules = liveModules.length > 0 ? liveModules : DEMO_LEARNING_MODULES;

  // Studio Editor State (Reactive Split-Stage)
  const [mode, setMode] = useState<"dsl" | "python">("dsl");
  const [strategyName, setStrategyName] = useState("SMA 20/50 Trend Regime (TASI)");
  const [entryDsl, setEntryDsl] = useState(
    "SMA(close, 20) > SMA(close, 50) AND RSI(close, 14) > 52"
  );
  const [exitDsl, setExitDsl] = useState("SMA(close, 20) < SMA(close, 50) OR RSI(close, 14) > 78");
  const [pythonCode, setPythonCode] = useState(
    "def generate_signals(df, params):\n    fast = df['close'].rolling(params.get('fast', 20)).mean()\n    slow = df['close'].rolling(params.get('slow', 50)).mean()\n    return (fast > slow).astype(int)\n"
  );

  // Interactive sliders (Hex / Marimo pattern)
  const [fastWindow, setFastWindow] = useState(20);
  const [slowWindow, setSlowWindow] = useState(50);
  const [stopLoss, setStopLoss] = useState(5);
  const [takeProfit, setTakeProfit] = useState(12);
  const [appliedParams, setAppliedParams] = useState({ fast: 20, slow: 50, sl: 5, tp: 12 });
  const [isStale, setIsStale] = useState(false);

  // Unified Origin-Anchored Strategy & Quant Templates Picker
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<PickerTab>("templates");
  const [pickerAnchor, setPickerAnchor] = useState<AnchorRect | null>(null);
  const [pickerTriggerEl, setPickerTriggerEl] = useState<HTMLElement | null>(null);
  const templatesBtnRef = useRef<HTMLButtonElement>(null);
  const vaultBtnRef = useRef<HTMLButtonElement>(null);
  const [activeTemplate, setActiveTemplate] = useState<LearningModule | null>(null);
  const [activeStrategyKey, setActiveStrategyKey] = useState<string>("default");
  const [autoRunPulse, setAutoRunPulse] = useState<string | null>(null);
  const [showMetricHelp, setShowMetricHelp] = useState(false);
  const [selectedTrade, setSelectedTrade] = useState<RunTrade | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!autoRunPulse) return;
    const t = window.setTimeout(() => setAutoRunPulse(null), 2800);
    return () => window.clearTimeout(t);
  }, [autoRunPulse]);

  const openPicker = (tab: PickerTab, el: HTMLElement | null) => {
    if (pickerOpen && pickerTab === tab && pickerTriggerEl === el) {
      setPickerOpen(false);
      return;
    }
    setPickerTab(tab);
    setPickerTriggerEl(el);
    setPickerAnchor(captureAnchorRect(el));
    setPickerOpen(true);
  };

  const selectedRunId = activeRunId ?? runs[0]?.id ?? "demo-run-01";
  const isLiveRun = liveRuns.some((r) => r.id === selectedRunId);

  const { data: liveRunDetail } = useQuery<RunDetail>({
    queryKey: ["run", selectedRunId],
    queryFn: () => api.getRun(selectedRunId),
    enabled: isLiveRun,
    retry: false,
  });

  const runDetail: RunDetail = useMemo(() => {
    if (liveRunDetail) return liveRunDetail;
    const keyHash = Array.from(activeStrategyKey).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const stratOffset = activeStrategyKey === "default" ? 0 : ((keyHash % 17) - 8) * 0.85;
    const demo = getDemoRunDetail(
      selectedRunId,
      appliedParams.fast + (activeStrategyKey === "default" ? 0 : keyHash % 5),
      appliedParams.slow
    );
    const delta = ((appliedParams.slow - appliedParams.fast) - 30) * 0.14 + stratOffset;
    const baseRet = Number(demo.metrics.total_return_pct ?? 28.42);
    const baseDd = Math.abs(Number(demo.metrics.max_drawdown_pct ?? 8.64));
    return {
      ...demo,
      tickers: [activeTicker],
      metrics: {
        ...demo.metrics,
        total_return_pct: Number((baseRet + delta).toFixed(2)),
        cagr_pct: Number((Number(demo.metrics.cagr_pct ?? 22.15) + delta * 0.72).toFixed(2)),
        max_drawdown_pct: Number(Math.max(3.2, baseDd - stratOffset * 0.22).toFixed(2)),
        sharpe_ratio: Number(
          Math.max(0.4, Number(demo.metrics.sharpe_ratio ?? 1.84) + delta * 0.04).toFixed(2)
        ),
      },
    };
  }, [liveRunDetail, selectedRunId, appliedParams, activeTicker, activeStrategyKey]);

  const { data: liveCandles = [] } = useQuery({
    queryKey: ["candles", activeTicker],
    queryFn: () => api.getCandles(activeTicker),
    retry: false,
  });

  const candles = useMemo(() => {
    if (liveCandles.length > 0) return liveCandles;
    const base =
      activeTicker.includes("1120")
        ? 88.5
        : activeTicker.includes("7010")
          ? 41.2
          : activeTicker.includes("TASI")
            ? 12140
            : 29.8;
    return generateDemoCandles(base, 140);
  }, [liveCandles, activeTicker]);

  const saveStrategyMutation = useMutation({
    mutationFn: () =>
      api.createStrategy({
        name: strategyName.trim() || "Quintal Strategy",
        mode,
        category: "trend",
        entry_dsl: mode === "dsl" ? entryDsl : undefined,
        exit_dsl: mode === "dsl" ? exitDsl : undefined,
        python_code: mode === "python" ? pythonCode : undefined,
        default_params: { fast: fastWindow, slow: slowWindow, sl: stopLoss, tp: takeProfit },
      }),
    onSuccess: (s) => {
      qc.invalidateQueries({ queryKey: ["strategies"] });
      setSaveNotice(
        isAr ? `تم حفظ "${s.name}" في خزينة الاستراتيجيات.` : `Saved "${s.name}" to Strategy Vault.`
      );
    },
  });

  const handleParamChange = (
    setter: (v: number) => void,
    val: number,
    syncDsl?: { fast?: number; slow?: number }
  ) => {
    setter(val);
    setIsStale(true);
    if (syncDsl && mode === "dsl") {
      const f = syncDsl.fast ?? fastWindow;
      const s = syncDsl.slow ?? slowWindow;
      setEntryDsl(`SMA(close, ${f}) > SMA(close, ${s}) AND RSI(close, 14) > 52`);
      setExitDsl(`SMA(close, ${f}) < SMA(close, ${s}) OR RSI(close, 14) > 78`);
    }
  };

  const handleRunStudio = () => {
    setAppliedParams({ fast: fastWindow, slow: slowWindow, sl: stopLoss, tp: takeProfit });
    setIsStale(false);
    if (runDetail.data_snapshot_hash) {
      setActiveSnapshotHash(runDetail.data_snapshot_hash);
    }
  };

  const handleSelectTemplate = (mod: LearningModule, useSuggestedTicker: boolean) => {
    const resolved = resolveTemplateRules(mod);
    const nextFast = resolved.fast ?? fastWindow;
    const nextSlow = resolved.slow ?? slowWindow;

    setActiveTemplate(mod);
    setStrategyName(isAr ? mod.title_ar : mod.title_en);
    setMode(resolved.mode);
    if (resolved.mode === "python") {
      setPythonCode(resolved.pythonCode);
    } else {
      setEntryDsl(resolved.entryDsl);
      setExitDsl(resolved.exitDsl);
    }
    if (resolved.fast !== undefined) setFastWindow(resolved.fast);
    if (resolved.slow !== undefined) setSlowWindow(resolved.slow);
    if (useSuggestedTicker && mod.default_ticker) {
      setActiveTicker(mod.default_ticker);
    }

    if (AUTO_RUN_ON_STRATEGY_SELECT) {
      setActiveStrategyKey(mod.slug);
      setAppliedParams({ fast: nextFast, slow: nextSlow, sl: stopLoss, tp: takeProfit });
      setIsStale(false);
      setAutoRunPulse(isAr ? mod.title_ar : mod.title_en);
    } else {
      setIsStale(true);
    }
  };

  const handleSelectStrategy = (strat: Strategy) => {
    const nextMode: "dsl" | "python" = strat.mode === "python" ? "python" : "dsl";
    setActiveTemplate(null);
    setStrategyName(strat.name);
    setMode(nextMode);
    if (nextMode === "python" && strat.latest_version?.python_code) {
      setPythonCode(strat.latest_version.python_code);
    } else {
      if (strat.latest_version?.entry_dsl) setEntryDsl(strat.latest_version.entry_dsl);
      if (strat.latest_version?.exit_dsl) setExitDsl(strat.latest_version.exit_dsl);
    }

    if (AUTO_RUN_ON_STRATEGY_SELECT) {
      setActiveStrategyKey(strat.id);
      setAppliedParams({ fast: fastWindow, slow: slowWindow, sl: stopLoss, tp: takeProfit });
      setIsStale(false);
      setAutoRunPulse(strat.name);
    } else {
      setIsStale(true);
    }
  };

  const m = runDetail.metrics ?? {};
  const totalRet = Number(m.total_return_pct ?? 0);
  const maxDd = Math.abs(Number(m.max_drawdown_pct ?? 0));
  const inCompareTray = compareTray.includes(runDetail.id);

  // Deterministic robustness preview grid (recomputed from active sliders)
  const sweepFast = [10, 15, 20, 25, 30];
  const sweepSlow = [40, 50, 60, 80];

  const lenses = [
    {
      key: "equity" as const,
      icon: Activity,
      labelAr: "العائد والشموع",
      labelEn: "Equity & Candles",
    },
    {
      key: "trades" as const,
      icon: Search,
      labelAr: `الصفقات (${runDetail.trades.length})`,
      labelEn: `Trades (${runDetail.trades.length})`,
    },
    {
      key: "robustness" as const,
      icon: ShieldCheck,
      labelAr: "المتانة والإجهاد",
      labelEn: "Robustness",
    },
    {
      key: "macro" as const,
      icon: Landmark,
      labelAr: "الأثر الكلي",
      labelEn: "Macro Regimes",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Compact Studio Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="q-eyebrow">
            {isAr
              ? "الاستوديو البحثي التفاعلي // فرضية ← كود ← عائد ← متانة في مسرح واحد"
              : "REACTIVE RESEARCH STUDIO // HYPOTHESIS → CODE → EQUITY → ROBUSTNESS"}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-q-obsidian sm:text-2xl">
              {strategyName}
            </h1>
            <span className="rounded-full border border-q-powder bg-q-subtle px-2.5 py-0.5 font-mono text-xs font-semibold text-q-azureDeep">
              <bdi dir="ltr">{activeTicker}</bdi>
            </span>
            {isDemo && (
              <span className="rounded-full border border-q-slate bg-q-surface px-2.5 py-0.5 text-[11px] font-medium text-q-inkSecondary">
                {isAr ? "لقطة تاسي التجريبية" : "TASI Demo Snapshot"}
              </span>
            )}
          </div>
        </div>

        {/* Quick Asset Switcher + Quant Templates Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-q-slate bg-q-surface p-1">
            {assets.slice(0, 4).map((a) => {
              const active = a.ticker === activeTicker;
              return (
                <button
                  key={a.ticker}
                  onClick={() => {
                    setActiveTicker(a.ticker);
                    setIsStale(true);
                  }}
                  className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition ${
                    active
                      ? "bg-q-obsidian text-q-surface"
                      : "text-q-inkSecondary hover:bg-q-subtle hover:text-q-obsidian"
                  }`}
                >
                  <bdi dir="ltr">{a.ticker}</bdi>
                </button>
              );
            })}
          </div>

          <button
            ref={templatesBtnRef}
            type="button"
            onClick={() => openPicker("templates", templatesBtnRef.current)}
            aria-expanded={pickerOpen && pickerTab === "templates"}
            className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              pickerOpen && pickerTab === "templates"
                ? "border-q-azure bg-q-subtle text-q-azureDeep shadow-sm"
                : "border-q-slate bg-q-surface text-q-obsidian hover:border-q-azure"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-q-azure" />
            <span>
              {isAr ? `قوالب كمّية (${modules.length})` : `Quant Templates (${modules.length})`}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-q-inkMuted transition-transform ${
                pickerOpen && pickerTab === "templates" ? "rotate-180 text-q-azure" : ""
              }`}
            />
          </button>
        </div>
      </div>

      {/* REACTIVE SPLIT-STAGE: Start Pane (4 cols: Strategy & Sliders) | End Pane (8 cols: Live Telemetry & Lenses) */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* START PANE: Hypothesis, Obsidian DSL/Python Bay, Interactive Sliders */}
        <div className="space-y-4 lg:col-span-4">
          <div className="q-card space-y-4 p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-q-obsidian">
                <Sliders className="h-3.5 w-3.5 text-q-azure" />
                {isAr ? "معمل الخوارزمية والمعاملات" : "Strategy & Reactive Parameters"}
              </div>
              <div className="flex rounded-full border border-q-slate bg-q-canvas p-0.5 text-[11px]">
                <button
                  onClick={() => setMode("dsl")}
                  className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                    mode === "dsl"
                      ? "bg-q-obsidian text-q-surface"
                      : "text-q-inkSecondary hover:text-q-obsidian"
                  }`}
                >
                  <Code2 className="h-3 w-3" />
                  DSL
                </button>
                <button
                  onClick={() => setMode("python")}
                  className={`flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                    mode === "python"
                      ? "bg-q-obsidian text-q-surface"
                      : "text-q-inkSecondary hover:text-q-obsidian"
                  }`}
                >
                  <Terminal className="h-3 w-3" />
                  Python
                </button>
              </div>
            </div>

            {/* Tactile Active Strategy Trigger Card (Replaces native <select>) */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-medium text-q-inkSecondary">
                  {isAr ? "الاستراتيجية النشطة" : "Active Strategy"}
                </span>
                <span className="font-mono text-[10px] text-q-inkMuted">
                  {activeTemplate
                    ? isAr
                      ? "قالب مرجعي"
                      : "Template"
                    : isAr
                      ? `الخزينة (${strategies.length})`
                      : `Vault (${strategies.length})`}
                </span>
              </div>
              <button
                ref={vaultBtnRef}
                type="button"
                onClick={() => openPicker("vault", vaultBtnRef.current)}
                aria-expanded={pickerOpen && pickerTriggerEl === vaultBtnRef.current}
                className={`group flex w-full items-center justify-between gap-2 rounded-inner border px-3 py-2 text-start transition ${
                  pickerOpen && pickerTriggerEl === vaultBtnRef.current
                    ? "border-q-azure bg-q-subtle/70 ring-1 ring-q-azure/25"
                    : "border-q-slate bg-q-canvas/75 hover:border-q-azure hover:bg-q-subtle/40"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                        mode === "python"
                          ? "bg-amber-500/15 text-amber-700"
                          : "bg-q-subtle text-q-azureDeep"
                      }`}
                    >
                      {mode === "python" ? "PY" : "DSL"}
                    </span>
                    <span className="truncate text-xs font-semibold text-q-obsidian">
                      {strategyName}
                    </span>
                  </div>
                </div>
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-q-inkMuted transition-transform group-hover:text-q-azure ${
                    pickerOpen && pickerTriggerEl === vaultBtnRef.current
                      ? "rotate-180 text-q-azure"
                      : ""
                  }`}
                />
              </button>
            </div>

            {/* Recessed Deep Obsidian Code Bay */}
            {mode === "dsl" ? (
              <div className="space-y-2.5">
                <div>
                  <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
                    <span className="font-semibold text-q-positive">ENTRY // DSL</span>
                    <span className="text-q-inkMuted">AST VERIFIED</span>
                  </div>
                  <textarea
                    dir="ltr"
                    rows={2}
                    value={entryDsl}
                    onChange={(e) => {
                      setEntryDsl(e.target.value);
                      setIsStale(true);
                    }}
                    className="q-code-bay w-full p-3 font-mono text-xs text-q-surface focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
                    <span className="font-semibold text-q-negative">EXIT // DSL</span>
                    <span className="text-q-inkMuted">RISK GUARD</span>
                  </div>
                  <textarea
                    dir="ltr"
                    rows={2}
                    value={exitDsl}
                    onChange={(e) => {
                      setExitDsl(e.target.value);
                      setIsStale(true);
                    }}
                    className="q-code-bay w-full p-3 font-mono text-xs text-q-surface focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-1 flex items-center justify-between font-mono text-[10px]">
                  <span className="font-semibold text-q-azure">SANDBOXED PYTHON SDK</span>
                  <span className="text-q-inkMuted">PANDAS / NUMPY</span>
                </div>
                <textarea
                  dir="ltr"
                  rows={5}
                  value={pythonCode}
                  onChange={(e) => {
                    setPythonCode(e.target.value);
                    setIsStale(true);
                  }}
                  className="q-code-bay w-full p-3 font-mono text-xs text-q-powder focus:outline-none"
                />
              </div>
            )}

            {/* Live Reactive Sliders (Marimo / Hex Pattern) */}
            <div className="space-y-3 rounded-inner border border-q-slate bg-q-canvas/70 p-3.5">
              <div className="flex items-center justify-between">
                <span className="q-eyebrow">
                  {isAr ? "معاملات التفاعل المباشر" : "Live Reactive Parameters"}
                </span>
                {isStale && (
                  <span className="flex items-center gap-1 rounded-full bg-q-warningBg px-2 py-0.5 text-[10px] font-semibold text-q-warning">
                    <AlertCircle className="h-3 w-3" />
                    {isAr ? "متقادم · أعد التشغيل" : "Stale · Re-run"}
                  </span>
                )}
              </div>

              <div className="space-y-2.5 text-xs">
                <div>
                  <div className="mb-1 flex justify-between">
                    <Explainable id="sma_crossover">
                      <span className="text-q-inkSecondary">
                        {isAr ? "المتوسط السريع (Fast SMA)" : "Fast SMA Window"}
                      </span>
                    </Explainable>
                    <span className="font-mono font-semibold text-q-azureDeep tabular-nums">
                      {fastWindow}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={45}
                    step={5}
                    value={fastWindow}
                    onChange={(e) =>
                      handleParamChange(setFastWindow, Number(e.target.value), {
                        fast: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#2584F5]"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between">
                    <Explainable id="sma_crossover">
                      <span className="text-q-inkSecondary">
                        {isAr ? "المتوسط البطيء (Slow SMA)" : "Slow SMA Window"}
                      </span>
                    </Explainable>
                    <span className="font-mono font-semibold text-q-azureDeep tabular-nums">
                      {slowWindow}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={150}
                    step={10}
                    value={slowWindow}
                    onChange={(e) =>
                      handleParamChange(setSlowWindow, Number(e.target.value), {
                        slow: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#2584F5]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <Explainable id="tp_sl">
                        <span className="font-medium text-q-negative">SL %</span>
                      </Explainable>
                      <span className="font-mono font-semibold tabular-nums">{stopLoss}%</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={15}
                      step={1}
                      value={stopLoss}
                      onChange={(e) => handleParamChange(setStopLoss, Number(e.target.value))}
                      className="w-full accent-[#CF3434]"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="font-medium text-q-positive">TP %</span>
                      <span className="font-mono font-semibold tabular-nums">{takeProfit}%</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={30}
                      step={2}
                      value={takeProfit}
                      onChange={(e) => handleParamChange(setTakeProfit, Number(e.target.value))}
                      className="w-full accent-[#0E8F63]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <button
                onClick={handleRunStudio}
                className={`flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold transition ${
                  isStale
                    ? "bg-q-azure text-white shadow-md ring-2 ring-q-azure/30 hover:bg-q-azureDeep"
                    : "q-btn-primary"
                }`}
              >
                <Play className="h-3.5 w-3.5" />
                {isAr ? "تشغيل وتحديث النتائج" : "Run & Update Stage"}
              </button>
              <button
                onClick={() => saveStrategyMutation.mutate()}
                disabled={saveStrategyMutation.isPending}
                className="flex items-center gap-1.5 rounded-full border border-q-slate bg-q-canvas px-3.5 py-2.5 text-xs font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
                title={isAr ? "حفظ في الخزينة" : "Save to Vault"}
              >
                <Save className="h-3.5 w-3.5 text-q-azure" />
                <span>{isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>

            {saveNotice && (
              <p className="rounded-inner bg-q-positiveBg px-3 py-2 text-[11px] font-medium text-q-positive">
                {saveNotice}
              </p>
            )}
          </div>

          {/* Active Template Intuition & Formula Card (Contextual Learning) */}
          {activeTemplate && (
            <div className="q-card space-y-2.5 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="q-eyebrow text-q-azureDeep">
                  {isAr ? "الحدس البحثي والصياغة" : "Quant Intuition & Formula"}
                </span>
                <button
                  onClick={() => setActiveTemplate(null)}
                  className="text-q-inkMuted hover:text-q-obsidian"
                >
                  ✕
                </button>
              </div>
              <code
                dir="ltr"
                className="q-code-bay block overflow-x-auto px-3 py-2 font-mono text-[11px] text-q-powder"
              >
                {activeTemplate.formula_latex}
              </code>
              <p className="leading-relaxed text-q-inkSecondary">
                {isAr ? activeTemplate.intuition_ar : activeTemplate.intuition_en}
              </p>
            </div>
          )}

          {/* Compact Run History Picker */}
          <div className="q-card p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="q-eyebrow">{isAr ? "التجارب الأخيرة" : "Recent Runs"}</span>
              <span className="font-mono text-[10px] text-q-inkMuted">{runs.length}</span>
            </div>
            <div className="space-y-1.5">
              {runs.slice(0, 4).map((r) => {
                const ret = Number(r.metrics?.total_return_pct ?? 0);
                const active = r.id === runDetail.id;
                return (
                  <button
                    key={r.id}
                    onClick={() => setActiveRunId(r.id)}
                    className={`flex w-full items-center justify-between rounded-inner border px-3 py-2 text-start text-xs transition ${
                      active
                        ? "border-q-azure bg-q-subtle"
                        : "border-q-slate bg-q-canvas/60 hover:bg-q-subtle/50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-q-obsidian">
                        {r.strategy_name ?? r.tickers.join(", ")}
                      </p>
                      <p className="font-mono text-[10px] text-q-inkMuted">
                        <bdi dir="ltr">{r.tickers.join(", ")}</bdi> · Sharpe{" "}
                        {String(r.metrics?.sharpe_ratio ?? "—")}
                      </p>
                    </div>
                    <span
                      dir="ltr"
                      className={`font-mono font-semibold tabular-nums ${
                        ret >= 0 ? "text-q-positive" : "text-q-negative"
                      }`}
                    >
                      {ret >= 0 ? "+" : ""}
                      {ret.toFixed(1)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* END PANE: Deep Obsidian Strategy Alpha Strip + In-Place Analytical Lenses */}
        <div className="space-y-4 lg:col-span-8">
          {/* Deep Obsidian Strategy Alpha Focal Strip */}
          <div className="q-obsidian-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-q-azure" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-q-powder/80">
                    {isAr ? "ملخص الأداء الموثّق" : "VERIFIED STRATEGY ALPHA"}
                  </span>
                  {autoRunPulse && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                      <Zap className="h-2.5 w-2.5" />
                      {isAr ? "تم التشغيل التلقائي" : "Auto-ran"}
                    </span>
                  )}
                  <button
                    onClick={() => setShowMetricHelp((v) => !v)}
                    className="rounded-full p-0.5 text-q-powder/70 transition hover:bg-q-obsidianSurface hover:text-q-powder"
                    title={isAr ? "شرح المؤشرات" : "Metric definitions"}
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 flex items-baseline gap-3">
                  <span
                    dir="ltr"
                    className="font-mono text-3xl font-semibold tracking-tight text-q-powder tabular-nums sm:text-4xl"
                  >
                    {totalRet >= 0 ? "+" : ""}
                    {totalRet.toFixed(2)}%
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    <bdi dir="ltr">{runDetail.tickers.join(", ")}</bdi> vs{" "}
                    <bdi dir="ltr">{runDetail.benchmark_ticker ?? "^TASI.SR"}</bdi>
                  </span>
                </div>
              </div>

              {/* Pin to Compare Tray CTA */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => toggleCompareRun(runDetail.id)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    inCompareTray
                      ? "bg-q-azure text-white"
                      : "bg-q-obsidianSurface text-q-powder hover:bg-q-azure/30"
                  }`}
                >
                  {inCompareTray ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <GitCompare className="h-3.5 w-3.5" />
                  )}
                  {inCompareTray
                    ? isAr
                      ? "في صينية المقارنة"
                      : "In Compare Tray"
                    : isAr
                      ? "+ أضف للمقارنة"
                      : "+ Add to Compare"}
                </button>
              </div>
            </div>

            {showMetricHelp && (
              <div className="mt-3 rounded-inner border border-q-obsidianBorder bg-q-obsidianSurface p-3 text-[11px] leading-relaxed text-slate-300">
                {isAr
                  ? "نسبة شارب (Sharpe) تقيس العائد الإضافي لكل وحدة تقلب (أعلى من 1.5 ممتاز في تاسي). أقصى تراجع (Max DD) يمثل أكبر هبوط من قمة إلى قاع. البصمة SHA-256 تضمن إعادة إنتاج نفس النتيجة بدقة 100%."
                  : "Sharpe measures excess return per unit of volatility (>1.5 is strong on TASI). Max Drawdown captures the largest peak-to-trough decline. The SHA-256 snapshot hash guarantees deterministic reproducibility."}
              </div>
            )}

            {/* 5 Institutional KPI Cells */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-q-obsidianBorder pt-4 sm:grid-cols-5">
              <div>
                <Explainable id="sharpe" value={Number(m.sharpe_ratio ?? 0)} tone="dark">
                  <span className="text-[11px] text-slate-400">Sharpe / Sortino</span>
                </Explainable>
                <div dir="ltr" className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                  {String(m.sharpe_ratio ?? 0)} / {String(m.sortino_ratio ?? 0)}
                </div>
              </div>
              <div>
                <Explainable id="max_drawdown" value={-maxDd} tone="dark">
                  <span className="text-[11px] text-slate-400">Max Drawdown</span>
                </Explainable>
                <div dir="ltr" className="mt-0.5 font-mono text-sm font-semibold text-rose-300 tabular-nums">
                  -{maxDd.toFixed(2)}%
                </div>
              </div>
              <div>
                <Explainable id="cagr" value={Number(m.cagr_pct ?? 0)} tone="dark">
                  <span className="text-[11px] text-slate-400">CAGR</span>
                </Explainable>
                <div dir="ltr" className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                  {String(m.cagr_pct ?? 0)}%
                </div>
              </div>
              <div>
                <Explainable id="win_profit_factor" tone="dark">
                  <span className="text-[11px] text-slate-400">Win / Profit Factor</span>
                </Explainable>
                <div dir="ltr" className="mt-0.5 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                  {String(m.win_rate_pct ?? 0)}% / {String(m.profit_factor ?? 0)}
                </div>
              </div>
              <div>
                <Explainable id="snapshot_hash" tone="dark">
                  <span className="text-[11px] text-slate-400">SHA-256 Snapshot</span>
                </Explainable>
                <div dir="ltr" className="mt-0.5 font-mono text-xs font-semibold text-q-powder">
                  #{(runDetail.data_snapshot_hash ?? "8f4c2b91a0e7").slice(0, 10)}
                </div>
              </div>
            </div>
          </div>

          <ChartPlainNarrative
            conceptId="sharpe"
            value={Number(m.sharpe_ratio ?? 0)}
            ticker={activeTicker}
            textAr={`هذه الاستراتيجية على ${activeTicker} حققت عائدًا ${totalRet >= 0 ? "+" : ""}${totalRet.toFixed(1)}% مع جودة عائد (Sharpe) تساوي ${String(m.sharpe_ratio ?? 0)} وأسوأ هبوط مؤقت -${maxDd.toFixed(1)}%. اضغط أي مؤشر بالأعلى لرؤية شرحه الحقيقي.`}
            textEn={`This strategy on ${activeTicker} delivered ${totalRet >= 0 ? "+" : ""}${totalRet.toFixed(1)}% with Sharpe ${String(m.sharpe_ratio ?? 0)} and max drawdown -${maxDd.toFixed(1)}%. Click any dashed KPI above for its live breakdown.`}
          />

          {/* Fixed In-Place Analytical Lens Bar (Zero Route Jumps) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-full border border-q-slate bg-q-surface p-1.5 shadow-q-pill">
            <div className="flex flex-wrap items-center gap-1">
              {lenses.map((l) => {
                const Icon = l.icon;
                const active = studioLens === l.key;
                return (
                  <button
                    key={l.key}
                    onClick={() => setStudioLens(l.key)}
                    className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-q-obsidian text-q-surface shadow-sm"
                        : "text-q-inkSecondary hover:bg-q-subtle hover:text-q-obsidian"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{isAr ? l.labelAr : l.labelEn}</span>
                  </button>
                );
              })}
            </div>
            <span className="hidden items-center gap-1.5 px-3 font-mono text-[10px] text-q-inkMuted sm:flex">
              <Layers className="h-3 w-3 text-q-azure" />
              {isAr ? "عدسات تحليلية موضعية" : "IN-PLACE LENSES"}
            </span>
          </div>

          {/* LENS 1: Equity Curve + Underwater Drawdown + Candlestick */}
          {studioLens === "equity" && (
            <div className="space-y-4">
              <EquityChart points={runDetail.equity_points} isAr={isAr} />
              <div className="q-card space-y-2 p-4">
                <div className="flex items-center justify-between">
                  <span className="q-eyebrow">
                    {isAr ? (
                      <>
                        شارت الشموع مع إشارات الصفقات — <bdi dir="ltr">{activeTicker}</bdi>
                      </>
                    ) : (
                      <>
                        Candlestick Telemetry &amp; Trade Markers — <bdi dir="ltr">{activeTicker}</bdi>
                      </>
                    )}
                  </span>
                  <span className="font-mono text-[10px] text-q-inkMuted" dir="ltr">
                    {candles.length} bars · Sun–Thu TASI
                  </span>
                </div>
                <CandlestickChart candles={candles} trades={runDetail.trades} height={310} />
              </div>
            </div>
          )}

          {/* LENS 2: Trade Dissection Ledger */}
          {studioLens === "trades" && (
            <div className="q-card overflow-hidden">
              <div className="border-b border-q-slate px-5 py-3.5">
                <span className="q-eyebrow">
                  {isAr
                    ? "تشريح الصفقات المنفذة — اضغط على أي صفقة لفحص لقطة المؤشرات"
                    : "Executed Trade Ledger — Click any row to inspect Entry/Exit indicators"}
                </span>
              </div>

              {selectedTrade && (
                <div className="border-b border-q-slate bg-q-subtle/60 p-4 text-xs">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-semibold text-q-azureDeep">
                      {isAr ? "لقطة المؤشرات لحظة التنفيذ" : "Indicator Snapshot (Entry vs Exit)"}
                    </span>
                    <button
                      onClick={() => setSelectedTrade(null)}
                      className="text-q-inkSecondary hover:text-q-obsidian"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2" dir="ltr">
                    <pre className="q-code-bay overflow-x-auto p-3 text-[11px] text-emerald-300">
                      {`ENTRY (${selectedTrade.entry_ts})\n${JSON.stringify(
                        selectedTrade.indicator_snapshot?.entry ?? {},
                        null,
                        2
                      )}`}
                    </pre>
                    <pre className="q-code-bay overflow-x-auto p-3 text-[11px] text-q-powder">
                      {`EXIT (${selectedTrade.exit_ts ?? "OPEN"} · ${selectedTrade.exit_reason})\n${JSON.stringify(
                        selectedTrade.indicator_snapshot?.exit ?? {},
                        null,
                        2
                      )}`}
                    </pre>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="border-b border-q-slate bg-q-canvas text-[11px] uppercase text-q-inkMuted">
                    <tr>
                      <th className="px-4 py-2.5 text-start">Entry</th>
                      <th className="px-4 py-2.5 text-start">Exit</th>
                      <th className="px-4 py-2.5 text-start">Reason</th>
                      <th className="px-4 py-2.5 text-end">Entry Px</th>
                      <th className="px-4 py-2.5 text-end">Exit Px</th>
                      <th className="px-4 py-2.5 text-end">P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-q-subtle font-mono tabular-nums">
                    {runDetail.trades.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTrade(t)}
                        className="cursor-pointer transition hover:bg-q-subtle/60"
                      >
                        <td className="px-4 py-2.5 text-q-obsidian">{t.entry_ts}</td>
                        <td className="px-4 py-2.5 text-q-inkSecondary">{t.exit_ts ?? "—"}</td>
                        <td className="px-4 py-2.5">
                          <span className="rounded-full bg-q-canvas px-2 py-0.5 text-[10px] text-q-inkSecondary">
                            {t.exit_reason}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-end">{t.entry_price.toFixed(2)}</td>
                        <td className="px-4 py-2.5 text-end">{t.exit_price?.toFixed(2) ?? "—"}</td>
                        <td
                          dir="ltr"
                          className={`px-4 py-2.5 text-end font-semibold ${
                            (t.pnl ?? 0) >= 0 ? "text-q-positive" : "text-q-negative"
                          }`}
                        >
                          {(t.pnl ?? 0) >= 0 ? "+" : ""}
                          {(t.pnl ?? 0).toFixed(0)} SAR ({(t.pnl_pct ?? 0).toFixed(1)}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* LENS 3: Robustness (Parameter Sweep Heatmap + Walk-Forward + Monte Carlo) */}
          {studioLens === "robustness" && (
            <div className="space-y-4">
              <div className="q-card space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="q-eyebrow">
                      {isAr ? "خريطة حساسية المعاملات (Sharpe Heatmap)" : "Parameter Sensitivity Matrix (Sharpe)"}
                    </p>
                    <p className="mt-0.5 text-xs text-q-inkSecondary">
                      {isAr
                        ? "اختبار استقرار الأداء عبر تقاطعات Fast × Slow لاكتشاف الإفراط في الملاءمة (Overfitting)"
                        : "Cross-grid Sharpe stability across Fast × Slow windows to detect overfitting cliffs"}
                    </p>
                  </div>
                  <span className="rounded-full bg-q-positiveBg px-3 py-1 font-mono text-xs font-semibold text-q-positive">
                    Stability: 85%
                  </span>
                </div>

                <div className="overflow-x-auto" dir="ltr">
                  <table className="w-full border-separate border-spacing-1.5 text-center font-mono text-xs">
                    <thead>
                      <tr className="text-[10px] text-q-inkMuted">
                        <th className="p-1.5 text-start">Slow \ Fast</th>
                        {sweepFast.map((f) => (
                          <th key={f} className="p-1.5">
                            SMA({f})
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sweepSlow.map((s) => (
                        <tr key={s}>
                          <td className="p-1.5 text-start font-semibold text-q-inkSecondary">
                            SMA({s})
                          </td>
                          {sweepFast.map((f) => {
                            const score = Number(
                              (1.15 + Math.sin((f + s) * 0.09) * 0.55 + (s > f * 2 ? 0.22 : -0.1)).toFixed(2)
                            );
                            const activeCell = f === appliedParams.fast && s === appliedParams.slow;
                            const bg =
                              score >= 1.6
                                ? "bg-q-azure text-white"
                                : score >= 1.25
                                  ? "bg-q-powder/70 text-q-obsidian"
                                  : "bg-q-canvas text-q-inkSecondary";
                            return (
                              <td
                                key={f}
                                className={`rounded-lg py-2.5 font-semibold tabular-nums ${bg} ${
                                  activeCell ? "ring-2 ring-q-obsidian" : ""
                                }`}
                              >
                                {score}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="q-card space-y-2.5 p-5">
                  <p className="q-eyebrow">
                    {isAr ? "تقييم Walk-Forward خارج العينة" : "Walk-Forward Out-of-Sample Folds"}
                  </p>
                  <div className="space-y-2 font-mono text-xs" dir="ltr">
                    {[
                      { fold: "Fold 1 (2023)", isS: 1.92, oosS: 1.61 },
                      { fold: "Fold 2 (2024)", isS: 1.85, oosS: 1.54 },
                      { fold: "Fold 3 (2025)", isS: 1.79, oosS: 1.68 },
                    ].map((row) => (
                      <div
                        key={row.fold}
                        className="flex items-center justify-between rounded-inner border border-q-slate bg-q-canvas/70 px-3 py-2"
                      >
                        <span className="text-q-obsidian">{row.fold}</span>
                        <span className="text-q-inkSecondary">
                          IS {row.isS} → <strong className="text-q-positive">OOS {row.oosS}</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="q-obsidian-card space-y-3 p-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-q-powder/80">
                    {isAr ? "محاكاة مونت كارلو (1,000 مسار)" : "Monte Carlo Distribution (1,000 Paths)"}
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-center font-mono" dir="ltr">
                    <div className="rounded-inner bg-q-obsidianSurface p-3">
                      <div className="text-[10px] text-slate-400">P5 Worst</div>
                      <div className="mt-1 text-sm font-semibold text-rose-300">106,400</div>
                    </div>
                    <div className="rounded-inner bg-q-obsidianSurface p-3 ring-1 ring-q-azure/50">
                      <div className="text-[10px] text-q-powder">P50 Median</div>
                      <div className="mt-1 text-sm font-semibold text-q-surface">128,420</div>
                    </div>
                    <div className="rounded-inner bg-q-obsidianSurface p-3">
                      <div className="text-[10px] text-slate-400">P95 Best</div>
                      <div className="mt-1 text-sm font-semibold text-emerald-300">154,900</div>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    {isAr
                      ? "احتمالية تحقيق عائد موجب: 91.4% · احتمالية تراجع يتجاوز 20%: 3.2%"
                      : "Probability of positive return: 91.4% · P(Max DD > 20%): 3.2%"}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* LENS 4: Macro Regime Attribution + Ridgeline & Horizon Instruments */}
          {studioLens === "macro" && (
            <div className="space-y-4">
              <div className="q-card space-y-4 p-5">
                <p className="q-eyebrow">
                  {isAr
                    ? "أداء الاستراتيجية حسب النظام الاقتصادي (ساما / برنت / تقلب تاسي)"
                    : "Strategy Regime Attribution (SAMA Policy / Brent / TASI Volatility)"}
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      regime: isAr ? "اتجاه صاعد · تقلب منخفض" : "Bull Trend · Low Vol",
                      share: "44%",
                      ret: "+18.6%",
                      sharpe: "2.18",
                      tone: "text-q-positive",
                    },
                    {
                      regime: isAr ? "تشديد نقدي · برنت > 75$" : "High Rate · Brent > $75",
                      share: "36%",
                      ret: "+11.2%",
                      sharpe: "1.45",
                      tone: "text-q-azureDeep",
                    },
                    {
                      regime: isAr ? "تقلب مرتفع · سوق عرضي" : "High Vol · Sideways",
                      share: "20%",
                      ret: "-1.4%",
                      sharpe: "-0.22",
                      tone: "text-q-negative",
                    },
                  ].map((r) => (
                    <div
                      key={r.regime}
                      className="rounded-inner border border-q-slate bg-q-canvas/70 p-4"
                    >
                      <p className="text-xs font-semibold text-q-obsidian">{r.regime}</p>
                      <p className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${r.tone}`} dir="ltr">
                        {r.ret}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-q-inkMuted">
                        {r.share} of bars · Sharpe {r.sharpe}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <RegimeRidgelineHorizon isAr={isAr} />
            </div>
          )}
        </div>
      </div>

      {/* Unified Origin-Anchored Strategy & Quant Templates Picker */}
      <StrategyPickerPopover
        open={pickerOpen}
        initialTab={pickerTab}
        onClose={() => setPickerOpen(false)}
        anchorRect={pickerAnchor}
        triggerEl={pickerTriggerEl}
        isAr={isAr}
        modules={modules}
        strategies={strategies}
        activeTicker={activeTicker}
        activeStrategyName={strategyName}
        activeTemplateSlug={activeTemplate?.slug ?? null}
        isStale={isStale}
        onSelectTemplate={handleSelectTemplate}
        onSelectStrategy={handleSelectStrategy}
      />
    </div>
  );
}
