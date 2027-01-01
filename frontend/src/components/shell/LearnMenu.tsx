import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Compass,
  GraduationCap,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import {
  AnchoredSurface,
  captureAnchorRect,
  type AnchorRect,
} from "@/components/ui/AnchoredSurface";
import { useExplainMode } from "@/contexts/ExplainModeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export function LearnMenu() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const { activeMode, setActiveMode, setLearningModalOpen } = useWorkspace();
  const {
    explainMode,
    toggleExplainMode,
    setExplainMode,
    setPlaybookOpen,
    startTour,
  } = useExplainMode();

  const [open, setOpen] = useState(false);
  const [anchorRect, setAnchorRect] = useState<AnchorRect | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const isGuideActive = activeMode === "guide";
  const isHighlighted = explainMode || isGuideActive;
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const handleToggle = () => {
    if (!open && triggerRef.current) {
      setAnchorRect(captureAnchorRect(triggerRef.current));
    }
    setOpen((v) => !v);
  };

  const destinations = [
    {
      id: "guide",
      icon: Compass,
      active: isGuideActive,
      title: isAr ? "استكشف النظام تفاعليًا" : "Interactive System Guide",
      desc: isAr
        ? "مسار البيانات، الشموع، فخ التراجع، MST وRRG بيدك"
        : "Hands-on pipeline, candles, drawdown, MST/RRG & SMA",
      badge: isAr ? "5 محطات" : "5 LABS",
      run: () => {
        setActiveMode("guide");
        setOpen(false);
      },
    },
    {
      id: "lab",
      icon: BookOpen,
      active: false,
      title: isAr ? "المختبر التعليمي الكمّي" : "Quantitative Learning Lab",
      desc: isAr
        ? "8 استراتيجيات مرجعية بالصياغة الرياضية ومنزلقات حيّة"
        : "8 canonical strategies with formulas & live parameter lab",
      badge: isAr ? "8 دروس" : "8 MODULES",
      run: () => {
        setLearningModalOpen(true);
        setOpen(false);
      },
    },
    {
      id: "playbooks",
      icon: Sparkles,
      active: false,
      title: isAr ? "مسارات البدء السريع" : "Goal-Driven Playbooks",
      desc: isAr
        ? "4 أسئلة عملية تفتح لك العدسة المناسبة مع الشرح التلقائي"
        : "4 one-click workflows tailored to common research questions",
      badge: isAr ? "4 مسارات" : "4 FLOWS",
      run: () => {
        setPlaybookOpen(true);
        setOpen(false);
      },
    },
    {
      id: "tour",
      icon: PlayCircle,
      active: false,
      title: isAr ? "جولة سريعة على الواجهة" : "Quick 4-Step UI Tour",
      desc: isAr
        ? "تعريف مختصر بأهم مناطق قنطار خلال 30 ثانية"
        : "30-second spotlight walkthrough of the workbench",
      badge: isAr ? "30 ثانية" : "30 SEC",
      run: () => {
        setOpen(false);
        if (activeMode === "guide") setActiveMode("studio");
        setExplainMode(true);
        window.setTimeout(() => startTour(), 120);
      },
    },
  ];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-tour="explain-toggle"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={handleToggle}
        className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
          isHighlighted
            ? "border-q-azure/45 bg-q-subtle text-q-azureDeep hover:border-q-azure"
            : "border-q-slate bg-q-surface text-q-obsidian hover:border-q-azure/60 hover:bg-q-subtle/60"
        }`}
        title={
          isAr
            ? "مركز التعلم ووضع الشرح (Shift+?)"
            : "Learning & Explain Center (Shift+?)"
        }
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

      <AnchoredSurface
        open={open}
        onClose={() => setOpen(false)}
        anchorRect={anchorRect}
        triggerEl={triggerRef.current}
        width={372}
        maxHeight={560}
        backdrop="none"
        dir={isAr ? "rtl" : "ltr"}
        zIndexClass="z-50"
        ariaLabel={isAr ? "مركز التعلم ووضع الشرح" : "Learning & Explain Center"}
      >
        {/* Seamless #EAF4FF Top Control Band (merges with AnchoredSurface top SVG caret) */}
        <div className="border-b border-q-slate bg-q-canvas px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-bold text-q-obsidian">
                  {isAr ? "وضع الشرح الحي" : "Live Explain Mode"}
                </span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[9.5px] font-bold ${
                    explainMode
                      ? "bg-q-azure/15 text-q-azureDeep"
                      : "bg-q-surface text-q-inkMuted"
                  }`}
                >
                  {explainMode ? (isAr ? "مفعّل" : "ON") : isAr ? "متوقف" : "OFF"}
                </span>
                <kbd
                  dir="ltr"
                  className="rounded border border-q-slate bg-q-surface px-1 py-0.5 font-mono text-[9.5px] font-medium text-q-inkMuted"
                >
                  Shift+?
                </kbd>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-q-inkSecondary">
                {isAr
                  ? "اضغط أي مصطلح أو علامة (?) لعرض بطاقة شرح فورية مرتبطة بأرقامك الحيّة."
                  : "Click any dashed term or (?) for instant data-aware concept cards."}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={explainMode}
              onClick={toggleExplainMode}
              className={`relative mt-0.5 inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition-colors ${
                explainMode ? "bg-q-azure" : "bg-q-slate"
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                  explainMode
                    ? isAr
                      ? "-translate-x-5"
                      : "translate-x-5"
                    : isAr
                      ? "-translate-x-1"
                      : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </div>

        {/* 4 Tactile Learning Destinations */}
        <div className="space-y-1 bg-q-surface p-2.5">
          {destinations.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.run}
                className={`group flex w-full items-start gap-3 rounded-2xl border p-2.5 text-start transition ${
                  item.active
                    ? "border-q-azure/45 bg-q-subtle/75 text-q-azureDeep"
                    : "border-transparent hover:border-q-slate/80 hover:bg-q-canvas/85"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    item.active
                      ? "bg-q-azure text-white"
                      : "bg-q-obsidian text-q-powder group-hover:bg-q-azure group-hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-q-obsidian">
                      {item.title}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold ${
                        isAr ? "tracking-normal" : "font-mono"
                      } ${
                        item.active
                          ? "bg-q-surface text-q-azureDeep"
                          : "bg-q-canvas text-q-inkSecondary group-hover:bg-q-surface"
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-q-inkSecondary">
                    {item.desc}
                  </p>
                </div>
                <ArrowIcon
                  className={`mt-2 h-3.5 w-3.5 shrink-0 text-q-inkMuted opacity-0 transition-all group-hover:text-q-azure group-hover:opacity-100 ${
                    isAr
                      ? "group-hover:-translate-x-0.5"
                      : "group-hover:translate-x-0.5"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Slim Keycap Footer */}
        <div className="flex items-center justify-between border-t border-q-slate/80 bg-q-canvas/70 px-3.5 py-2 text-[10px] text-q-inkMuted">
          <span className="inline-flex items-center gap-1">
            <GraduationCap className="h-3 w-3 text-q-azure" />
            <span>{isAr ? "مركز التعلم التفاعلي — قنطار" : "Quintal Learning Hub"}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd
              dir="ltr"
              className="rounded border border-q-slate bg-q-surface px-1 py-0.2 font-mono text-[9.5px] text-q-obsidian"
            >
              Esc
            </kbd>
            <span>{isAr ? "إغلاق" : "Close"}</span>
          </span>
        </div>
      </AnchoredSurface>
    </>
  );
}
