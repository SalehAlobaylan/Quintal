import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  FlaskConical,
  GitBranch,
  Landmark,
  PlayCircle,
  Sparkles,
  X,
} from "lucide-react";
import { useExplainMode } from "@/contexts/ExplainModeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export function PlaybookLauncher() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const {
    playbookOpen,
    setPlaybookOpen,
    setExplainMode,
    startTour,
    tourCompleted,
  } = useExplainMode();
  const {
    setActiveMode,
    setUniverseSubView,
    setMarketLens,
    setActiveTicker,
    setLearningModalOpen,
  } = useWorkspace();

  const [mounted, setMounted] = useState(playbookOpen);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (playbookOpen) {
      setMounted(true);
      setClosing(false);
    } else if (mounted) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setMounted(false);
        setClosing(false);
      }, 155);
      return () => window.clearTimeout(timer);
    }
  }, [playbookOpen, mounted]);

  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPlaybookOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mounted, setPlaybookOpen]);

  if (!mounted || typeof document === "undefined") return null;

  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const playbooks = [
    {
      id: "aramco-vs-tasi",
      icon: Activity,
      badgeAr: "مقارنة سريعة",
      badgeEn: "Quick Compare",
      titleAr: "هل أرامكو (2222.SR) متفوقة على تاسي الآن؟",
      titleEn: "Is Saudi Aramco (2222.SR) beating TASI right now?",
      descAr: "يفتح مخطط انتشار السيولة Beeswarm مع شرح حي لموقع السهم مقارنة بوسيط السلة.",
      descEn: "Opens the Beeswarm Breadth strip with a live plain-English reading vs basket median.",
      run: () => {
        setActiveTicker("2222.SR");
        setActiveMode("universe");
        setUniverseSubView("assets");
        setMarketLens("beeswarm");
        setExplainMode(true);
        setPlaybookOpen(false);
      },
    },
    {
      id: "concentration-mst",
      icon: GitBranch,
      badgeAr: "مخاطر التركز",
      badgeEn: "Risk & Correlation",
      titleAr: "أي أسهم تداول تتحرك معًا ككتلة واحدة؟",
      titleEn: "Which TASI stocks move together (concentration risk)?",
      descAr: "يفتح شبكة الارتباط MST لكشف أقوى الروابط بين الأسهم وتجنب التنويع الوهمي.",
      descEn: "Opens the Mantegna MST network to reveal tight pairwise correlations.",
      run: () => {
        setActiveMode("universe");
        setUniverseSubView("assets");
        setMarketLens("mst");
        setExplainMode(true);
        setPlaybookOpen(false);
      },
    },
    {
      id: "first-strategy",
      icon: FlaskConical,
      badgeAr: "60 ثانية · بدون كود",
      badgeEn: "60s · No Code",
      titleAr: "اختبر أول استراتيجية كمية وعدّل منزلقاتها فورًا",
      titleEn: "Test your first quantitative strategy with live sliders",
      descAr: "يفتح الاستوديو البحثي على استراتيجية SMA 20/50 مع شرح كل رقم في بطاقة الأداء.",
      descEn: "Opens Research Studio on SMA 20/50 with interactive explainers on every KPI.",
      run: () => {
        setActiveTicker("2222.SR");
        setActiveMode("studio");
        setExplainMode(true);
        setPlaybookOpen(false);
      },
    },
    {
      id: "sama-brent-macro",
      icon: Landmark,
      badgeAr: "الاقتصاد الكلي",
      badgeEn: "Saudi Macro",
      titleAr: "كيف تؤثر فائدة ساما وخام برنت على السوق؟",
      titleEn: "How do SAMA Repo & Brent Crude shape the TASI regime?",
      descAr: "يفتح ساعة الدورة الاقتصادية السعودية مع قراءة المرحلة الحالية وتأثيرها القطاعي.",
      descEn: "Opens the Saudi Macro Cycle Clock with current regime commentary.",
      run: () => {
        setActiveMode("universe");
        setUniverseSubView("macro");
        setExplainMode(true);
        setPlaybookOpen(false);
      },
    },
  ];

  return createPortal(
    <div
      dir={isAr ? "rtl" : "ltr"}
      className={`fixed inset-0 z-50 flex items-start justify-center bg-q-obsidian/45 px-4 pt-[9vh] backdrop-blur-[4px] ${
        closing ? "q-backdrop-exit" : "q-backdrop-enter"
      }`}
      onClick={() => setPlaybookOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? "مسارات البدء السريع" : "Goal-Driven Playbooks"}
        className={`w-full max-w-2xl overflow-hidden rounded-3xl border border-q-obsidianBorder/60 bg-q-surface shadow-[0_32px_90px_-20px_rgba(11,15,20,0.55)] ${
          closing ? "q-pop-exit" : "q-pop-enter"
        }`}
        style={
          {
            transformOrigin: "50% 0%",
            "--q-pop-y": "-10px",
          } as React.CSSProperties
        }
        onClick={(e) => e.stopPropagation()}
      >
        {/* Solid Deep Obsidian Header Band */}
        <div
          className="flex items-start justify-between gap-3 border-b border-q-obsidianBorder px-5 py-4 text-q-surface"
          style={{
            backgroundColor: "#0B0F14",
            backgroundImage:
              "radial-gradient(ellipse 64% 85% at 88% 0%, rgba(37, 132, 245, 0.2) 0%, rgba(11, 15, 20, 0) 72%)",
          }}
        >
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border border-q-obsidianBorder bg-q-obsidianSurface px-2.5 py-0.5 text-[10px] font-semibold text-q-powder ${
                isAr ? "tracking-normal" : "font-mono uppercase tracking-wider"
              }`}
            >
              <Compass className="h-3 w-3 text-q-azure" />
              {isAr ? "مسارات بحثية جاهزة · ابدأ بسؤال" : "GOAL-DRIVEN PLAYBOOKS · START WITH A QUESTION"}
            </span>
            <h2 className="mt-2 text-lg font-bold text-white">
              {isAr ? "من أين تريد أن تبدأ في قنطار اليوم؟" : "What would you like to explore in Quintal?"}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {isAr
                ? "اختر سؤالًا عمليًا ليجهّز لك قنطار العدسة المناسبة ويشغّل «وضع الشرح» تلقائيًا."
                : "Pick a practical question — Quintal opens the exact lens and enables Explain Mode automatically."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPlaybookOpen(false)}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
            aria-label={isAr ? "إغلاق" : "Close"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Actionable Goal Cards */}
        <div className="p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            {playbooks.map((pb) => {
              const Icon = pb.icon;
              return (
                <button
                  key={pb.id}
                  type="button"
                  onClick={pb.run}
                  className="group flex flex-col justify-between rounded-2xl border border-q-slate bg-q-canvas/65 p-3.5 text-start transition hover:border-q-azure hover:bg-q-subtle/60 hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-q-obsidian text-q-powder transition group-hover:bg-q-azure group-hover:text-white">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span
                        className={`rounded-full border border-q-slate/80 bg-q-surface px-2 py-0.5 text-[10px] font-medium text-q-inkSecondary ${
                          isAr ? "tracking-normal" : "font-mono"
                        }`}
                      >
                        {isAr ? pb.badgeAr : pb.badgeEn}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-xs font-bold leading-snug text-q-obsidian">
                      {isAr ? pb.titleAr : pb.titleEn}
                    </h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-q-inkSecondary">
                      {isAr ? pb.descAr : pb.descEn}
                    </p>
                  </div>
                  <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-q-azureDeep">
                    <span>{isAr ? "افتح هذا المسار" : "Launch Playbook"}</span>
                    <ArrowIcon
                      className={`h-3 w-3 transition-transform ${
                        isAr
                          ? "group-hover:-translate-x-0.5"
                          : "group-hover:translate-x-0.5"
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer: Interactive 8-Module Learning Lab + 4-Step Tour + Esc Hint */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-q-slate/80 bg-q-canvas/80 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPlaybookOpen(false);
                setLearningModalOpen(true);
              }}
              className="flex items-center gap-2 rounded-full bg-q-obsidian px-4 py-2 text-xs font-semibold text-q-surface transition hover:bg-q-azure"
            >
              <BookOpen className="h-3.5 w-3.5 text-q-powder" />
              <span>
                {isAr
                  ? "المختبر التعليمي الكمّي (8 دروس)"
                  : "Quantitative Learning Lab (8 Modules)"}
              </span>
            </button>

            <button
              type="button"
              onClick={startTour}
              className="flex items-center gap-1.5 rounded-full border border-q-slate bg-q-surface px-3.5 py-2 text-xs font-semibold text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
            >
              <PlayCircle className="h-3.5 w-3.5 text-q-azure" />
              <span>
                {isAr
                  ? tourCompleted
                    ? "إعادة الجولة (4 خطوات)"
                    : "جولة سريعة (4 خطوات)"
                  : tourCompleted
                    ? "Replay Tour (4 Steps)"
                    : "Quick Tour (4 Steps)"}
              </span>
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 text-[10.5px] text-q-inkMuted">
            <Sparkles className="h-3 w-3 text-q-azure" />
            <kbd
              dir="ltr"
              className="rounded border border-q-slate bg-q-surface px-1.5 py-0.5 font-mono text-[9.5px] text-q-obsidian"
            >
              Shift+?
            </kbd>
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
