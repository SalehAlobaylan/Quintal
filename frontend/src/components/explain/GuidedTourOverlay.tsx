import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles, X } from "lucide-react";
import { TOTAL_TOUR_STEPS, useExplainMode } from "@/contexts/ExplainModeContext";
import { useLanguage } from "@/contexts/LanguageContext";

interface TourStepDef {
  selector: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
}

const TOUR_STEPS: TourStepDef[] = [
  {
    selector: '[data-tour="modes"]',
    titleAr: "1. ثلاث شاشات متكاملة لدورة البحث",
    titleEn: "1. Three Focused Research Modes",
    bodyAr:
      "تنقّل بين «السوق والاقتصاد» لفهم حركة الأسهم، و«الاستوديو البحثي» لاختبار استراتيجياتك، و«المقارنة والتقارير» لتصدير خلاصة موثقة.",
    bodyEn:
      "Move smoothly between Market & Macro to read structure, Research Studio to test ideas, and Compare & Briefs to export reports.",
  },
  {
    selector: '[data-tour="explain-toggle"]',
    titleAr: "2. وضع الشرح والتعلم (اختياري بالكامل)",
    titleEn: "2. Toggleable Explain Mode (Shift + ?)",
    bodyAr:
      "شغّله لتظهر لك علامات الشرح التفاعلي وسطر «اقرأ هذا الرسم» في كل مكان — وأوقفه متى شئت للعودة لسطح المتخصص الصافي.",
    bodyEn:
      "Turn it ON for interactive 4-layer concept cards and plain-English chart captions — turn it OFF for pure specialist density.",
  },
  {
    selector: '[data-tour="main-stage"]',
    titleAr: "3. كل رسمة ومنزلق حي وتفاعلي",
    titleEn: "3. Live Interactive Stage",
    bodyAr:
      "حرّك المنزلقات، اضغط أي سهم لتبديل السياق، أو مرّر شريط الزمن لمشاهدة كيف تتبدل السيولة والارتباطات عبر الدورات.",
    bodyEn:
      "Adjust sliders, click any ticker to switch context, or scrub history to watch leadership and correlations shift.",
  },
  {
    selector: '[data-tour="command-palette"]',
    titleAr: "4. لوحة الأوامر السريعة (⌘K) والمساعد",
    titleEn: "4. Command Palette (⌘K) & MCP Copilot",
    bodyAr:
      "اقفز لأي سهم سعودي أو أداة تحليلية أو خادم MCP فورًا من لوحة المفاتيح دون البحث في القوائم.",
    bodyEn:
      "Jump straight to any TASI ticker, workbench mode, or MCP tool from your keyboard.",
  },
];

export function GuidedTourOverlay() {
  const { tourActive, tourStep, nextTourStep, prevTourStep, endTour } = useExplainMode();
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const [rect, setRect] = useState<DOMRect | null>(null);

  const step = TOUR_STEPS[tourStep] ?? TOUR_STEPS[0];

  useEffect(() => {
    if (!tourActive) return;
    const measure = () => {
      const el = document.querySelector(step.selector) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        setRect(el.getBoundingClientRect());
      } else {
        setRect(null);
      }
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [tourActive, step.selector]);

  if (!tourActive) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = 340;
  const pad = 8;

  const cardTop = rect
    ? rect.bottom + 16 + 190 < vh
      ? rect.bottom + 16
      : Math.max(16, rect.top - 200)
    : Math.max(80, vh / 2 - 100);

  const cardLeft = rect
    ? Math.max(12, Math.min(vw - cardW - 12, isAr ? rect.right - cardW : rect.left))
    : Math.max(12, vw / 2 - cardW / 2);

  const NextIcon = isAr ? ArrowLeft : ArrowRight;
  const PrevIcon = isAr ? ArrowRight : ArrowLeft;

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true">
      {/* Subtle Backdrop */}
      <div
        className="fixed inset-0 bg-q-obsidian/45 backdrop-blur-[1px]"
        onClick={() => endTour(false)}
      />

      {/* Spotlight Ring around Target Element */}
      {rect && (
        <div
          style={{
            top: Math.max(4, rect.top - pad),
            left: Math.max(4, rect.left - pad),
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
          }}
          className="pointer-events-none fixed z-[81] rounded-2xl border-2 border-q-azure bg-white/5 shadow-[0_0_0_9999px_rgba(11,15,20,0.42)] transition-all duration-200"
        />
      )}

      {/* Floating Tour Card */}
      <div
        dir={isAr ? "rtl" : "ltr"}
        style={{ top: cardTop, left: cardLeft, width: cardW }}
        className="fixed z-[82] rounded-2xl border border-q-slate bg-q-surface p-4 text-start shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-q-subtle px-2.5 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep">
            <Sparkles className="h-3 w-3" />
            <bdi dir="ltr">
              {tourStep + 1} / {TOTAL_TOUR_STEPS}
            </bdi>
          </span>
          <button
            type="button"
            onClick={() => endTour(false)}
            className="rounded-lg p-1 text-q-inkMuted hover:bg-q-canvas hover:text-q-obsidian"
            aria-label={isAr ? "تخطي الجولة" : "Skip tour"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-2.5 text-sm font-bold text-q-obsidian">
          {isAr ? step.titleAr : step.titleEn}
        </h3>
        <p className="mt-1.5 text-xs leading-relaxed text-q-inkSecondary">
          {isAr ? step.bodyAr : step.bodyEn}
        </p>

        {/* Progress Bar */}
        <div className="mt-3.5 h-1 w-full overflow-hidden rounded-full bg-q-subtle">
          <div
            className="h-full rounded-full bg-q-azure transition-all duration-200"
            style={{ width: `${((tourStep + 1) / TOTAL_TOUR_STEPS) * 100}%` }}
          />
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => endTour(true)}
            className="text-[11px] font-medium text-q-inkMuted hover:text-q-obsidian"
          >
            {isAr ? "تخطي" : "Skip"}
          </button>

          <div className="flex items-center gap-1.5">
            {tourStep > 0 && (
              <button
                type="button"
                onClick={prevTourStep}
                className="inline-flex items-center gap-1 rounded-full border border-q-slate bg-q-canvas px-3 py-1.5 text-[11px] font-semibold text-q-obsidian hover:border-q-azure"
              >
                <PrevIcon className="h-3 w-3" />
                {isAr ? "السابق" : "Back"}
              </button>
            )}
            <button
              type="button"
              onClick={nextTourStep}
              className="inline-flex items-center gap-1 rounded-full bg-q-obsidian px-3.5 py-1.5 text-[11px] font-semibold text-q-surface hover:bg-q-azure"
            >
              <span>
                {tourStep === TOTAL_TOUR_STEPS - 1
                  ? isAr
                    ? "تم، ابدأ الاستكشاف"
                    : "Done, Explore"
                  : isAr
                    ? "التالي"
                    : "Next"}
              </span>
              {tourStep < TOTAL_TOUR_STEPS - 1 && <NextIcon className="h-3 w-3" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
