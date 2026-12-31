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
import {
  api,
  type LearningModule,
  type LearningPlaygroundResponse,
} from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";

function difficultyBadge(diff: string): string {
  if (diff === "beginner") return "border-emerald-500/40 bg-emerald-500/10 text-emerald-300";
  if (diff === "intermediate") return "border-amber-500/40 bg-amber-500/10 text-amber-300";
  return "border-sky-500/40 bg-sky-500/10 text-sky-300";
}

export function LearningTrack() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();

  const { data: modules = [] } = useQuery({
    queryKey: ["learning-modules"],
    queryFn: api.listLearningModules,
  });

  const [selectedSlug, setSelectedSlug] = useState<string>("dual-sma-crossover");
  const activeMod: LearningModule | undefined =
    modules.find((m) => m.slug === selectedSlug) ?? modules[0];

  const [ticker, setTicker] = useState("2222.SR");
  const [startDate, setStartDate] = useState("2022-01-01");
  const [endDate, setEndDate] = useState("2025-12-31");
  const [params, setParams] = useState<Record<string, number>>({});
  const [result, setResult] = useState<LearningPlaygroundResponse | null>(null);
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
    mutationFn: () => {
      if (!activeMod) throw new Error("No module selected");
      return api.runLearningPlayground({
        slug: activeMod.slug,
        ticker,
        start_date: startDate,
        end_date: endDate,
        params,
        auto_sync_data: true,
      });
    },
    onSuccess: (d) => {
      setResult(d);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const cloneMutation = useMutation({
    mutationFn: () => {
      if (!activeMod) throw new Error("No module selected");
      return api.cloneLearningModule(activeMod.slug, { params });
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["strategies"] });
      setClonedNotice(res.name);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Left: 8 Canonical Modules */}
      <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
          <BookOpen className="h-4 w-4 text-accent" />
          {isAr ? `المسار التعليمي (${modules.length} استراتيجيات)` : `Quant Curriculum (${modules.length} Modules)`}
        </div>
        <div className="space-y-2">
          {modules.map((m) => {
            const active = activeMod?.slug === m.slug;
            return (
              <button
                key={m.slug}
                onClick={() => setSelectedSlug(m.slug)}
                className={`w-full rounded-lg border p-3 text-start transition ${
                  active
                    ? "border-accent bg-accent/10"
                    : "border-border bg-bg hover:border-slate-600"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100">
                    {isAr ? m.title_ar : m.title_en}
                  </span>
                  <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[9px] uppercase text-accent">
                    {m.mode}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 font-mono text-[9px] uppercase ${difficultyBadge(
                      m.difficulty
                    )}`}
                  >
                    {m.difficulty}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    {m.category} · {m.default_ticker}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Mathematical Intuition + Interactive Parameter Playground */}
      <div className="space-y-5 lg:col-span-2">
        {activeMod && (
          <>
            <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-100">
                    {isAr ? activeMod.title_ar : activeMod.title_en}
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    {isAr ? activeMod.summary_ar : activeMod.summary_en}
                  </p>
                </div>
                <button
                  onClick={() => cloneMutation.mutate()}
                  disabled={cloneMutation.isPending}
                  className="flex items-center gap-1.5 rounded-lg border border-accent/50 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent/20"
                >
                  <CopyPlus className="h-3.5 w-3.5" />
                  {isAr ? "نسخ إلى مختبر الخوارزميات" : "Clone to Strategy Lab"}
                </button>
              </div>

              {clonedNotice && (
                <div className="flex items-center gap-2 rounded-lg border border-profit/40 bg-profit/10 p-2.5 text-xs text-profit">
                  <CheckCircle2 className="h-4 w-4" />
                  {isAr
                    ? `تم حفظ "${clonedNotice}" في مختبر الخوارزميات.`
                    : `Cloned "${clonedNotice}" into Strategy Lab (v1).`}
                </div>
              )}

              {/* Mathematical Formulation */}
              <div className="rounded-lg border border-border bg-bg p-3">
                <p className="mb-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  {isAr ? "الصياغة الرياضية" : "Mathematical Formulation"}
                </p>
                <code dir="ltr" className="block overflow-x-auto font-mono text-xs text-accent">
                  {activeMod.formula_latex}
                </code>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-border bg-bg p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-profit">
                    <Lightbulb className="h-3.5 w-3.5" />
                    {isAr ? "الحدس المالي والاقتصادي" : "Economic & Quant Intuition"}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {isAr ? activeMod.intuition_ar : activeMod.intuition_en}
                  </p>
                </div>

                <div className="rounded-lg border border-border bg-bg p-3.5">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {isAr ? "مخاطر شائعة ونقاط ضعف" : "Known Pitfalls & Failure Modes"}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {isAr ? activeMod.pitfalls_ar : activeMod.pitfalls_en}
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive Parameter Playground */}
            <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Sliders className="h-4 w-4 text-accent" />
                  {isAr ? "ساحة تجربة المعاملات التفاعلية" : "Interactive Parameter Playground"}
                </div>
                <button
                  onClick={() => runMutation.mutate()}
                  disabled={runMutation.isPending}
                  className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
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
                  <label className="mb-1 block text-[11px] text-slate-400">Ticker</label>
                  <input
                    dir="ltr"
                    value={ticker}
                    onChange={(e) => setTicker(e.target.value)}
                    className="w-full rounded-lg border border-border bg-bg px-3 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">Start</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-border bg-bg px-3 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-slate-400">End</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-border bg-bg px-3 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Parameter Sliders */}
              <div className="grid gap-4 sm:grid-cols-2">
                {activeMod.params.map((p) => {
                  const val = params[p.name] ?? p.default;
                  return (
                    <div key={p.name} className="rounded-lg border border-border bg-bg p-3">
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-slate-300">
                          {isAr ? p.label_ar : p.label_en}
                        </span>
                        <span className="font-mono font-bold text-accent">{val}</span>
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
                        className="w-full accent-sky-400"
                      />
                    </div>
                  );
                })}
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-loss/40 bg-loss/10 p-3 text-xs text-loss">
                  {errorMsg}
                </div>
              )}

              {result && (
                <div className="space-y-4 pt-2">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                      {
                        lbl: "Return",
                        val: `${result.metrics.total_return_pct ?? 0}%`,
                        cls: Number(result.metrics.total_return_pct ?? 0) >= 0 ? "text-profit" : "text-loss",
                      },
                      { lbl: "Sharpe", val: String(result.metrics.sharpe_ratio ?? 0), cls: "text-accent" },
                      { lbl: "Max DD", val: `-${result.metrics.max_drawdown_pct ?? 0}%`, cls: "text-loss" },
                      { lbl: "Win Rate", val: `${result.metrics.win_rate_pct ?? 0}%`, cls: "text-slate-100" },
                      { lbl: "Trades", val: String(result.num_trades), cls: "text-slate-100" },
                    ].map((k) => (
                      <div key={k.lbl} className="rounded-lg border border-border bg-bg p-2.5 text-center">
                        <p className="text-[10px] uppercase text-slate-400">{k.lbl}</p>
                        <p className={`mt-1 font-mono text-sm font-bold ${k.cls}`}>{k.val}</p>
                      </div>
                    ))}
                  </div>

                  <div className="h-64 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={result.equity_curve}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                        <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 10 }} minTickGap={30} />
                        <YAxis stroke="#64748b" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "#0f172a",
                            borderColor: "#334155",
                            fontSize: "11px",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="equity"
                          stroke="#10b981"
                          fill="#10b981"
                          fillOpacity={0.15}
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
  );
}
