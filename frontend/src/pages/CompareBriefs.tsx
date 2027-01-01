import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Award, Download, FileCode2, FileSpreadsheet, FileText, GitCompare } from "lucide-react";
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
import { api } from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { DEMO_COMPARE, DEMO_RUNS } from "@/data/demoSnapshot";

const LINE_COLORS = ["#2584F5", "#0B0F14", "#0E8F63", "#C27803", "#7C3AED"];

export function CompareBriefs() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const { compareTray, toggleCompareRun } = useWorkspace();

  const { data: liveRuns = [] } = useQuery({
    queryKey: ["runs"],
    queryFn: api.listRuns,
    retry: false,
  });

  const runs = liveRuns.length > 0 ? liveRuns : DEMO_RUNS;
  const activeIds = useMemo(() => {
    const valid = compareTray.filter((id) => runs.some((r) => r.id === id));
    return valid.length >= 1 ? valid : runs.slice(0, 2).map((r) => r.id);
  }, [compareTray, runs]);

  const isLiveCompare = liveRuns.length >= 2 && activeIds.every((id) => liveRuns.some((r) => r.id === id));

  const { data: liveCompare } = useQuery({
    queryKey: ["compare-runs", activeIds],
    queryFn: () => api.compareRuns(activeIds),
    enabled: isLiveCompare && activeIds.length >= 2,
    retry: false,
  });

  const compareData = liveCompare ?? DEMO_COMPARE;

  const exportButtons = [
    { fmt: "pdf" as const, icon: FileText, label: isAr ? "تقرير PDF بحثي" : "PDF Research Brief" },
    { fmt: "markdown" as const, icon: FileCode2, label: "Markdown (.md)" },
    { fmt: "latex" as const, icon: FileCode2, label: "LaTeX (.tex)" },
    { fmt: "csv" as const, icon: FileSpreadsheet, label: "CSV Ledger" },
  ];

  const handleExport = async (fmt: "markdown" | "csv" | "latex" | "pdf") => {
    if (!isLiveCompare) return;
    await api.downloadComparisonReport(activeIds, fmt);
  };

  return (
    <div className="space-y-5">
      {/* Header + 4-Format Research Brief Exporter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="q-eyebrow">
            {isAr
              ? "المقارنة والتقارير البحثية // توليف التجارب والتصدير الموثّق"
              : "SYNTHESIS & RESEARCH BRIEFS // MULTI-RUN OVERLAY & PROVENANCE EXPORT"}
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-q-obsidian sm:text-2xl">
            {isAr
              ? "مقارنة الاستراتيجيات وإصدار المذكرات البحثية"
              : "Side-by-Side Strategy Synthesis & 4-Format Briefs"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {exportButtons.map((b) => {
            const Icon = b.icon;
            return (
              <button
                key={b.fmt}
                onClick={() => handleExport(b.fmt)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition ${
                  b.fmt === "pdf"
                    ? "bg-q-obsidian text-q-surface hover:bg-[#172130]"
                    : "border border-q-slate bg-q-surface text-q-obsidian hover:border-q-azure hover:bg-q-subtle"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{b.label}</span>
                <Download className="h-3 w-3 opacity-70" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Run Selection Pills (Synced with Persistent Compare Tray) */}
      <div className="q-card flex flex-wrap items-center gap-2 p-4">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-q-inkSecondary">
          <GitCompare className="h-3.5 w-3.5 text-q-azure" />
          {isAr ? "التجارب المضمّنة في المقارنة:" : "Runs in Comparison:"}
        </span>
        {runs.map((r) => {
          const active = activeIds.includes(r.id);
          return (
            <button
              key={r.id}
              onClick={() => toggleCompareRun(r.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? "border-q-azure bg-q-subtle text-q-azureDeep"
                  : "border-q-slate bg-q-canvas text-q-inkSecondary hover:border-q-powder"
              }`}
            >
              {r.strategy_name ?? r.id}{" "}
              <span className="font-mono text-[10px] opacity-80">
                (<bdi dir="ltr">{r.tickers.join(",")}</bdi>)
              </span>
            </button>
          );
        })}
      </div>

      {/* Normalized Equity Overlay Chart */}
      <div className="q-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="q-eyebrow">
            {isAr
              ? "منحنى العائد المعياري (القاعدة = 100)"
              : "Normalized Equity Curve Overlay (Base = 100)"}
          </span>
          <span className="font-mono text-[10px] text-q-inkMuted">REPRODUCIBLE SHA-256 COMPARE</span>
        </div>
        <div className="h-80 w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={compareData.normalized_equity_overlay}>
              <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
              <XAxis
                dataKey="ts"
                tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                minTickGap={28}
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
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              {compareData.runs.map((r, idx) => (
                <Line
                  key={r.id}
                  type="monotone"
                  dataKey={r.id}
                  name={`${r.strategy_name} (${r.tickers.join(",")})`}
                  stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                  strokeWidth={2.4}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Side-by-Side Institutional Metrics Matrix */}
      <div className="q-card overflow-hidden">
        <div className="border-b border-q-slate px-5 py-3.5">
          <span className="q-eyebrow">
            {isAr ? "مصفوفة المقارنة الكمّية" : "Quantitative Performance Matrix"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-q-slate bg-q-canvas text-[11px] uppercase text-q-inkMuted">
              <tr>
                <th className="px-5 py-3 text-start">{isAr ? "الاستراتيجية" : "Strategy"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الأصل" : "Asset"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "العائد الكلي" : "Total Return"}</th>
                <th className="px-4 py-3 text-end">Sharpe</th>
                <th className="px-4 py-3 text-end">Max DD</th>
                <th className="px-4 py-3 text-end">{isAr ? "نسبة الفوز" : "Win Rate"}</th>
                <th className="px-4 py-3 text-end">Profit Factor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-q-subtle font-mono tabular-nums">
              {compareData.runs.map((r) => {
                const bestSharpe = compareData.best_by_metric?.sharpe_ratio === r.id;
                const ret = Number(r.metrics.total_return_pct ?? 0);
                const dd = Math.abs(Number(r.metrics.max_drawdown_pct ?? 0));
                return (
                  <tr key={r.id} className="hover:bg-q-subtle/50">
                    <td className="px-5 py-3.5 font-sans font-semibold text-q-obsidian">
                      <div className="flex items-center gap-2">
                        <span>{r.strategy_name}</span>
                        {bestSharpe && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-q-positiveBg px-2 py-0.5 font-mono text-[10px] font-semibold text-q-positive">
                            <Award className="h-3 w-3" />
                            BEST SHARPE
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-q-inkSecondary">
                      <bdi dir="ltr">{r.tickers.join(", ")}</bdi>
                    </td>
                    <td
                      dir="ltr"
                      className={`px-4 py-3.5 text-end font-semibold ${
                        ret >= 0 ? "text-q-positive" : "text-q-negative"
                      }`}
                    >
                      {ret >= 0 ? "+" : ""}
                      {ret.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 text-end font-semibold text-q-azureDeep">
                      {Number(r.metrics.sharpe_ratio ?? 0).toFixed(2)}
                    </td>
                    <td dir="ltr" className="px-4 py-3.5 text-end text-q-negative">
                      -{dd.toFixed(2)}%
                    </td>
                    <td className="px-4 py-3.5 text-end">
                      {Number(r.metrics.win_rate_pct ?? 0).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3.5 text-end">
                      {Number(r.metrics.profit_factor ?? 0).toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
