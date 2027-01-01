import { ArrowUpRight, BookmarkCheck, FileSearch, Info, TrendingUp } from "lucide-react";
import type { DocCitation, VisionKpi } from "@/api/policyDocs";

interface KpiBulletCardProps {
  kpi: VisionKpi;
  isAr: boolean;
  isActive: boolean;
  onJumpCitation: (citation: DocCitation) => void;
  onOpenTicker: (ticker: string) => void;
  onSelectKpi: (kpi: VisionKpi) => void;
}

const PACE_STYLE: Record<
  VisionKpi["pace_status"],
  { ar: string; en: string; cls: string; bar: string }
> = {
  surpassed: {
    ar: "تجاوز المستهدف",
    en: "Surpassed",
    cls: "bg-q-positiveBg text-q-positive border-q-positive/25",
    bar: "bg-q-positive",
  },
  ahead_of_pace: {
    ar: "متقدم على الوتيرة",
    en: "Ahead of Pace",
    cls: "bg-q-subtle text-q-azureDeep border-q-powder",
    bar: "bg-q-azure",
  },
  on_track: {
    ar: "على المسار",
    en: "On Track",
    cls: "bg-q-subtle/80 text-q-azureDeep border-q-slate",
    bar: "bg-q-azure",
  },
  behind_pace: {
    ar: "فجوة وتيرة",
    en: "Behind Pace",
    cls: "bg-q-warningBg text-q-warning border-q-warning/25",
    bar: "bg-q-warning",
  },
};

/**
 * Luminous Frosted Mist KPI Bullet Card (DESIGN.md v2.1 compliant).
 * Reserves Deep Obsidian strictly for the page's primary focal hero anchor.
 */
export function KpiBulletCard({
  kpi,
  isAr,
  isActive,
  onJumpCitation,
  onOpenTicker,
  onSelectKpi,
}: KpiBulletCardProps) {
  const pace = PACE_STYLE[kpi.pace_status];
  const clampedProgress = Math.max(0, Math.min(115, kpi.progress_pct));
  const barWidthPct = Math.min(100, (clampedProgress / 115) * 100);
  const targetMarkerPct = (100 / 115) * 100;
  const elapsedMarkerPct = (Math.min(100, kpi.elapsed_pace_pct) / 115) * 100;

  return (
    <div
      onClick={() => onSelectKpi(kpi)}
      className={`cursor-pointer rounded-2xl border p-3.5 transition ${
        isActive
          ? "border-q-azure bg-q-surface shadow-md ring-1 ring-q-azure/30"
          : "border-q-slate bg-q-surface/95 hover:border-q-powder hover:shadow-sm"
      }`}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-q-subtle px-1.5 py-0.5 font-mono text-[10px] font-bold text-q-azureDeep">
              {kpi.vrp_code}
            </span>
            <span className="font-mono text-[10px] text-q-inkMuted">
              {kpi.vintage_label}
            </span>
            {kpi.is_revised_target && (
              <span className="rounded bg-q-warningBg px-1.5 py-0.5 font-mono text-[9px] font-semibold text-q-warning">
                {isAr ? "مستهدف مُعدَّل" : "REVISED"}
              </span>
            )}
          </div>
          <h4 className="mt-1.5 text-xs font-semibold leading-snug text-q-obsidian">
            {isAr ? kpi.name_ar : kpi.name_en}
          </h4>
        </div>

        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${pace.cls}`}>
          {isAr ? pace.ar : pace.en}
        </span>
      </div>

      {/* Key Figures Bay (Soft Azure Wash) */}
      <div
        dir="ltr"
        className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl border border-q-slate/70 bg-q-subtle/60 p-2 font-mono tabular-nums"
      >
        <div>
          <div className="text-[9px] uppercase text-q-inkMuted">
            {kpi.baseline_year} Base
          </div>
          <div className="text-xs font-semibold text-q-inkSecondary">
            {kpi.baseline_value} <span className="text-[9px] text-q-inkMuted">{kpi.unit}</span>
          </div>
        </div>
        <div>
          <div className="text-[9px] uppercase font-semibold text-q-azureDeep">
            {kpi.latest_period} Actual
          </div>
          <div className="text-sm font-bold text-q-obsidian">
            {kpi.latest_actual} <span className="text-[9px] font-medium text-q-azureDeep">{kpi.unit}</span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[9px] uppercase text-q-inkMuted">
            {kpi.target_year} Target
          </div>
          <div className="text-xs font-semibold text-q-positive">
            {kpi.target_value} <span className="text-[9px] text-q-inkMuted">{kpi.unit}</span>
          </div>
        </div>
      </div>

      {/* Stephen Few Horizontal Bullet Chart (Actual vs Time-Pace vs 2030 Target) */}
      <div className="mt-2.5">
        <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-q-inkSecondary tabular-nums">
          <span>
            {isAr ? `الإنجاز: ${kpi.progress_pct}%` : `Progress: ${kpi.progress_pct}%`}
          </span>
          <span>
            {isAr ? `الوتيرة الزمنية: ${kpi.elapsed_pace_pct}%` : `Time-Pace: ${kpi.elapsed_pace_pct}%`}
          </span>
        </div>
        <div dir="ltr" className="relative h-2.5 w-full overflow-hidden rounded-full bg-q-canvas ring-1 ring-q-slate/80">
          {/* Qualitative elapsed-pace background band */}
          <div
            className="absolute inset-y-0 left-0 bg-q-powder/55"
            style={{ width: `${elapsedMarkerPct}%` }}
          />
          {/* Actual progress bar */}
          <div
            className={`absolute inset-y-0.5 left-0 rounded-full transition-all duration-500 ${pace.bar}`}
            style={{ width: `${barWidthPct}%` }}
          />
          {/* Elapsed Time-Pace dashed marker */}
          <div
            className="absolute inset-y-0 w-0.5 border-l border-dashed border-q-obsidian/60"
            style={{ left: `${elapsedMarkerPct}%` }}
            title={`Elapsed Time-Pace (${kpi.elapsed_pace_pct}%)`}
          />
          {/* 2030 Target solid Obsidian marker */}
          <div
            className="absolute inset-y-0 w-1 bg-q-obsidian"
            style={{ left: `${targetMarkerPct}%` }}
            title="2030 Target (100%)"
          />
        </div>
      </div>

      {/* Narrative Insight */}
      <p className="mt-2 text-[11px] leading-relaxed text-q-inkSecondary">
        {isAr ? kpi.note_ar : kpi.note_en}
      </p>

      {kpi.methodology_note && (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-q-warning/25 bg-q-warningBg/50 px-2 py-1 text-[10px] leading-snug text-q-inkSecondary">
          <Info className="mt-0.5 h-3 w-3 shrink-0 text-q-warning" />
          <span>{kpi.methodology_note}</span>
        </div>
      )}

      {/* Click-to-Cite Buttons & Linked TASI Tickers */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-q-slate/70 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {kpi.citations.map((cit, idx) => (
            <button
              key={cit.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onJumpCitation(cit);
              }}
              className="flex items-center gap-1 rounded-full border border-q-powder bg-q-subtle px-2.5 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep transition hover:border-q-azure hover:bg-q-azure hover:text-white"
              title={cit.exact_quote}
            >
              <FileSearch className="h-3 w-3" />
              <span>
                [C{idx + 1}] {cit.vintage ?? (cit.doc_slug.includes("2025") ? "AR-2025" : "2016")} p.{cit.page}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {kpi.tasi_tickers.slice(0, 2).map((tk) => (
            <button
              key={tk}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenTicker(tk);
              }}
              className="flex items-center gap-0.5 rounded-full border border-q-slate bg-q-canvas px-2 py-0.5 font-mono text-[10px] font-medium text-q-obsidian transition hover:border-q-azure hover:text-q-azureDeep"
              title={isAr ? `فتح ${tk} في الاستوديو البحثي` : `Open ${tk} in Research Studio`}
            >
              <TrendingUp className="h-2.5 w-2.5 text-q-azure" />
              <bdi dir="ltr">{tk}</bdi>
              <ArrowUpRight className="h-2.5 w-2.5 text-q-inkMuted" />
            </button>
          ))}
          {kpi.pace_status === "surpassed" && (
            <BookmarkCheck className="h-3.5 w-3.5 text-q-positive" />
          )}
        </div>
      </div>
    </div>
  );
}
