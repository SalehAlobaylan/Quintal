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

const SERIES_COLORS = ["#38bdf8", "#10b981", "#f59e0b", "#f43f5e", "#a78bfa", "#2dd4bf"];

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">
            {isAr ? "مقارنة الخوارزميات والتجارب" : "Algorithm & Run Comparison Workbench"}
          </h2>
          <p className="text-xs text-slate-400">
            {isAr
              ? "اختر من 2 إلى 6 تجارب مكتملة لمقارنة منحنيات النمو الموحّدة (أساس 100) ومصفوفة المقاييس الكمية."
              : "Select 2 to 6 completed runs to overlay Base-100 normalized equity curves and rank quantitative metrics."}
          </p>
        </div>

        <button
          onClick={() => compareMutation.mutate()}
          disabled={selectedIds.length < 2 || compareMutation.isPending}
          className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-40"
        >
          <Play className="h-3.5 w-3.5" />
          {isAr
            ? `مقارنة (${selectedIds.length} مختارة)`
            : `Compare (${selectedIds.length} selected)`}
        </button>
      </div>

      {/* Run selector */}
      <div className="rounded-xl border border-border bg-surface p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-300">
          <GitCompare className="h-4 w-4 text-accent" />
          {isAr ? "اختر التجارب للمقارنة" : "Select Experiment Runs"}
        </div>
        {runs.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            {isAr
              ? "نفّذ تجربتين على الأقل في تبويب التجارب لتفعيل المقارنة."
              : "Execute at least two backtests in the Experiments tab to compare them."}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {runs.slice(0, 12).map((r) => {
              const checked = selectedIds.includes(r.id);
              const ret = Number(r.metrics?.total_return_pct ?? 0);
              return (
                <button
                  key={r.id}
                  onClick={() => toggleRun(r.id)}
                  className={`rounded-lg border p-3 text-start transition ${
                    checked
                      ? "border-accent bg-accent/10"
                      : "border-border bg-bg hover:border-slate-600"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {r.strategy_name || "Strategy"} v{r.version_number ?? 1}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        ret >= 0 ? "text-profit" : "text-loss"
                      }`}
                    >
                      {ret >= 0 ? "+" : ""}
                      {ret.toFixed(1)}%
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    {r.tickers.join(", ")} · {r.start_date} → {r.end_date}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-loss/40 bg-loss/10 p-3 text-xs text-loss">
          {errorMsg}
        </div>
      )}

      {result && (
        <>
          {/* Export Comparison Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
            <span className="text-xs font-semibold text-slate-300">
              {isAr ? "تصدير تقرير المقارنة:" : "Export Comparison Report:"}
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { fmt: "markdown", label: "Markdown (.md)" },
                  { fmt: "csv", label: "Matrix (.csv)" },
                  { fmt: "latex", label: "LaTeX (.tex)" },
                  { fmt: "pdf", label: "PDF Brief (.pdf)" },
                ] as const
              ).map((item) => (
                <button
                  key={item.fmt}
                  onClick={() => api.downloadComparisonReport(selectedIds, item.fmt)}
                  className="rounded-lg border border-border bg-bg px-3 py-1.5 font-mono text-[11px] font-medium text-slate-200 transition hover:border-accent hover:text-accent"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Normalized Equity Overlay */}
          <div className="rounded-xl border border-border bg-surface p-5">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-300">
              {isAr
                ? "منحنيات النمو الموحّدة (الأساس = 100)"
                : "Normalized Equity Curve Overlay (Base = 100)"}
            </h3>
            <div className="h-80 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={result.normalized_equity_overlay}>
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
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  {result.runs.map((run, idx) => (
                    <Line
                      key={run.id}
                      type="monotone"
                      dataKey={run.id}
                      name={run.label}
                      stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                      strokeWidth={2}
                      dot={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Side-by-Side Metrics Matrix */}
          <div className="overflow-x-auto rounded-xl border border-border bg-surface p-5">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-300">
              {isAr ? "مصفوفة المقاييس الكمية" : "Quantitative Metrics Matrix"}
            </h3>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-slate-400">
                  <th className="py-2.5 text-start font-medium">{isAr ? "المقياس" : "Metric"}</th>
                  {result.runs.map((run, idx) => (
                    <th key={run.id} className="px-3 py-2.5 text-end font-semibold text-slate-200">
                      <span
                        className="me-1.5 inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                      />
                      {run.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-mono">
                {METRIC_ROWS.map((row) => (
                  <tr key={row.key} className="hover:bg-bg/40">
                    <td className="py-2.5 font-sans text-slate-300">
                      {isAr ? row.labelAr : row.labelEn}
                    </td>
                    {result.runs.map((run) => {
                      const val = run.metrics[row.key];
                      const isBest = result.best_by_metric[row.key] === run.id;
                      return (
                        <td
                          key={run.id}
                          className={`px-3 py-2.5 text-end ${
                            isBest ? "font-bold text-profit" : "text-slate-200"
                          }`}
                        >
                          {isBest && <Trophy className="me-1 inline h-3 w-3 text-profit" />}
                          {val !== null && val !== undefined ? `${val}${row.suffix}` : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
