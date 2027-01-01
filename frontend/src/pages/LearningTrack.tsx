import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CopyPlus,
  Lightbulb,
  Play,
  Sliders,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, type LearningModule, type LearningPlaygroundResponse } from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  FALLBACK_LEARNING_MODULES,
  simulateLocalLearningPlayground,
} from "@/data/learningFallback";

function difficultyBadge(diff: string): string {
  if (diff === "beginner") return "bg-q-positiveBg text-q-positive";
  if (diff === "intermediate") return "bg-q-subtle text-q-azureDeep";
  return "bg-q-obsidian text-q-powder";
}

export function LearningTrack() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const { setActiveMode, setActiveTicker, setLearningModalOpen } = useWorkspace();
  const qc = useQueryClient();

  const { data: apiModules } = useQuery({
    queryKey: ["learning-modules"],
    queryFn: api.listLearningModules,
    retry: false,
  });
  const isOfflineDemo = !apiModules || apiModules.length === 0;
  const modules = isOfflineDemo ? FALLBACK_LEARNING_MODULES : apiModules;

  const [selectedSlug, setSelectedSlug] = useState<string>("dual-sma-crossover");
  const activeMod: LearningModule | undefined =
    modules.find((m) => m.slug === selectedSlug) ?? modules[0];

  const [ticker, setTicker] = useState("2222.SR");
  const [startDate, setStartDate] = useState("2022-01-01");
  const [endDate, setEndDate] = useState("2025-12-31");
  const [params, setParams] = useState<Record<string, number>>({});
  const [result, setResult] = useState<LearningPlaygroundResponse | null>(null);
  const [resultSource, setResultSource] = useState<"live" | "local">("live");
  const [clonedNotice, setClonedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeMod) return;
    const defaults: Record<string, number> = {};
    for (const p of activeMod.params) {
      defaults[p.name] = p.default;
    }
    setParams(defaults);
    setTicker(activeMod.default_ticker);
    setResult(null);
    setClonedNotice(null);
    setErrorMsg(null);
  }, [activeMod?.slug]);

  const runMutation = useMutation({
    mutationFn: async (): Promise<{ data: LearningPlaygroundResponse; source: "live" | "local" }> => {
      if (!activeMod) throw new Error("No module selected");
      try {
        const live = await api.runLearningPlayground({
          slug: activeMod.slug,
          ticker,
          start_date: startDate,
          end_date: endDate,
          params,
          auto_sync_data: true,
        });
        return { data: live, source: "live" };
      } catch {
        return {
          data: simulateLocalLearningPlayground(activeMod, ticker, startDate, endDate, params),
          source: "local",
        };
      }
    },
    onSuccess: ({ data, source }) => {
      setResult(data);
      setResultSource(source);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const cloneMutation = useMutation({
    mutationFn: async () => {
      if (!activeMod) throw new Error("No module selected");
      try {
        return await api.cloneLearningModule(activeMod.slug, { params });
      } catch {
        setActiveTicker(ticker);
        setActiveMode("studio");
        setLearningModalOpen(false);
        return {
          strategy_id: "local",
          strategy_version_id: "local",
          name: isAr ? activeMod.title_ar : activeMod.title_en,
          mode: activeMod.mode,
        };
      }
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["strategies"] });
      setClonedNotice(res.name);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="q-eyebrow">
          {isAr ? "08 // المسار البحثي والتعليمي الكمّي" : "08 // Quantitative Research Curriculum"}
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-q-obsidian">
          {isAr
            ? "ثماني استراتيجيات كمّية أساسية مع مختبر تفاعلي"
            : "Eight Canonical Quant Strategies & Live Parameter Lab"}
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Numbered Editorial Index (01..08) */}
        <div className="q-card h-fit p-5 lg:col-span-4">
          <div className="q-eyebrow mb-4 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-q-azure" />
            {isAr
              ? `المنهج البحثي (${modules.length})`
              : `Curriculum Index (${modules.length})`}
          </div>
          <div className="divide-y divide-q-subtle">
            {modules.map((m, idx) => {
              const active = activeMod?.slug === m.slug;
              return (
                <button
                  key={m.slug}
                  onClick={() => setSelectedSlug(m.slug)}
                  className={`flex w-full items-start gap-3 px-3 py-3.5 text-start transition first:pt-2 ${
                    active
                      ? "rounded-inner bg-q-subtle"
                      : "hover:rounded-inner hover:bg-q-canvas/70"
                  }`}
                >
                  <span
                    className={`mt-0.5 font-mono text-[11px] font-semibold ${
                      active ? "text-q-azure" : "text-q-inkMuted"
                    }`}
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          active ? "text-q-azureDeep" : "text-q-obsidian"
                        }`}
                      >
                        {isAr ? m.title_ar : m.title_en}
                      </span>
                      <span className="rounded-full bg-q-canvas px-2 py-0.5 font-mono text-[9px] uppercase text-q-inkSecondary">
                        {m.mode}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-medium uppercase ${difficultyBadge(
                          m.difficulty
                        )}`}
                      >
                        {m.difficulty}
                      </span>
                      <span dir="ltr" className="inline-block font-mono text-[10px] text-q-inkMuted">
                        {m.default_ticker}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Mathematical Intuition + Interactive Parameter Playground */}
        <div className="space-y-5 lg:col-span-8">
          {activeMod && (
            <>
              <div className="q-card space-y-5 p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-semibold text-q-obsidian">
                      {isAr ? activeMod.title_ar : activeMod.title_en}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-q-inkSecondary">
                      {isAr ? activeMod.summary_ar : activeMod.summary_en}
                    </p>
                  </div>
                  <button
                    onClick={() => cloneMutation.mutate()}
                    disabled={cloneMutation.isPending}
                    className="q-btn-obsidian flex items-center gap-1.5 px-3.5 py-2 text-xs"
                  >
                    <CopyPlus className="h-3.5 w-3.5 text-q-powder" />
                    {isAr ? "نسخ إلى مختبر الخوارزميات" : "Clone to Strategy Lab"}
                  </button>
                </div>

                {clonedNotice && (
                  <div className="flex items-center gap-2 rounded-inner border border-q-positive/30 bg-q-positiveBg p-3 text-xs font-medium text-q-positive">
                    <CheckCircle2 className="h-4 w-4" />
                    {isAr
                      ? `تم حفظ "${clonedNotice}" في مختبر الخوارزميات.`
                      : `Cloned "${clonedNotice}" into Strategy Lab (v1).`}
                  </div>
                )}

                {/* Deep Obsidian Mathematical Formulation Bay */}
                <div className="q-obsidian-card p-5">
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.08em] text-q-powder/80">
                    {isAr ? "الصياغة الرياضية" : "Mathematical Formulation"}
                  </p>
                  <code dir="ltr" className="block overflow-x-auto font-mono text-xs text-q-surface">
                    {activeMod.formula_latex}
                  </code>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-inner border border-q-slate bg-q-canvas/70 p-4">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-q-positive">
                      <Lightbulb className="h-3.5 w-3.5" />
                      {isAr ? "الحدس المالي والاقتصادي" : "Economic & Quant Intuition"}
                    </div>
                    <p className="text-xs leading-relaxed text-q-inkSecondary">
                      {isAr ? activeMod.intuition_ar : activeMod.intuition_en}
                    </p>
                  </div>

                  <div className="rounded-inner border border-q-slate bg-q-canvas/70 p-4">
                    <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-q-warning">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {isAr ? "مخاطر شائعة ونقاط ضعف" : "Known Pitfalls & Failure Modes"}
                    </div>
                    <p className="text-xs leading-relaxed text-q-inkSecondary">
                      {isAr ? activeMod.pitfalls_ar : activeMod.pitfalls_en}
                    </p>
                  </div>
                </div>
              </div>

              {/* Interactive Parameter Playground */}
              <div className="q-card space-y-5 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-q-obsidian">
                    <Sliders className="h-4 w-4 text-q-azure" />
                    {isAr ? "ساحة تجربة المعاملات التفاعلية" : "Interactive Parameter Playground"}
                  </div>
                  <button
                    onClick={() => runMutation.mutate()}
                    disabled={runMutation.isPending}
                    className="q-btn-primary flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {runMutation.isPending
                      ? isAr
                        ? "جاري المحاكاة..."
                        : "Simulating..."
                      : isAr
                        ? "تشغيل التجربة الفورية"
                        : "Run Live Playground"}
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="q-eyebrow mb-1 block">Ticker</label>
                    <input
                      dir="ltr"
                      value={ticker}
                      onChange={(e) => setTicker(e.target.value)}
                      className="q-input w-full font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="q-eyebrow mb-1 block">Start</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="q-input w-full font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="q-eyebrow mb-1 block">End</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="q-input w-full font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {activeMod.params.map((p) => {
                    const val = params[p.name] ?? p.default;
                    return (
                      <div
                        key={p.name}
                        className="rounded-inner border border-q-slate bg-q-canvas/70 p-3.5"
                      >
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="font-medium text-q-obsidian">
                            {isAr ? p.label_ar : p.label_en}
                          </span>
                          <span className="font-mono font-semibold text-q-azureDeep tabular-nums">
                            {val}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={p.min}
                          max={p.max}
                          step={p.step}
                          value={val}
                          onChange={(e) =>
                            setParams((prev) => ({ ...prev, [p.name]: Number(e.target.value) }))
                          }
                          className="w-full accent-[#2584F5]"
                        />
                      </div>
                    );
                  })}
                </div>

                {errorMsg && (
                  <div className="rounded-inner border border-q-negative/30 bg-q-negativeBg p-3 text-xs font-medium text-q-negative">
                    {errorMsg}
                  </div>
                )}

                {result && (
                  <div className="space-y-4 pt-2">
                    {resultSource === "local" && (
                      <div className="flex items-center justify-between rounded-inner border border-q-powder bg-q-subtle/75 px-3 py-2 text-[11px] text-q-obsidian">
                        <span>
                          {isAr
                            ? "محاكاة تفاعلية فورية (وضع العرض المحلي) — تتجاوب لحظيًا مع كل تغيير في المنزلقات."
                            : "Interactive local simulation (Demo Mode) — responds dynamically to every slider change."}
                        </span>
                        <span className="rounded-full bg-q-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep">
                          DEMO SIM
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      {[
                        {
                          lbl: "Return",
                          val: `${result.metrics.total_return_pct ?? 0}%`,
                          cls:
                            Number(result.metrics.total_return_pct ?? 0) >= 0
                              ? "text-q-positive"
                              : "text-q-negative",
                        },
                        {
                          lbl: "Sharpe",
                          val: String(result.metrics.sharpe_ratio ?? 0),
                          cls: "text-q-azureDeep",
                        },
                        {
                          lbl: "Max DD",
                          val: `-${Math.abs(Number(result.metrics.max_drawdown_pct ?? 0)).toFixed(2)}%`,
                          cls: "text-q-negative",
                        },
                        {
                          lbl: "Win Rate",
                          val: `${result.metrics.win_rate_pct ?? 0}%`,
                          cls: "text-q-obsidian",
                        },
                        {
                          lbl: "Trades",
                          val: String(result.num_trades),
                          cls: "text-q-obsidian",
                        },
                      ].map((k) => (
                        <div
                          key={k.lbl}
                          className="rounded-inner border border-q-slate bg-q-canvas/70 p-3 text-center"
                        >
                          <p className="text-[10px] font-semibold uppercase text-q-inkMuted">
                            {k.lbl}
                          </p>
                          <p className={`mt-1 font-mono text-sm font-bold tabular-nums ${k.cls}`}>
                            {k.val}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="h-64 w-full" dir="ltr">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={result.equity_curve}>
                          <defs>
                            <linearGradient id="qLearnGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#2584F5" stopOpacity={0.28} />
                              <stop offset="95%" stopColor="#2584F5" stopOpacity={0.0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                          <XAxis
                            dataKey="date"
                            tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                            minTickGap={30}
                          />
                          <YAxis
                            tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                            domain={["auto", "auto"]}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0B0F14",
                              border: "1px solid #233040",
                              borderRadius: "12px",
                              color: "#F4F9FF",
                              fontSize: "11px",
                            }}
                          />
                          <Area
                            type="monotone"
                            dataKey="equity"
                            stroke="#2584F5"
                            strokeWidth={2.2}
                            fill="url(#qLearnGrad)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
