import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { GitCompare, Play, Trophy } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, type CompareRunsResponse } from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";

// Cohesive Scientific Palette Series (DESIGN.md §6.2 — zero rainbow glare)
const SERIES_COLORS = ["#2584F5", "#0B0F14", "#0E8F63", "#5B8EC9", "#475569", "#1663C7"];

const METRIC_ROWS: { key: string; labelEn: string; labelAr: string; suffix: string }[] = [
  { key: "total_return_pct", labelEn: "Total Return", labelAr: "العائد الكلي", suffix: "%" },
  { key: "cagr_pct", labelEn: "CAGR", labelAr: "العائد السنوي المركب", suffix: "%" },
  { key: "sharpe_ratio", labelEn: "Sharpe Ratio", labelAr: "نسبة شارب", suffix: "" },
  { key: "sortino_ratio", labelEn: "Sortino Ratio", labelAr: "نسبة سورتينو", suffix: "" },
  { key: "max_drawdown_pct", labelEn: "Max Drawdown", labelAr: "أقصى تراجع", suffix: "%" },
  { key: "calmar_ratio", labelEn: "Calmar Ratio", labelAr: "نسبة كالمار", suffix: "" },
  { key: "profit_factor", labelEn: "Profit Factor", labelAr: "عامل الربح", suffix: "" },
  { key: "win_rate_pct", labelEn: "Win Rate", labelAr: "نسبة الصفقات الرابحة", suffix: "%" },
  { key: "num_trades", labelEn: "Closed Trades", labelAr: "عدد الصفقات", suffix: "" },
];

export function CompareLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [result, setResult] = useState<CompareRunsResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: runs = [] } = useQuery({
    queryKey: ["runs"],
    queryFn: api.listRuns,
  });

  const compareMutation = useMutation({
    mutationFn: () => api.compareRuns(selectedIds),
    onSuccess: (data) => {
      setResult(data);
      setErrorMsg(null);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const toggleRun = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 6 ? [...prev, id] : prev
    );
  };

  const leaderRun = result
    ? result.runs.find((r) => r.id === result.best_by_metric["sharpe_ratio"]) ?? result.runs[0]
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="q-eyebrow">
            {isAr ? "06 // مختبر المقارنة الكمّية" : "06 // Multi-Strategy Comparison Lab"}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-q-obsidian">
            {isAr ? "مقارنة الخوارزميات والتجارب" : "Algorithm & Run Comparison Workbench"}
          </h2>
        </div>

        <button
          onClick={() => compareMutation.mutate()}
          disabled={selectedIds.length < 2 || compareMutation.isPending}
          className="q-btn-primary flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5" />
          {isAr
            ? `مقارنة (${selectedIds.length} مختارة)`
            : `Compare (${selectedIds.length} selected)`}
        </button>
      </div>

      {/* Run selector */}
      <div className="q-card p-5">
        <div className="q-eyebrow mb-4 flex items-center gap-2">
          <GitCompare className="h-4 w-4 text-q-azure" />
          {isAr ? "اختر من 2 إلى 6 تجارب مكتملة" : "Select 2 to 6 Experiment Runs"}
        </div>
        {runs.length === 0 ? (
          <p className="py-8 text-center text-xs text-q-inkSecondary">
            {isAr
              ? "نفّذ تجربتين على الأقل في تبويب التجارب لتفعيل المقارنة."
              : "Execute at least two backtests in the Experiments tab to compare them."}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {runs.slice(0, 12).map((r) => {
              const checked = selectedIds.includes(r.id);
              const ret = Number(r.metrics?.total_return_pct ?? 0);
              return (
                <button
                  key={r.id}
                  onClick={() => toggleRun(r.id)}
                  className={`rounded-inner border p-3.5 text-start transition ${
                    checked
                      ? "border-q-azure bg-q-subtle shadow-sm"
                      : "border-q-slate bg-q-canvas/60 hover:border-q-powder hover:bg-q-subtle/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-q-obsidian">
                      {r.strategy_name || "Strategy"} v{r.version_number ?? 1}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                        ret >= 0
                          ? "bg-q-positiveBg text-q-positive"
                          : "bg-q-negativeBg text-q-negative"
                      }`}
                    >
                      {ret >= 0 ? "+" : ""}
                      {ret.toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-[10px] text-q-inkMuted">
                    {r.tickers.join(", ")} · {r.start_date} → {r.end_date}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-inner border border-q-negative/30 bg-q-negativeBg p-3.5 text-xs font-medium text-q-negative">
          {errorMsg}
        </div>
      )}

      {result && (
        <>
          {/* Hero Split: 8-col Normalized Overlay + 4-col Obsidian Risk-Adjusted Leader */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="q-card p-5 lg:col-span-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="q-eyebrow">
                  {isAr
                    ? "منحنيات النمو الموحّدة (الأساس = 100)"
                    : "Normalized Equity Curve Overlay (Base = 100)"}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { fmt: "markdown", label: ".md" },
                      { fmt: "csv", label: ".csv" },
                      { fmt: "latex", label: ".tex" },
                      { fmt: "pdf", label: ".pdf" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.fmt}
                      onClick={() => api.downloadComparisonReport(selectedIds, item.fmt)}
                      className="rounded-full border border-q-slate bg-q-canvas px-2.5 py-1 font-mono text-[10px] font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="h-80 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={result.normalized_equity_overlay}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                      axisLine={{ stroke: "#CDDCE8" }}
                      tickLine={false}
                      minTickGap={30}
                    />
                    <YAxis
                      tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                      axisLine={false}
                      tickLine={false}
                      domain={["auto", "auto"]}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0B0F14",
                        border: "1px solid #233040",
                        borderRadius: "12px",
                        color: "#F4F9FF",
                        fontSize: "11px",
                        fontFamily: "IBM Plex Mono",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    {result.runs.map((run, idx) => (
                      <Line
                        key={run.id}
                        type="monotone"
                        dataKey={run.id}
                        name={run.label}
                        stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        strokeWidth={idx === 0 ? 2.4 : 1.8}
                        dot={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Deep Obsidian Focal Anchor: Risk-Adjusted Leader */}
            {leaderRun && (
              <div className="q-obsidian-card flex flex-col justify-between p-6 lg:col-span-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-q-powder/80">
                      {isAr ? "الأفضل تعديلاً للمخاطر" : "Risk-Adjusted Leader"}
                    </span>
                    <Trophy className="h-4 w-4 text-q-azure" />
                  </div>
                  <h4 className="mt-4 text-lg font-semibold text-q-surface">{leaderRun.label}</h4>
                  <div className="mt-2 font-mono text-4xl font-semibold text-q-powder tabular-nums">
                    {leaderRun.metrics.total_return_pct ?? "—"}%
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {isAr ? "إجمالي العائد المحقق" : "Cumulative Strategy Return"}
                  </p>

                  <div className="mt-6 grid grid-cols-2 gap-3 border-t border-q-obsidianBorder pt-4 text-xs">
                    <div>
                      <div className="text-slate-400">Sharpe</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                        {leaderRun.metrics.sharpe_ratio ?? "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Max DD</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                        {leaderRun.metrics.max_drawdown_pct ?? "—"}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">CAGR</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                        {leaderRun.metrics.cagr_pct ?? "—"}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Win Rate</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                        {leaderRun.metrics.win_rate_pct ?? "—"}%
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => api.downloadComparisonReport(selectedIds, "pdf")}
                  className="mt-6 w-full rounded-xl bg-q-canvas px-4 py-2.5 text-xs font-semibold text-q-obsidian transition hover:bg-q-powder"
                >
                  {isAr ? "تصدير ملخص PDF للمقارنة" : "Export PDF Comparison Brief"}
                </button>
              </div>
            )}
          </div>

          {/* Side-by-Side Metrics Matrix */}
          <div className="q-card overflow-hidden">
            <div className="border-b border-q-slate px-5 py-3.5">
              <h3 className="q-eyebrow">
                {isAr ? "مصفوفة المقاييس الكمية" : "Quantitative Metrics Matrix"}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-q-slate bg-q-canvas/80 text-[11px] uppercase tracking-wider text-q-inkMuted">
                    <th className="px-5 py-3 text-start font-medium">
                      {isAr ? "المقياس" : "Metric"}
                    </th>
                    {result.runs.map((run, idx) => (
                      <th
                        key={run.id}
                        className="px-4 py-3 text-end font-semibold text-q-obsidian"
                      >
                        <span
                          className="me-1.5 inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                        />
                        {run.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-q-subtle font-mono tabular-nums">
                  {METRIC_ROWS.map((row) => (
                    <tr key={row.key} className="hover:bg-q-subtle/50">
                      <td className="px-5 py-3 font-sans font-medium text-q-obsidian">
                        {isAr ? row.labelAr : row.labelEn}
                      </td>
                      {result.runs.map((run) => {
                        const val = run.metrics[row.key];
                        const isBest = result.best_by_metric[row.key] === run.id;
                        return (
                          <td
                            key={run.id}
                            className={`px-4 py-3 text-end ${
                              isBest
                                ? "font-bold text-q-positive"
                                : "text-q-inkSecondary"
                            }`}
                          >
                            {isBest && <Trophy className="me-1 inline h-3 w-3 text-q-positive" />}
                            {val !== null && val !== undefined ? `${val}${row.suffix}` : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
