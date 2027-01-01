import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Compass,
  GraduationCap,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import { useExplainMode } from "@/contexts/ExplainModeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export function LearnMenu() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const { activeMode, setActiveMode, setLearningModalOpen } = useWorkspace();
  const { explainMode, toggleExplainMode, setExplainMode, setPlaybookOpen, startTour } =
    useExplainMode();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const isGuideActive = activeMode === "guide";
  const isHighlighted = explainMode || isGuideActive;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-tour="explain-toggle"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
          isHighlighted
            ? "border-q-azure/45 bg-q-subtle text-q-azureDeep hover:border-q-azure"
            : "border-q-slate bg-q-surface text-q-obsidian hover:border-q-azure/60 hover:bg-q-subtle/60"
        }`}
        title={isAr ? "مركز التعلم ووضع الشرح (Shift+?)" : "Learning & Explain Center (Shift+?)"}
      >
        <GraduationCap className="h-3.5 w-3.5 text-q-azure" />
        <span>{isAr ? "التعلم" : "Learn"}</span>
        {explainMode && (
          <span
            className="h-1.5 w-1.5 rounded-full bg-q-azure"
            title={isAr ? "وضع الشرح مفعّل" : "Explain Mode ON"}
          />
        )}
        <ChevronDown
          className={`h-3 w-3 text-q-inkMuted transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-q-slate bg-q-surface p-2 shadow-xl"
        >
          {/* Direct Toggle Switch for Explain Mode */}
          <div className="rounded-xl bg-q-canvas/80 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-q-obsidian">
                  <span>{isAr ? "وضع الشرح الحي" : "Live Explain Mode"}</span>
                  <kbd
                    dir="ltr"
                    className="rounded border border-q-slate bg-q-surface px-1 py-0.5 font-mono text-[9.5px] font-medium text-q-inkMuted"
                  >
                    Shift+?
                  </kbd>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-q-inkSecondary">
                  {isAr
                    ? "يُظهر شروحات حيّة ورسومات توضيحية عند الضغط على أي مصطلح."
                    : "Click any dashed term or (?) for live data-aware explanations."}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={explainMode}
                onClick={toggleExplainMode}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  explainMode ? "bg-q-azure" : "bg-q-slate"
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform ${
                    explainMode
                      ? isAr
                        ? "-translate-x-4"
                        : "translate-x-4"
                      : isAr
                        ? "-translate-x-1"
                        : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="my-1.5 border-t border-q-subtle" />

          {/* Unified Learning & Discovery Destinations */}
          <div className="space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setActiveMode("guide");
                setOpen(false);
              }}
              className={`flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-start transition ${
                isGuideActive
                  ? "bg-q-subtle text-q-azureDeep"
                  : "text-q-obsidian hover:bg-q-canvas"
              }`}
            >
              <Compass className="mt-0.5 h-4 w-4 shrink-0 text-q-azure" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>{isAr ? "استكشف النظام تفاعليًا" : "Interactive System Guide"}</span>
                  <span className="rounded-full bg-q-surface px-1.5 py-0.5 font-mono text-[9.5px] text-q-azureDeep">
                    {isAr ? "5 محطات" : "5 Labs"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-q-inkSecondary">
                  {isAr
                    ? "جرّب مسار البيانات، الشموع، التراجع، MST وRRG بيدك"
                    : "Hands-on pipeline, candles, drawdown, MST/RRG & SMA"}
                </p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setLearningModalOpen(true);
                setOpen(false);
              }}
              className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-start text-q-obsidian transition hover:bg-q-canvas"
            >
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-q-azure" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>{isAr ? "المختبر التعليمي الكمّي" : "Quantitative Learning Lab"}</span>
                  <span className="rounded-full bg-q-canvas px-1.5 py-0.5 font-mono text-[9.5px] text-q-inkSecondary">
                    {isAr ? "8 دروس" : "8 Modules"}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-q-inkSecondary">
                  {isAr
                    ? "8 استراتيجيات كمّية مع صياغتها الرياضية ومنزلقات حيّة"
                    : "8 canonical strategies with formulas & live parameter lab"}
                </p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setPlaybookOpen(true);
                setOpen(false);
              }}
              className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-start text-q-obsidian transition hover:bg-q-canvas"
            >
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-q-azure" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold">
                  {isAr ? "مسارات البدء السريع" : "Goal-Driven Playbooks"}
                </div>
                <p className="mt-0.5 text-[11px] text-q-inkSecondary">
                  {isAr
                    ? "4 أسئلة عملية تفتح لك العدسة المناسبة فورًا"
                    : "4 one-click workflows tailored to common questions"}
                </p>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                if (activeMode === "guide") setActiveMode("studio");
                setExplainMode(true);
                window.setTimeout(() => startTour(), 120);
              }}
              className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-start text-q-obsidian transition hover:bg-q-canvas"
            >
              <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-q-azure" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold">
                  {isAr ? "جولة سريعة على الواجهة" : "Quick 4-Step UI Tour"}
                </div>
                <p className="mt-0.5 text-[11px] text-q-inkSecondary">
                  {isAr
                    ? "تعريف مختصر بأهم مناطق قنطار خلال 30 ثانية"
                    : "30-second spotlight tour of the workbench"}
                </p>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
