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

  if (!playbookOpen) return null;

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-q-obsidian/35 px-4 pt-20 backdrop-blur-sm"
      onClick={() => setPlaybookOpen(false)}
    >
      <div
        dir={isAr ? "rtl" : "ltr"}
        className="w-full max-w-2xl overflow-hidden rounded-3xl border border-q-slate bg-q-surface p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-q-slate/80 pb-3.5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-q-subtle px-2.5 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep">
              <Compass className="h-3 w-3" />
              {isAr ? "مسارات بحثية جاهزة · ابدأ بسؤال" : "GOAL-DRIVEN PLAYBOOKS · START WITH A QUESTION"}
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-q-obsidian">
              {isAr ? "من أين تريد أن تبدأ في قنطار اليوم؟" : "What would you like to explore in Quintal?"}
            </h2>
            <p className="mt-0.5 text-xs text-q-inkSecondary">
              {isAr
                ? "اختر سؤالًا عمليًا ليجهّز لك قنطار الشاشة والعدسة المناسبة ويشغّل «وضع الشرح» تلقائيًا."
                : "Pick a practical question — Quintal opens the exact lens and enables Explain Mode automatically."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPlaybookOpen(false)}
            className="rounded-xl p-1.5 text-q-inkMuted hover:bg-q-canvas hover:text-q-obsidian"
            aria-label={isAr ? "إغلاق" : "Close"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Actionable Goal Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {playbooks.map((pb) => {
            const Icon = pb.icon;
            return (
              <button
                key={pb.id}
                type="button"
                onClick={pb.run}
                className="group flex flex-col justify-between rounded-2xl border border-q-slate bg-q-canvas/70 p-3.5 text-start transition hover:border-q-azure hover:bg-q-subtle/60 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-q-obsidian text-q-powder transition group-hover:bg-q-azure group-hover:text-white">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="rounded-full bg-q-surface px-2 py-0.5 font-mono text-[10px] font-medium text-q-inkSecondary">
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
                  <ArrowIcon className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer: Interactive 8-Module Learning Lab + 4-Step Self-Triggered Tour */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-q-slate/80 pt-3.5">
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
                ? "المختبر التعليمي التفاعلي (8 دروس كمية)"
                : "Interactive Learning Track (8 Modules)"}
            </span>
          </button>

          <button
            type="button"
            onClick={startTour}
            className="flex items-center gap-1.5 rounded-full border border-q-slate bg-q-canvas px-3.5 py-2 text-xs font-semibold text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
          >
            <PlayCircle className="h-3.5 w-3.5 text-q-azure" />
            <span>
              {isAr
                ? tourCompleted
                  ? "إعادة الجولة السريعة (4 خطوات)"
                  : "جولة تعريفية سريعة (4 خطوات)"
                : tourCompleted
                  ? "Replay Quick Tour (4 Steps)"
                  : "Quick Guided Tour (4 Steps)"}
            </span>
          </button>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-[10.5px] text-q-inkMuted">
          <Sparkles className="h-3 w-3 text-q-azure" />
          <span>
            {isAr
              ? "اختصار سريع: اضغط Shift + ? في أي وقت لتشغيل أو إيقاف «وضع الشرح» فورًا."
              : "Pro tip: Press Shift + ? anytime to toggle Explain Mode on or off."}
          </span>
        </div>
      </div>
    </div>
  );
}
