import { useMemo, useState } from "react";
import {
  ArrowDownUp,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileSearch,
  Filter,
  Search,
  TrendingUp,
} from "lucide-react";
import type { DocCitation, VisionKpi } from "@/api/policyDocs";

interface ThrivingEconomyMatrixProps {
  kpis: VisionKpi[];
  isAr: boolean;
  onJumpCitation: (citation: DocCitation) => void;
  onOpenTicker: (ticker: string) => void;
}

const PACE_BADGE: Record<VisionKpi["pace_status"], { ar: string; en: string; cls: string; bar: string }> = {
  surpassed: {
    ar: "تجاوز المستهدف",
    en: "Surpassed",
    cls: "bg-q-positiveBg text-q-positive",
    bar: "bg-q-positive",
  },
  ahead_of_pace: {
    ar: "متقدم على الوتيرة",
    en: "Ahead of Pace",
    cls: "bg-q-subtle text-q-azureDeep",
    bar: "bg-q-azure",
  },
  on_track: {
    ar: "على المسار",
    en: "On Track",
    cls: "bg-q-canvas text-q-azureDeep border border-q-powder",
    bar: "bg-q-azure",
  },
  behind_pace: {
    ar: "فجوة وتيرة",
    en: "Behind Pace",
    cls: "bg-q-warningBg text-q-warning",
    bar: "bg-q-warning",
  },
};

/**
 * Hebbia-style Structured Economic Diligence Matrix.
 * Lets researchers compare all Thriving Economy KPIs (2016 Base → 2025 Actual → 2030 Target)
 * with 1-click sentence-level jumps back into the PDF Canvas Workbench.
 */
export function ThrivingEconomyMatrix({
  kpis,
  isAr,
  onJumpCitation,
  onOpenTicker,
}: ThrivingEconomyMatrixProps) {
  const [filterText, setFilterText] = useState("");
  const [vrpFilter, setVrpFilter] = useState("");
  const [paceFilter, setPaceFilter] = useState("");
  const [sortBy, setSortBy] = useState<"progress_desc" | "progress_asc" | "vrp">("progress_desc");
  const [copiedMd, setCopiedMd] = useState(false);

  const vrpOptions = useMemo(
    () => Array.from(new Set(kpis.map((k) => k.vrp_code))).sort(),
    [kpis]
  );

  const filtered = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return [...kpis]
      .filter((k) => {
        if (vrpFilter && k.vrp_code !== vrpFilter) return false;
        if (paceFilter && k.pace_status !== paceFilter) return false;
        if (!q) return true;
        return (
          k.name_en.toLowerCase().includes(q) ||
          k.name_ar.toLowerCase().includes(q) ||
          k.vrp_code.toLowerCase().includes(q) ||
          k.owner_entity.toLowerCase().includes(q) ||
          k.tasi_tickers.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === "progress_desc") return b.progress_pct - a.progress_pct;
        if (sortBy === "progress_asc") return a.progress_pct - b.progress_pct;
        return a.vrp_code.localeCompare(b.vrp_code);
      });
  }, [kpis, filterText, vrpFilter, paceFilter, sortBy]);

  const buildMarkdown = () => {
    const lines = [
      `# Saudi Vision 2030 — Thriving Economy Matrix (${filtered.length} KPIs)`,
      "",
      "| VRP | KPI | 2016 Base | Latest Actual | 2030 Target | Progress | Pace Status | TASI Tickers | Citations |",
      "|---|---|---|---|---|---:|---|---|---|",
      ...filtered.map((k) => {
        const cits = k.citations
          .map((c) => `${c.doc_slug.includes("2025") ? "AR2025" : "V2016"} p.${c.page}`)
          .join(", ");
        return `| ${k.vrp_code} | ${isAr ? k.name_ar : k.name_en} | ${k.baseline_value} ${k.unit} | ${k.latest_actual} ${k.unit} (${k.latest_period}) | ${k.target_value} ${k.unit} | ${k.progress_pct}% | ${k.pace_status} | ${k.tasi_tickers.join(", ")} | ${cits} |`;
      }),
    ];
    return lines.join("\n");
  };

  const handleCopyMarkdown = () => {
    void navigator.clipboard.writeText(buildMarkdown());
    setCopiedMd(true);
    window.setTimeout(() => setCopiedMd(false), 1800);
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([buildMarkdown()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vision2030_thriving_economy_matrix.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="q-card overflow-hidden">
      {/* Matrix Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-q-slate bg-q-canvas/60 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-q-inkMuted" />
            <input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={isAr ? "تصفية المؤشرات أو الرموز..." : "Filter KPIs, VRPs, tickers..."}
              className="q-input w-56 py-1.5 pe-3 ps-8 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-q-inkMuted" />
            <select
              value={vrpFilter}
              onChange={(e) => setVrpFilter(e.target.value)}
              className="q-input py-1.5 text-xs"
            >
              <option value="">{isAr ? "كل البرامج" : "All VRPs"}</option>
              {vrpOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>

            <select
              value={paceFilter}
              onChange={(e) => setPaceFilter(e.target.value)}
              className="q-input py-1.5 text-xs"
            >
              <option value="">{isAr ? "كل الحالات" : "All Statuses"}</option>
              <option value="surpassed">{isAr ? "تجاوز المستهدف" : "Surpassed"}</option>
              <option value="ahead_of_pace">{isAr ? "متقدم" : "Ahead of Pace"}</option>
              <option value="on_track">{isAr ? "على المسار" : "On Track"}</option>
              <option value="behind_pace">{isAr ? "فجوة وتيرة" : "Behind Pace"}</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setSortBy((s) =>
                  s === "progress_desc" ? "progress_asc" : s === "progress_asc" ? "vrp" : "progress_desc"
                )
              }
              className="q-btn-soft flex items-center gap-1 px-2.5 py-1.5 text-xs"
              title={isAr ? "تبديل الترتيب" : "Cycle sort order"}
            >
              <ArrowDownUp className="h-3.5 w-3.5 text-q-azure" />
              <span>
                {sortBy === "progress_desc"
                  ? isAr
                    ? "الأعلى إنجازاً"
                    : "Progress ↓"
                  : sortBy === "progress_asc"
                    ? isAr
                      ? "الأقل إنجازاً"
                      : "Progress ↑"
                    : "VRP A–Z"}
              </span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-q-inkMuted tabular-nums">
            {filtered.length} / {kpis.length} {isAr ? "مؤشر" : "KPIs"}
          </span>
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="q-btn-soft flex items-center gap-1.5 px-2.5 py-1.5 text-xs"
          >
            {copiedMd ? <Check className="h-3.5 w-3.5 text-q-positive" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedMd ? (isAr ? "تم النسخ" : "Copied") : isAr ? "نسخ Markdown" : "Copy MD"}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="q-btn-obsidian flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? "تصدير المصفوفة" : "Export Matrix"}</span>
          </button>
        </div>
      </div>

      {/* Institutional Matrix Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-start">
          <thead>
            <tr className="border-b border-q-slate bg-q-canvas/85 text-[11px] font-semibold uppercase text-q-inkMuted">
              <th className="px-4 py-2.5 text-start">{isAr ? "المؤشر والبرنامج" : "KPI & VRP"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "أساس 2016" : "2016 Base"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "الفعلي 2025/26" : "Latest Actual"}</th>
              <th className="px-3 py-2.5 text-end">{isAr ? "مستهدف 2030" : "2030 Target"}</th>
              <th className="px-4 py-2.5 text-start">{isAr ? "الإنجاز مقابل الوتيرة" : "Progress vs. Pace"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "الحالة" : "Status"}</th>
              <th className="px-3 py-2.5 text-start">{isAr ? "أسهم تاسي" : "TASI Tickers"}</th>
              <th className="px-4 py-2.5 text-start">{isAr ? "الاستشهادات (2016 / 2025)" : "Grounded Citations"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-q-subtle text-xs">
            {filtered.map((kpi) => {
              const badge = PACE_BADGE[kpi.pace_status];
              const widthPct = Math.min(100, (Math.max(0, Math.min(115, kpi.progress_pct)) / 115) * 100);
              const pacePct = (Math.min(100, kpi.elapsed_pace_pct) / 115) * 100;
              const targetPct = (100 / 115) * 100;

              return (
                <tr key={kpi.code} className="transition hover:bg-q-subtle/40">
                  <td className="max-w-[260px] px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-q-subtle px-1.5 py-0.5 font-mono text-[10px] font-bold text-q-azureDeep">
                        {kpi.vrp_code}
                      </span>
                      {kpi.is_revised_target && (
                        <span className="rounded bg-q-warningBg px-1.5 py-0.5 font-mono text-[9px] font-semibold text-q-warning">
                          {isAr ? "مُعدَّل" : "REVISED"}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-semibold text-q-obsidian">
                      {isAr ? kpi.name_ar : kpi.name_en}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-q-inkMuted">{kpi.owner_entity}</p>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-end font-mono text-q-inkSecondary tabular-nums">
                    <bdi dir="ltr">
                      {kpi.baseline_value} <span className="text-[10px] text-q-inkMuted">{kpi.unit}</span>
                    </bdi>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-end font-mono tabular-nums">
                    <div className="font-bold text-q-obsidian">
                      <bdi dir="ltr">
                        {kpi.latest_actual} <span className="text-[10px] font-medium text-q-azureDeep">{kpi.unit}</span>
                      </bdi>
                    </div>
                    <div className="text-[10px] text-q-inkMuted">{kpi.latest_period}</div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3 text-end font-mono font-semibold text-q-positive tabular-nums">
                    <bdi dir="ltr">
                      {kpi.target_value} <span className="text-[10px] font-normal text-q-inkMuted">{kpi.unit}</span>
                    </bdi>
                  </td>

                  <td className="min-w-[165px] px-4 py-3">
                    <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-q-inkSecondary tabular-nums">
                      <span className="font-semibold text-q-obsidian">{kpi.progress_pct}%</span>
                      <span className="text-q-inkMuted">pace {kpi.elapsed_pace_pct}%</span>
                    </div>
                    <div dir="ltr" className="relative h-2 w-full overflow-hidden rounded-full bg-q-canvas ring-1 ring-q-slate">
                      <div className="absolute inset-y-0 left-0 bg-q-powder/55" style={{ width: `${pacePct}%` }} />
                      <div className={`absolute inset-y-0 left-0 rounded-full ${badge.bar}`} style={{ width: `${widthPct}%` }} />
                      <div className="absolute inset-y-0 w-0.5 bg-q-obsidian" style={{ left: `${targetPct}%` }} />
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-3 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${badge.cls}`}>
                      {isAr ? badge.ar : badge.en}
                    </span>
                  </td>

                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      {kpi.tasi_tickers.map((tk) => (
                        <button
                          key={tk}
                          type="button"
                          onClick={() => onOpenTicker(tk)}
                          className="inline-flex items-center gap-0.5 rounded-full border border-q-slate bg-q-canvas px-2 py-0.5 font-mono text-[10px] font-medium text-q-obsidian transition hover:border-q-azure hover:text-q-azureDeep"
                        >
                          <TrendingUp className="h-2.5 w-2.5 text-q-azure" />
                          <bdi dir="ltr">{tk}</bdi>
                          <ArrowUpRight className="h-2.5 w-2.5 text-q-inkMuted" />
                        </button>
                      ))}
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {kpi.citations.map((cit, idx) => (
                        <button
                          key={cit.id}
                          type="button"
                          onClick={() => onJumpCitation(cit)}
                          className="inline-flex items-center gap-1 rounded-full border border-q-powder bg-q-subtle px-2.5 py-1 font-mono text-[10px] font-semibold text-q-azureDeep transition hover:border-q-azure hover:bg-q-azure hover:text-white"
                          title={cit.exact_quote}
                        >
                          <FileSearch className="h-3 w-3" />
                          <span>
                            [C{idx + 1}] {cit.doc_slug.includes("2025") ? "2025" : "2016"} p.{cit.page}
                          </span>
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
