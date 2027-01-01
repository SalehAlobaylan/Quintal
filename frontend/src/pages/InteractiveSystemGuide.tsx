import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  GraduationCap,
  PlayCircle,
} from "lucide-react";
import { CandlestickLab } from "@/components/guide/CandlestickLab";
import { DrawdownPredictLab } from "@/components/guide/DrawdownPredictLab";
import { MarketLensesLab } from "@/components/guide/MarketLensesLab";
import { SmaChallengeLab } from "@/components/guide/SmaChallengeLab";
import { SystemPipelineLab } from "@/components/guide/SystemPipelineLab";
import { useExplainMode } from "@/contexts/ExplainModeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export function InteractiveSystemGuide() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const { setActiveMode, setLearningModalOpen } = useWorkspace();
  const { setExplainMode, startTour } = useExplainMode();
  const [completedStations, setCompletedStations] = useState<Record<string, boolean>>({});

  const markDone = (key: string) => {
    setCompletedStations((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const doneCount = Object.keys(completedStations).length;
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const navItems = [
    { id: "st-pipeline", key: "pipeline", num: "01", ar: "تدفق النظام", en: "System Pipeline" },
    { id: "st-candles", key: "candles", num: "02", ar: "تشريح الشمعة", en: "Candlesticks" },
    { id: "st-drawdown", key: "drawdown", num: "03", ar: "التراجع الأقصى", en: "Drawdown" },
    { id: "st-lenses", key: "lenses", num: "04", ar: "MST و RRG", en: "MST & RRG" },
    { id: "st-sma", key: "sma", num: "05", ar: "تحدي SMA", en: "SMA Challenge" },
  ];

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Hero Banner */}
      <div className="q-obsidian-card relative overflow-hidden p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-q-azure/20 px-3 py-1 font-mono text-[10.5px] font-semibold text-q-powder">
              <Compass className="h-3.5 w-3.5" />
              {isAr
                ? "استكشف «قنطار» تفاعليًا // تعلّم بالممارسة المباشرة"
                : "INTERACTIVE QUINTAL STUDIO // LEARN BY DIRECT MANIPULATION"}
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-q-surface sm:text-3xl">
              {isAr
                ? "افهم النظام ومكوناته الحقيقية بيدك في 5 محطات حيّة"
                : "Understand Quintal's System & Real Components in 5 Hands-On Stations"}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
              {isAr
                ? "كل محطة هنا نسخة مصغّرة ومعزولة تمامًا من أدوات قنطار الحقيقية — حرّك المنزلقات، جرّب الأزمات، وتوقّع النتائج دون أن تؤثر على مساحة عملك."
                : "Every station is a state-isolated, live slice of Quintal's real instruments — drag sliders, trigger crises, and test intuition with zero side effects."}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2.5">
            <button
              type="button"
              onClick={() => setActiveMode("studio")}
              className="inline-flex items-center gap-1.5 rounded-full bg-q-surface px-4 py-2 text-xs font-semibold text-q-obsidian transition hover:bg-q-powder"
            >
              <BackIcon className="h-3.5 w-3.5" />
              <span>{isAr ? "العودة لمساحة العمل" : "Back to Workbench"}</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLearningModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-q-obsidianBorder bg-q-obsidianSurface px-3.5 py-1.5 text-[11px] font-semibold text-q-powder transition hover:border-q-azure"
              >
                <BookOpen className="h-3.5 w-3.5 text-q-azure" />
                {isAr ? "المختبر التعليمي (8 دروس)" : "Learning Lab (8 Modules)"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveMode("studio");
                  setExplainMode(true);
                  window.setTimeout(() => startTour(), 120);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-q-obsidianBorder bg-q-obsidianSurface px-3.5 py-1.5 text-[11px] font-semibold text-q-powder transition hover:border-q-azure"
              >
                <PlayCircle className="h-3.5 w-3.5 text-q-azure" />
                {isAr ? "جولة سريعة على الواجهة" : "4-Step UI Tour"}
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Station Jump Pills + Progress Counter */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-q-obsidianBorder pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {navItems.map((item) => {
              const done = Boolean(completedStations[item.key]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                    done
                      ? "border-q-positive/40 bg-q-positive/20 text-emerald-200"
                      : "border-q-obsidianBorder bg-q-obsidianSurface text-slate-200 hover:border-q-azure"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                  ) : (
                    <span className="font-mono text-[10px] text-q-powder">{item.num}</span>
                  )}
                  <span>{isAr ? item.ar : item.en}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-q-obsidianSurface px-3 py-1 font-mono text-[11px] text-q-powder">
            <GraduationCap className="h-3.5 w-3.5 text-q-azure" />
            <span>
              {isAr ? `${doneCount} / 5 محطات مُجرَّبة` : `${doneCount} / 5 stations explored`}
            </span>
          </div>
        </div>
      </div>

      {/* 5 Hands-On Interactive Stations */}
      <section id="st-pipeline" className="scroll-mt-20">
        <SystemPipelineLab isAr={isAr} onInteract={() => markDone("pipeline")} />
      </section>

      <section id="st-candles" className="scroll-mt-20">
        <CandlestickLab isAr={isAr} onInteract={() => markDone("candles")} />
      </section>

      <section id="st-drawdown" className="scroll-mt-20">
        <DrawdownPredictLab isAr={isAr} onInteract={() => markDone("drawdown")} />
      </section>

      <section id="st-lenses" className="scroll-mt-20">
        <MarketLensesLab isAr={isAr} onInteract={() => markDone("lenses")} />
      </section>

      <section id="st-sma" className="scroll-mt-20">
        <SmaChallengeLab isAr={isAr} onInteract={() => markDone("sma")} />
      </section>
    </div>
  );
}
