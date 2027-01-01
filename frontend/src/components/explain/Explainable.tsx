import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  HelpCircle,
  Lightbulb,
  Sigma,
  Sparkles,
  X,
} from "lucide-react";
import { ConceptSchematic } from "@/components/explain/ConceptSchematics";
import {
  AnchoredSurface,
  captureAnchorRect,
  type AnchorRect,
} from "@/components/ui/AnchoredSurface";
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

type InspectorTab = "decision" | "formula";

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
  const instanceKey = useId();
  const {
    explainMode,
    activeConceptKey,
    instantConceptSwitch,
    openConceptCard,
    closeConceptCard,
  } = useExplainMode();
  const { lang } = useLanguage();
  const { setLearningModalOpen } = useWorkspace();
  const isAr = lang === "ar";
  const concept = CONCEPT_REGISTRY[id];

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [anchorRect, setAnchorRect] = useState<AnchorRect | null>(null);
  const [tab, setTab] = useState<InspectorTab>("decision");
  const [copiedFormula, setCopiedFormula] = useState(false);

  const active = explainMode || alwaysVisible;
  const isOpen = active && activeConceptKey === instanceKey;

  useEffect(() => {
    if (!isOpen) {
      setTab("decision");
      setCopiedFormula(false);
    }
  }, [isOpen]);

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

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isOpen) {
      closeConceptCard(instanceKey);
    } else {
      setAnchorRect(captureAnchorRect(e.currentTarget));
      openConceptCard(instanceKey);
    }
  };

  const handleCopyFormula = () => {
    if (!concept.formula) return;
    navigator.clipboard?.writeText(concept.formula.expr);
    setCopiedFormula(true);
    window.setTimeout(() => setCopiedFormula(false), 1600);
  };

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-label={isAr ? `شرح ${concept.titleAr}` : `Explain ${concept.titleEn}`}
        className={`group inline-flex items-center gap-1 rounded-md border-b border-dashed px-1 -mx-1 transition focus:outline-none focus:ring-2 focus:ring-q-azure/40 ${
          isOpen
            ? tone === "dark"
              ? "border-q-azure bg-q-azure/25 text-white"
              : "border-q-azure bg-q-azure/12 text-q-azureDeep"
            : tone === "dark"
              ? "border-q-powder/70 hover:border-q-azure hover:bg-white/[0.06]"
              : "border-q-azure/70 hover:border-q-azureDeep hover:bg-q-azure/[0.06]"
        } ${className}`}
      >
        <span>{children}</span>
        <HelpCircle
          className={`h-3 w-3 shrink-0 transition-transform duration-150 ${
            isOpen ? "scale-110" : "group-hover:scale-105"
          } ${
            tone === "dark"
              ? isOpen
                ? "text-white"
                : "text-q-powder/80 group-hover:text-white"
              : "text-q-azure group-hover:text-q-azureDeep"
          }`}
        />
      </button>

      <AnchoredSurface
        open={isOpen}
        onClose={() => closeConceptCard(instanceKey)}
        anchorRect={anchorRect}
        triggerEl={triggerRef.current}
        width={376}
        maxHeight={540}
        backdrop="none"
        instant={instantConceptSwitch}
        dir={isAr ? "rtl" : "ltr"}
        zIndexClass="z-[70]"
        ariaLabel={isAr ? concept.titleAr : concept.titleEn}
      >
        {/* Frosted Inspector Header Band */}
        <div className="flex items-start justify-between gap-2.5 border-b border-q-slate/85 bg-q-canvas/95 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full border border-q-powder/80 bg-q-surface px-2 py-0.5 font-mono text-[9.5px] font-semibold text-q-azureDeep">
                <Sparkles className="h-2.5 w-2.5 text-q-azure" />
                <bdi dir="ltr">{concept.canonicalEn}</bdi>
              </span>
            </div>
            <h4 className="mt-1.5 text-[14px] font-bold leading-snug text-q-obsidian">
              {isAr ? concept.titleAr : concept.titleEn}
            </h4>
          </div>
          <button
            type="button"
            onClick={() => closeConceptCard(instanceKey)}
            className="shrink-0 rounded-full border border-transparent p-1.5 text-q-inkMuted transition hover:border-q-slate hover:bg-q-surface hover:text-q-obsidian"
            aria-label={isAr ? "إغلاق" : "Close"}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Scrollable Scientific Inspector Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5 text-start text-q-obsidian">
          {/* Lead with Live Data Reading when active numbers exist */}
          {liveNote && (
            <div className="rounded-xl border border-q-azure/25 border-s-[3px] border-s-q-azure bg-q-subtle/75 px-3 py-2.5">
              <div className="mb-0.5 flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-wide text-q-azureDeep">
                <span className="h-1.5 w-1.5 rounded-full bg-q-azure" />
                <span>{isAr ? "قراءة رقمك الحالي" : "YOUR LIVE READING"}</span>
              </div>
              <p className="text-[12px] font-medium leading-relaxed text-q-obsidian">
                {liveNote}
              </p>
            </div>
          )}

          {/* Layer 1: Crisp 1-Sentence Plain Meaning */}
          <p className="text-[12.5px] leading-relaxed text-q-obsidian/95">
            {isAr ? concept.summaryAr : concept.summaryEn}
          </p>

          {/* Layer 2: Deterministic Micro-SVG Schematic */}
          {concept.schematic && (
            <ConceptSchematic kind={concept.schematic} isAr={isAr} />
          )}

          {/* Layer 3: Compact Segmented Progressive Disclosure (Decision vs Formula) */}
          <div className="pt-0.5">
            {concept.formula && (
              <div className="mb-2.5 inline-flex rounded-full border border-q-slate bg-q-canvas p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTab("decision")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                    tab === "decision"
                      ? "bg-q-obsidian text-q-surface shadow-sm"
                      : "text-q-inkSecondary hover:text-q-obsidian"
                  }`}
                >
                  <Lightbulb className="h-3 w-3" />
                  <span>{isAr ? "لماذا يهم؟" : "Decision"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("formula")}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                    tab === "formula"
                      ? "bg-q-obsidian text-q-surface shadow-sm"
                      : "text-q-inkSecondary hover:text-q-obsidian"
                  }`}
                >
                  <Sigma className="h-3 w-3" />
                  <span>{isAr ? "المعادلة" : "Formula"}</span>
                </button>
              </div>
            )}

            {tab === "decision" ? (
              <div className="space-y-2 text-[11.5px] leading-relaxed">
                <p className="text-q-inkSecondary">
                  <span className="font-semibold text-q-obsidian">
                    {isAr ? "أثره على القرار: " : "Why it matters: "}
                  </span>
                  {isAr ? concept.whyItMattersAr : concept.whyItMattersEn}
                </p>
                <div className="flex items-start gap-2 rounded-xl border border-q-warning/25 bg-q-warningBg/65 px-2.5 py-2 text-[11px] text-q-obsidian">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-q-warning" />
                  <span>{isAr ? concept.caveatAr : concept.caveatEn}</span>
                </div>
              </div>
            ) : (
              concept.formula && (
                <div className="overflow-hidden rounded-2xl border border-q-obsidianBorder bg-q-obsidian text-q-surface">
                  <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-q-powder/75">
                      {isAr ? "الصياغة الرياضية" : "FORMULA"}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyFormula}
                      className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-q-powder transition hover:bg-white/20"
                    >
                      {copiedFormula ? (
                        <Check className="h-2.5 w-2.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-2.5 w-2.5" />
                      )}
                      <span>
                        {copiedFormula
                          ? isAr
                            ? "تم النسخ"
                            : "Copied"
                          : isAr
                            ? "نسخ"
                            : "Copy"}
                      </span>
                    </button>
                  </div>
                  <div className="p-3">
                    <div
                      dir="ltr"
                      className="overflow-x-auto font-mono text-[11.5px] font-semibold text-q-powder"
                    >
                      {concept.formula.expr}
                    </div>
                    <div className="mt-2.5 space-y-1.5 border-t border-q-obsidianBorder pt-2 text-[10.5px] text-slate-300">
                      {concept.formula.vars.map((v) => (
                        <div key={v.sym} className="flex items-baseline gap-2">
                          <span
                            dir="ltr"
                            className="shrink-0 font-mono font-semibold text-q-azure"
                          >
                            {v.sym}
                          </span>
                          <span>{isAr ? v.ar : v.en}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </div>

        {/* Crisp Footer Bar */}
        <div className="flex items-center justify-between gap-2 border-t border-q-slate/80 bg-q-canvas/75 px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] text-q-inkMuted">
            <kbd
              dir="ltr"
              className="rounded border border-q-slate bg-q-surface px-1.5 py-0.5 font-mono text-[9.5px]"
            >
              Esc
            </kbd>
            <span>{isAr ? "إغلاق" : "Close"}</span>
          </div>

          {concept.hasLearningLab && (
            <button
              type="button"
              onClick={() => {
                closeConceptCard(instanceKey);
                setLearningModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-q-obsidian px-3 py-1 text-[11px] font-semibold text-q-surface transition hover:bg-q-azure"
            >
              <BookOpen className="h-3 w-3 text-q-powder" />
              <span>{isAr ? "جرّبها في المختبر" : "Try in Lab"}</span>
              <ArrowIcon className="h-3 w-3" />
            </button>
          )}
        </div>
      </AnchoredSurface>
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
