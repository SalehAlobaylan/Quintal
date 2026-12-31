import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dice5, Grid3X3, Play, ShieldCheck } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  api,
  type MonteCarloResponse,
  type ParameterSweepResponse,
  type WalkForwardResponse,
} from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";

type SubTab = "sweep" | "walk_forward" | "monte_carlo";

function cellColor(sharpe: number): string {
  if (sharpe >= 1.2) return "bg-emerald-500/35 border-emerald-400/50 text-emerald-200";
  if (sharpe >= 0.5) return "bg-emerald-500/20 border-emerald-500/30 text-emerald-300";
  if (sharpe > 0) return "bg-amber-500/15 border-amber-500/30 text-amber-200";
  if (sharpe === 0) return "bg-slate-800/60 border-border text-slate-400";
  return "bg-rose-500/25 border-rose-500/40 text-rose-200";
}

export function RobustnessLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const [subTab, setSubTab] = useState<SubTab>("sweep");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: strategies = [] } = useQuery({
    queryKey: ["strategies"],
    queryFn: api.listStrategies,
  });
  const { data: runs = [] } = useQuery({
    queryKey: ["runs"],
    queryFn: api.listRuns,
  });

  // 1. Parameter Sweep state
  const [sweepTicker, setSweepTicker] = useState("2222.SR");
  const [sweepStart, setSweepStart] = useState("2022-01-01");
  const [sweepEnd, setSweepEnd] = useState("2025-12-31");
  const [entryTpl, setEntryTpl] = useState("EMA({fast}) > EMA({slow})");
  const [exitTpl, setExitTpl] = useState("EMA({fast}) < EMA({slow})");
  const [xName, setXName] = useState("fast");
  const [xVals, setXVals] = useState("5, 8, 12, 16, 20");
  const [yName, setYName] = useState("slow");
  const [yVals, setYVals] = useState("25, 35, 50, 65");
  const [sweepRes, setSweepRes] = useState<ParameterSweepResponse | null>(null);

  // 2. Walk-Forward state
  const dslStrategies = strategies.filter((s) => s.mode === "dsl" && s.latest_version);
  const [wfVersionId, setWfVersionId] = useState("");
  const [wfTicker, setWfTicker] = useState("2222.SR");
  const [wfStart, setWfStart] = useState("2021-01-01");
  const [wfEnd, setWfEnd] = useState("2025-12-31");
  const [wfFolds, setWfFolds] = useState(4);
  const [wfRatio, setWfRatio] = useState(0.7);
  const [wfRes, setWfRes] = useState<WalkForwardResponse | null>(null);

  // 3. Monte Carlo state
  const [mcRunId, setMcRunId] = useState("");
  const [mcIter, setMcIter] = useState(1000);
  const [mcSeed, setMcSeed] = useState(42);
  const [mcRes, setMcRes] = useState<MonteCarloResponse | null>(null);

  const parseNums = (s: string) =>
    s
      .split(",")
      .map((v) => Number(v.trim()))
      .filter((v) => !Number.isNaN(v));

  const sweepMutation = useMutation({
    mutationFn: () =>
      api.runParameterSweep({
        ticker: sweepTicker,
        start_date: sweepStart,
        end_date: sweepEnd,
        entry_template: entryTpl,
        exit_template: exitTpl,
        param_x_name: xName.trim(),
        param_x_values: parseNums(xVals),
        param_y_name: yName.trim() || null,
        param_y_values: yName.trim() ? parseNums(yVals) : null,
        auto_sync_data: true,
      }),
    onSuccess: (d) => {
      setSweepRes(d);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const wfMutation = useMutation({
    mutationFn: () =>
      api.runWalkForward({
        strategy_version_id: wfVersionId || dslStrategies[0]?.latest_version?.id || "",
        ticker: wfTicker,
        start_date: wfStart,
        end_date: wfEnd,
        num_folds: wfFolds,
        in_sample_ratio: wfRatio,
        auto_sync_data: true,
      }),
    onSuccess: (d) => {
      setWfRes(d);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const mcMutation = useMutation({
    mutationFn: () =>
      api.runMonteCarlo({
        run_id: mcRunId || runs[0]?.id || "",
        iterations: mcIter,
        seed: mcSeed,
      }),
    onSuccess: (d) => {
      setMcRes(d);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">
            {isAr ? "مختبر المتانة وكشف الإفراط في الملاءمة" : "Robustness & Overfitting Lab"}
          </h2>
          <p className="text-xs text-slate-400">
            {isAr
              ? "اختبر ثبات المعاملات عبر خرائط الحرارة، والتحقق المتدرج (Walk-Forward)، ومحاكاة مونت كارلو لمخاطر الذيل."
              : "Stress-test strategies with 2D parameter heatmaps, rolling Walk-Forward OOS folds, and deterministic Monte Carlo resampling."}
          </p>
        </div>

        <div className="flex rounded-lg border border-border bg-bg p-1">
          {[
            { k: "sweep" as SubTab, icon: Grid3X3, en: "Param Heatmap", ar: "خريطة المعاملات" },
            { k: "walk_forward" as SubTab, icon: ShieldCheck, en: "Walk-Forward", ar: "التحقق المتدرج" },
            { k: "monte_carlo" as SubTab, icon: Dice5, en: "Monte Carlo", ar: "مونت كارلو" },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.k}
                onClick={() => {
                  setSubTab(t.k);
                  setErrorMsg(null);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  subTab === t.k ? "bg-accent/15 text-accent" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {isAr ? t.ar : t.en}
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-loss/40 bg-loss/10 p-3 text-xs text-loss">
          {errorMsg}
        </div>
      )}

      {/* SUBTAB 1: PARAMETER SWEEP HEATMAP */}
      {subTab === "sweep" && (
        <div className="space-y-5">
          <div className="grid gap-4 rounded-xl border border-border bg-surface p-5 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Ticker</label>
              <input
                dir="ltr"
                value={sweepTicker}
                onChange={(e) => setSweepTicker(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                {isAr ? "تاريخ البداية" : "Start Date"}
              </label>
              <input
                type="date"
                value={sweepStart}
                onChange={(e) => setSweepStart(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                {isAr ? "تاريخ النهاية" : "End Date"}
              </label>
              <input
                type="date"
                value={sweepEnd}
                onChange={(e) => setSweepEnd(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>

            <div className="md:col-span-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-xs text-profit">Entry Template</label>
                <input
                  dir="ltr"
                  value={entryTpl}
                  onChange={(e) => setEntryTpl(e.target.value)}
                  className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-xs text-loss">Exit Template</label>
                <input
                  dir="ltr"
                  value={exitTpl}
                  onChange={(e) => setExitTpl(e.target.value)}
                  className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Param X Name & Values</label>
              <div className="flex gap-2" dir="ltr">
                <input
                  value={xName}
                  onChange={(e) => setXName(e.target.value)}
                  className="w-24 rounded-lg border border-border bg-bg px-2.5 py-2 font-mono text-xs"
                />
                <input
                  value={xVals}
                  onChange={(e) => setXVals(e.target.value)}
                  className="flex-1 rounded-lg border border-border bg-bg px-2.5 py-2 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Param Y Name & Values</label>
              <div className="flex gap-2" dir="ltr">
                <input
                  value={yName}
                  onChange={(e) => setYName(e.target.value)}
                  className="w-24 rounded-lg border border-border bg-bg px-2.5 py-2 font-mono text-xs"
                />
                <input
                  value={yVals}
                  onChange={(e) => setYVals(e.target.value)}
                  className="flex-1 rounded-lg border border-border bg-bg px-2.5 py-2 font-mono text-xs"
                />
              </div>
            </div>

            <div className="flex items-end">
              <button
                onClick={() => sweepMutation.mutate()}
                disabled={sweepMutation.isPending}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {sweepMutation.isPending
                  ? isAr
                    ? "جاري المسح..."
                    : "Sweeping Grid..."
                  : isAr
                    ? "تشغيل مسح المعاملات"
                    : "Run Parameter Sweep"}
              </button>
            </div>
          </div>

          {sweepRes && (
            <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex gap-6">
                  <div>
                    <p className="text-[11px] text-slate-400">
                      {isAr ? "نسبة الاستقرار (الخلايا الرابحة)" : "Stability Score (Profitable Cells)"}
                    </p>
                    <p className="font-mono text-lg font-bold text-profit">
                      {sweepRes.stability_pct}%
                    </p>
                  </div>
                  {sweepRes.best_cell && (
                    <div>
                      <p className="text-[11px] text-slate-400">
                        {isAr ? "أفضل تركيبة (Sharpe)" : "Best Parameter Cell (Sharpe)"}
                      </p>
                      <p className="font-mono text-sm font-semibold text-accent" dir="ltr">
                        {sweepRes.param_x_name}={sweepRes.best_cell.x}
                        {sweepRes.param_y_name ? `, ${sweepRes.param_y_name}=${sweepRes.best_cell.y}` : ""}{" "}
                        → Sharpe {sweepRes.best_cell.sharpe_ratio} ({sweepRes.best_cell.total_return_pct}%)
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto" dir="ltr">
                <table className="w-full border-separate border-spacing-1.5 text-center font-mono text-xs">
                  <thead>
                    <tr>
                      <th className="p-2 text-start text-[11px] text-slate-400">
                        {sweepRes.param_y_name ? `${sweepRes.param_y_name} \\ ${sweepRes.param_x_name}` : sweepRes.param_x_name}
                      </th>
                      {sweepRes.param_x_values.map((xv) => (
                        <th key={xv} className="p-2 text-slate-300">
                          {xv}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(sweepRes.param_y_values ?? [null]).map((yv) => (
                      <tr key={String(yv)}>
                        <td className="p-2 text-start font-semibold text-slate-300">
                          {yv !== null ? yv : "Result"}
                        </td>
                        {sweepRes.param_x_values.map((xv) => {
                          const cell = sweepRes.cells.find((c) => c.x === xv && c.y === yv);
                          if (!cell) return <td key={xv} />;
                          return (
                            <td
                              key={xv}
                              className={`rounded-lg border p-2.5 ${cellColor(cell.sharpe_ratio)}`}
                            >
                              <div className="font-bold">S: {cell.sharpe_ratio}</div>
                              <div className="text-[10px] opacity-90">
                                {cell.total_return_pct >= 0 ? "+" : ""}
                                {cell.total_return_pct}%
                              </div>
                              <div className="text-[9px] opacity-70">
                                DD {cell.max_drawdown_pct}% · {cell.num_trades}t
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 2: WALK-FORWARD VALIDATION */}
      {subTab === "walk_forward" && (
        <div className="space-y-5">
          <div className="grid gap-4 rounded-xl border border-border bg-surface p-5 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">
                {isAr ? "استراتيجية DSL محفوظة" : "Saved DSL Strategy"}
              </label>
              <select
                value={wfVersionId || dslStrategies[0]?.latest_version?.id || ""}
                onChange={(e) => setWfVersionId(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs"
              >
                {dslStrategies.map((s) => (
                  <option key={s.id} value={s.latest_version?.id}>
                    {s.name} (v{s.latest_version?.version_number})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Ticker</label>
              <input
                dir="ltr"
                value={wfTicker}
                onChange={(e) => setWfTicker(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Start Date</label>
              <input
                type="date"
                value={wfStart}
                onChange={(e) => setWfStart(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">End Date</label>
              <input
                type="date"
                value={wfEnd}
                onChange={(e) => setWfEnd(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Folds</label>
                <input
                  type="number"
                  min={2}
                  max={8}
                  value={wfFolds}
                  onChange={(e) => setWfFolds(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">IS Ratio</label>
                <input
                  type="number"
                  step={0.05}
                  min={0.5}
                  max={0.85}
                  value={wfRatio}
                  onChange={(e) => setWfRatio(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <button
                onClick={() => wfMutation.mutate()}
                disabled={wfMutation.isPending || dslStrategies.length === 0}
                className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                {wfMutation.isPending
                  ? isAr
                    ? "جاري التحقق..."
                    : "Running Walk-Forward..."
                  : isAr
                    ? "تشغيل التحقق المتدرج (IS vs OOS)"
                    : "Run Walk-Forward Validation"}
              </button>
            </div>
          </div>

          {wfRes && (
            <div className="space-y-5 rounded-xl border border-border bg-surface p-5">
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-border bg-bg p-3">
                  <p className="text-[11px] text-slate-400">Avg IS Sharpe</p>
                  <p className="font-mono text-lg font-bold text-slate-100">{wfRes.avg_is_sharpe}</p>
                </div>
                <div className="rounded-lg border border-border bg-bg p-3">
                  <p className="text-[11px] text-slate-400">Avg OOS Sharpe</p>
                  <p
                    className={`font-mono text-lg font-bold ${
                      wfRes.avg_oos_sharpe >= 0 ? "text-profit" : "text-loss"
                    }`}
                  >
                    {wfRes.avg_oos_sharpe}
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-bg p-3">
                  <p className="text-[11px] text-slate-400">OOS Consistency</p>
                  <p className="font-mono text-lg font-bold text-accent">
                    {wfRes.oos_consistency_pct}%
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-bg p-3">
                  <p className="text-[11px] text-slate-400">OOS / IS Ratio</p>
                  <p className="font-mono text-lg font-bold text-slate-200">
                    {wfRes.degradation_ratio ?? "—"}
                  </p>
                </div>
              </div>

              <div className="h-64 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wfRes.folds}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="fold" stroke="#64748b" tickFormatter={(v) => `Fold ${v}`} />
                    <YAxis stroke="#64748b" />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "11px" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="is_return_pct" name="In-Sample Return %" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="oos_return_pct" name="Out-of-Sample Return %" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 3: MONTE CARLO */}
      {subTab === "monte_carlo" && (
        <div className="space-y-5">
          <div className="grid gap-4 rounded-xl border border-border bg-surface p-5 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs text-slate-400">
                {isAr ? "تجربة مكتملة" : "Completed Experiment Run"}
              </label>
              <select
                value={mcRunId || runs[0]?.id || ""}
                onChange={(e) => setMcRunId(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs"
              >
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.strategy_name || "Strategy"} ({r.tickers.join(",")}) · {r.start_date}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Iterations</label>
              <input
                type="number"
                min={100}
                max={5000}
                step={100}
                value={mcIter}
                onChange={(e) => setMcIter(Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Seed</label>
              <input
                type="number"
                value={mcSeed}
                onChange={(e) => setMcSeed(Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div className="md:col-span-4">
              <button
                onClick={() => mcMutation.mutate()}
                disabled={mcMutation.isPending || runs.length === 0}
                className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                {isAr ? "تشغيل محاكاة مونت كارلو" : "Run Monte Carlo Simulation"}
              </button>
            </div>
          </div>

          {mcRes && (
            <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-bg p-3">
                  <p className="text-[11px] text-slate-400">
                    {isAr ? "احتمالية الربح" : "Probability of Profit"}
                  </p>
                  <p className="font-mono text-xl font-bold text-profit">{mcRes.prob_profit_pct}%</p>
                </div>
                <div className="rounded-lg border border-border bg-bg p-3">
                  <p className="text-[11px] text-slate-400">
                    {isAr ? "احتمالية خسارة > 20%" : "Prob. of >20% Loss"}
                  </p>
                  <p className="font-mono text-xl font-bold text-loss">
                    {mcRes.prob_drawdown_over_20_pct}%
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-bg p-3">
                  <p className="text-[11px] text-slate-400">
                    {isAr ? "المسارات × الصفقات" : "Simulated Paths × Trades"}
                  </p>
                  <p className="font-mono text-xl font-bold text-accent">
                    {mcRes.iterations} × {mcRes.num_trades_per_path}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-border bg-bg p-4">
                  <h4 className="mb-3 text-xs font-semibold text-slate-300">
                    {isAr ? "توزيع رأس المال النهائي (Percentiles)" : "Final Equity Percentiles"}
                  </h4>
                  <div className="grid grid-cols-5 gap-2 text-center font-mono text-xs">
                    {(["p5", "p25", "p50", "p75", "p95"] as const).map((k) => (
                      <div key={k} className="rounded border border-border bg-surface p-2">
                        <div className="text-[10px] uppercase text-slate-400">{k}</div>
                        <div className="mt-1 font-bold text-slate-100">
                          {mcRes.final_equity_percentiles[k].toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg border border-border bg-bg p-4">
                  <h4 className="mb-3 text-xs font-semibold text-slate-300">
                    {isAr ? "توزيع أقصى تراجع (Max Drawdown %)" : "Max Drawdown Percentiles (%)"}
                  </h4>
                  <div className="grid grid-cols-5 gap-2 text-center font-mono text-xs">
                    {(["p5", "p25", "p50", "p75", "p95"] as const).map((k) => (
                      <div key={k} className="rounded border border-border bg-surface p-2">
                        <div className="text-[10px] uppercase text-slate-400">{k}</div>
                        <div className="mt-1 font-bold text-loss">
                          {mcRes.max_drawdown_percentiles[k]}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
