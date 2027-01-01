import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Award,
  ChevronUp,
  GitCompare,
  Trash2,
  X,
} from "lucide-react";
import { api, type RunSummary } from "@/api/client";
import {
  AnchoredSurface,
  captureAnchorRect,
  type AnchorRect,
} from "@/components/ui/AnchoredSurface";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { DEMO_RUNS } from "@/data/demoSnapshot";

const SERIES_DOTS = ["#2584F5", "#0B0F14", "#0E8F63", "#C27803", "#7C3AED"];

function numMetric(
  metrics: RunSummary["metrics"],
  key: string,
  fallback = 0
): number {
  const v = metrics?.[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

const DOCK_DOTS = ["#2584F5", "#B8D9F8", "#0E8F63", "#F59E0B", "#A78BFA"];

export function CompareTrayDock() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const {
    activeMode,
    setActiveMode,
    compareTray,
    toggleCompareRun,
    clearCompareTray,
  } = useWorkspace();

  const [open, setOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<AnchorRect | null>(null);
  const dockBtnRef = useRef<HTMLButtonElement>(null);

  const { data: liveRuns = [] } = useQuery({
    queryKey: ["runs"],
    queryFn: api.listRuns,
    retry: false,
  });

  const allRuns: RunSummary[] = liveRuns.length > 0 ? liveRuns : DEMO_RUNS;

  const pinnedRuns = useMemo(() => {
    return compareTray
      .map((id) => allRuns.find((r) => r.id === id))
      .filter((r): r is RunSummary => Boolean(r));
  }, [compareTray, allRuns]);

  const leaderStats = useMemo(() => {
    if (pinnedRuns.length < 2) return null;
    const sorted = [...pinnedRuns].sort(
      (a, b) =>
        numMetric(b.metrics, "sharpe_ratio") -
        numMetric(a.metrics, "sharpe_ratio")
    );
    const best = sorted[0];
    const second = sorted[1];
    const spread =
      numMetric(best.metrics, "sharpe_ratio") -
      numMetric(second.metrics, "sharpe_ratio");
    return {
      bestId: best.id,
      bestName: best.strategy_name ?? best.id,
      spread,
    };
  }, [pinnedRuns]);

  // Hide dock when already inside Compare mode or tray is empty
  if (activeMode === "compare" || compareTray.length === 0) return null;

  const handleToggle = () => {
    if (!open && dockBtnRef.current) {
      setAnchorRect(captureAnchorRect(dockBtnRef.current));
    }
    setOpen((v) => !v);
  };

  const handleOpenCompare = () => {
    setOpen(false);
    setActiveMode("compare");
  };

  return (
    <>
      {/* Compact Low-Footprint Obsidian Dock Pill */}
      <div className="fixed bottom-4 end-4 z-30 flex items-center rounded-full border border-q-obsidianBorder bg-[#0B0F14]/95 p-1 text-q-surface shadow-[0_18px_44px_-12px_rgba(11,15,20,0.55),0_0_0_1px_rgba(184,217,248,0.08)] backdrop-blur-md">
        <button
          ref={dockBtnRef}
          type="button"
          onClick={handleToggle}
          aria-expanded={open}
          aria-haspopup="dialog"
          className="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition hover:bg-white/[0.08]"
        >
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-q-azure px-1.5 font-mono text-[10.5px] font-bold text-white tabular-nums">
            {compareTray.length}
          </span>
          <GitCompare className="h-3.5 w-3.5 text-q-powder" />
          <span className="whitespace-nowrap">
            {isAr ? "صينية المقارنة" : "Compare Tray"}
          </span>

          {/* Mini color dots representing pinned runs */}
          <span className="hidden items-center -space-x-1 sm:inline-flex" dir="ltr">
            {pinnedRuns.slice(0, 4).map((r, idx) => (
              <span
                key={r.id}
                className="h-2 w-2 rounded-full ring-1 ring-[#0B0F14]"
                style={{ backgroundColor: DOCK_DOTS[idx % DOCK_DOTS.length] }}
              />
            ))}
          </span>

          <ChevronUp
            className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-150 ${
              open ? "rotate-180 text-q-powder" : ""
            }`}
          />
        </button>

        <span className="mx-0.5 h-4 w-px bg-q-obsidianBorder" aria-hidden="true" />

        <button
          type="button"
          onClick={handleOpenCompare}
          title={
            isAr
              ? "الانتقال مباشرة إلى المقارنة والتقارير"
              : "Jump straight to Compare & Briefs"
          }
          aria-label={isAr ? "فتح المقارنة" : "Open Compare"}
          className="flex h-7 w-7 items-center justify-center rounded-full text-q-powder transition hover:bg-q-azure hover:text-white"
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Origin-Anchored Non-Blocking Compare Preview Tray */}
      <AnchoredSurface
        open={open}
        onClose={() => setOpen(false)}
        anchorRect={anchorRect}
        triggerEl={dockBtnRef.current}
        width={420}
        maxHeight={500}
        backdrop="none"
        dir={isAr ? "rtl" : "ltr"}
        zIndexClass="z-40"
        ariaLabel={isAr ? "معاينة صينية المقارنة" : "Compare Tray Preview"}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 border-b border-q-slate bg-q-canvas px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-q-obsidian text-q-powder">
              <GitCompare className="h-3.5 w-3.5" />
            </span>
            <div>
              <h3 className="text-xs font-bold text-q-obsidian">
                {isAr ? "صينية المقارنة البحثية" : "Research Compare Tray"}
              </h3>
              <p className="text-[10.5px] text-q-inkMuted">
                {isAr
                  ? `${pinnedRuns.length} من 5 تجارب مثبّتة للمقارنة`
                  : `${pinnedRuns.length} of 5 runs pinned for synthesis`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                clearCompareTray();
                setOpen(false);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-medium text-q-inkMuted transition hover:bg-q-negativeBg/60 hover:text-q-negative"
              title={isAr ? "تفريغ الصينية" : "Clear tray"}
            >
              <Trash2 className="h-3 w-3" />
              <span>{isAr ? "مسح" : "Clear"}</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-q-inkMuted transition hover:bg-q-surface hover:text-q-obsidian"
              aria-label={isAr ? "إغلاق" : "Close"}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Pinned Runs Side-by-Side Preview List */}
        <div className="max-h-[290px] space-y-2 overflow-y-auto bg-q-surface p-3">
          {pinnedRuns.map((run, idx) => {
            const ret = numMetric(run.metrics, "total_return_pct");
            const sharpe = numMetric(run.metrics, "sharpe_ratio");
            const dd = Math.abs(numMetric(run.metrics, "max_drawdown_pct"));
            const isLeader = leaderStats?.bestId === run.id;
            const dotColor = SERIES_DOTS[idx % SERIES_DOTS.length];

            return (
              <div
                key={run.id}
                className={`rounded-2xl border p-3 transition ${
                  isLeader
                    ? "border-q-azure/45 bg-q-canvas/75"
                    : "border-q-slate/85 bg-q-canvas/45"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: dotColor }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-q-obsidian">
                          {run.strategy_name ?? run.id}
                        </span>
                        {isLeader && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-q-positiveBg px-1.5 py-0.2 font-mono text-[9px] font-bold text-q-positive">
                            <Award className="h-2.5 w-2.5" />
                            TOP
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 font-mono text-[10px] text-q-inkMuted">
                        <span dir="ltr">{run.tickers.join(", ")}</span>
                        {run.data_snapshot_hash && (
                          <>
                            <span>·</span>
                            <span dir="ltr">#{run.data_snapshot_hash.slice(0, 6)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleCompareRun(run.id)}
                    className="rounded-lg p-1 text-q-inkMuted transition hover:bg-q-surface hover:text-q-negative"
                    title={isAr ? "إزالة من الصينية" : "Remove from tray"}
                    aria-label={isAr ? "إزالة" : "Remove"}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* 3 Compact Tabular KPI Cells */}
                <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
                  <div className="rounded-xl bg-q-surface px-2 py-1.5">
                    <div className="text-[9.5px] text-q-inkMuted">
                      {isAr ? "العائد" : "Return"}
                    </div>
                    <div
                      dir="ltr"
                      className={`font-mono text-xs font-bold tabular-nums ${
                        ret >= 0 ? "text-q-positive" : "text-q-negative"
                      }`}
                    >
                      {ret >= 0 ? "+" : ""}
                      {ret.toFixed(1)}%
                    </div>
                  </div>
                  <div className="rounded-xl bg-q-surface px-2 py-1.5">
                    <div className="text-[9.5px] text-q-inkMuted">Sharpe</div>
                    <div
                      dir="ltr"
                      className="font-mono text-xs font-bold text-q-azureDeep tabular-nums"
                    >
                      {sharpe.toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-q-surface px-2 py-1.5">
                    <div className="text-[9.5px] text-q-inkMuted">Max DD</div>
                    <div
                      dir="ltr"
                      className="font-mono text-xs font-bold text-q-negative tabular-nums"
                    >
                      -{dd.toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Seamless #EAF4FF Footer (merges with AnchoredSurface bottom SVG caret) */}
        <div className="space-y-2 border-t border-q-slate bg-q-canvas px-3.5 py-3">
          {leaderStats && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-q-inkSecondary">
              <span className="truncate">
                {isAr ? "الأعلى في Sharpe:" : "Sharpe leader:"}{" "}
                <strong className="text-q-obsidian">{leaderStats.bestName}</strong>
              </span>
              <span
                dir="ltr"
                className="shrink-0 rounded-full bg-q-positiveBg px-2 py-0.5 font-mono text-[10px] font-bold text-q-positive tabular-nums"
              >
                +{leaderStats.spread.toFixed(2)} Δ
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenCompare}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-q-azure px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-q-azureDeep"
          >
            <GitCompare className="h-3.5 w-3.5" />
            <span>
              {isAr
                ? "فتح المقارنة الكاملة وإصدار التقرير"
                : "Open Full Compare & Export Brief"}
            </span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </AnchoredSurface>
    </>
  );
}
