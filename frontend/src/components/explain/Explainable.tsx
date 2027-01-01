import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Sigma,
  Sparkles,
  X,
} from "lucide-react";
import { ConceptSchematic } from "@/components/explain/ConceptSchematics";
import { useExplainMode } from "@/contexts/ExplainModeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { CONCEPT_REGISTRY, type ConceptId } from "@/explain/registry";

interface ExplainableProps {
  id: ConceptId;
  children: ReactNode;
  value?: number;
  secondaryValue?: number;
  benchmark?: number;
  ticker?: string;
  tone?: "light" | "dark";
  alwaysVisible?: boolean;
  className?: string;
}

export function Explainable({
  id,
  children,
  value,
  secondaryValue,
  benchmark,
  ticker,
  tone = "light",
  alwaysVisible = false,
  className = "",
}: ExplainableProps) {
  const { explainMode } = useExplainMode();
  const { lang } = useLanguage();
  const { setLearningModalOpen } = useWorkspace();
  const isAr = lang === "ar";
  const concept = CONCEPT_REGISTRY[id];

  const [open, setOpen] = useState(false);
  const [showFormula, setShowFormula] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 100, left: 100 });

  const active = explainMode || alwaysVisible;

  useEffect(() => {
    if (!active && open) setOpen(false);
  }, [active, open]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const cardW = 340;
    const cardH = 380;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = isAr ? rect.right - cardW : rect.left;
    left = Math.max(12, Math.min(vw - cardW - 12, left));

    let top = rect.bottom + 8;
    if (top + cardH > vh - 12) {
      top = Math.max(12, rect.top - cardH - 8);
    }
    setPos({ top, left });
  }, [open, isAr, showFormula]);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        cardRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!active || !concept) {
    return <>{children}</>;
  }

  const liveNote = concept.interpret?.({
    value,
    secondaryValue,
    benchmark,
    ticker,
    isAr,
  });

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        aria-label={isAr ? `شرح ${concept.titleAr}` : `Explain ${concept.titleEn}`}
        className={`group inline-flex items-center gap-1 rounded-md border-b border-dashed transition focus:outline-none focus:ring-2 focus:ring-q-azure/40 ${
          tone === "dark"
            ? "border-q-powder/70 hover:border-q-azure"
            : "border-q-azure/70 hover:border-q-azureDeep"
        } ${className}`}
      >
        <span>{children}</span>
        <HelpCircle
          className={`h-3 w-3 shrink-0 transition ${
            tone === "dark"
              ? "text-q-powder/80 group-hover:text-white"
              : "text-q-azure group-hover:text-q-azureDeep"
          }`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={cardRef}
            dir={isAr ? "rtl" : "ltr"}
            role="dialog"
            aria-label={isAr ? concept.titleAr : concept.titleEn}
            style={{ top: pos.top, left: pos.left, width: 340 }}
            className="fixed z-[70] max-h-[82vh] overflow-y-auto rounded-2xl border border-q-slate bg-q-surface p-4 text-start text-q-obsidian shadow-2xl ring-1 ring-q-obsidian/5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-q-subtle px-2 py-0.5 font-mono text-[9.5px] font-semibold text-q-azureDeep">
                  <Sparkles className="h-2.5 w-2.5" />
                  <bdi dir="ltr">{concept.canonicalEn}</bdi>
                </span>
                <h4 className="mt-1.5 text-sm font-bold text-q-obsidian">
                  {isAr ? concept.titleAr : concept.titleEn}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-q-inkMuted hover:bg-q-canvas hover:text-q-obsidian"
                aria-label={isAr ? "إغلاق" : "Close"}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Layer 1: 1-Line Plain Meaning */}
            <p className="mt-2 text-xs leading-relaxed text-q-obsidian">
              {isAr ? concept.summaryAr : concept.summaryEn}
            </p>

            {/* Layer 2: Live Data-Aware Reading (when live numbers are passed) */}
            {liveNote && (
              <div className="mt-2.5 rounded-xl border border-q-azure/25 bg-q-subtle/90 px-3 py-2 text-[11.5px] font-medium leading-relaxed text-q-obsidian">
                <div className="mb-0.5 font-mono text-[9.5px] font-semibold uppercase text-q-azureDeep">
                  {isAr ? "قراءة رقمك الحالي" : "YOUR LIVE READING"}
                </div>
                {liveNote}
              </div>
            )}

            {/* Layer 3: Deterministic Micro-SVG Schematic */}
            {concept.schematic && (
              <div className="mt-3">
                <ConceptSchematic kind={concept.schematic} isAr={isAr} />
              </div>
            )}

            {/* Why it matters + Scientific Caveat */}
            <div className="mt-3 space-y-2 text-[11.5px] leading-relaxed">
              <div className="rounded-xl bg-q-canvas/85 px-3 py-2 text-q-inkSecondary">
                <span className="font-semibold text-q-obsidian">
                  {isAr ? "لماذا يهم القرار؟ " : "Why it matters: "}
                </span>
                {isAr ? concept.whyItMattersAr : concept.whyItMattersEn}
              </div>
              <div className="flex items-start gap-1.5 rounded-xl border border-q-warning/25 bg-q-warningBg/70 px-2.5 py-1.5 text-[11px] text-q-obsidian">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-q-warning" />
                <span>{isAr ? concept.caveatAr : concept.caveatEn}</span>
              </div>
            </div>

            {/* Layer 4: Collapsible Pro Formula + Interactive Learning Lab Link */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-q-slate/70 pt-2.5">
              {concept.formula ? (
                <button
                  type="button"
                  onClick={() => setShowFormula((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-full border border-q-slate bg-q-canvas px-2.5 py-1 text-[11px] font-medium text-q-obsidian transition hover:border-q-azure"
                >
                  <Sigma className="h-3 w-3 text-q-azure" />
                  <span>{isAr ? "المعادلة للمتخصص" : "Pro Formula"}</span>
                  {showFormula ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>
              ) : (
                <span />
              )}

              {concept.hasLearningLab && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setLearningModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-q-obsidian px-3 py-1 text-[11px] font-semibold text-q-surface transition hover:bg-q-azure"
                >
                  <BookOpen className="h-3 w-3 text-q-powder" />
                  <span>{isAr ? "جرّبها في المختبر" : "Try in Lab"}</span>
                </button>
              )}
            </div>

            {showFormula && concept.formula && (
              <div className="mt-2.5 rounded-xl bg-q-obsidian p-3 text-q-surface">
                <div
                  dir="ltr"
                  className="overflow-x-auto font-mono text-[11px] font-semibold text-q-powder"
                >
                  {concept.formula.expr}
                </div>
                <div className="mt-2 space-y-1 border-t border-q-obsidianBorder pt-2 text-[10.5px] text-slate-300">
                  {concept.formula.vars.map((v) => (
                    <div key={v.sym} className="flex items-baseline gap-2">
                      <span dir="ltr" className="font-mono font-semibold text-q-azure">
                        {v.sym}
                      </span>
                      <span>{isAr ? v.ar : v.en}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

interface ChartPlainNarrativeProps {
  textAr: string;
  textEn: string;
  conceptId?: ConceptId;
  value?: number;
  benchmark?: number;
  ticker?: string;
}

export function ChartPlainNarrative({
  textAr,
  textEn,
  conceptId,
  value,
  benchmark,
  ticker,
}: ChartPlainNarrativeProps) {
  const { explainMode } = useExplainMode();
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  if (!explainMode) return null;

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-q-azure/25 bg-gradient-to-r from-q-subtle/90 via-q-canvas/90 to-q-subtle/70 px-3.5 py-2 text-xs text-q-obsidian">
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-q-azure" />
        <p className="leading-relaxed">
          <span className="font-semibold text-q-azureDeep">
            {isAr ? "اقرأ هذا الرسم: " : "Chart in plain English: "}
          </span>
          {isAr ? textAr : textEn}
        </p>
      </div>
      {conceptId && (
        <Explainable
          id={conceptId}
          value={value}
          benchmark={benchmark}
          ticker={ticker}
          className="shrink-0 text-[11px] font-semibold text-q-azureDeep"
        >
          {isAr ? "افهم الطريقة" : "How it works"}
        </Explainable>
      )}
    </div>
  );
}
