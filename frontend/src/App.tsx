import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  Command,
  Database,
  FlaskConical,
  GitCompare,
  Globe,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "@/api/client";
import { QuintalLockup } from "@/components/brand/QuintalMark";
import { GuidedTourOverlay } from "@/components/explain/GuidedTourOverlay";
import { PlaybookLauncher } from "@/components/explain/PlaybookLauncher";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { DataIngestDrawer } from "@/components/shell/DataIngestDrawer";
import { LearnMenu } from "@/components/shell/LearnMenu";
import { McpCopilotDrawer } from "@/components/shell/McpCopilotDrawer";
import { captureAnchorRect } from "@/components/ui/AnchoredSurface";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace, type WorkbenchMode } from "@/contexts/WorkspaceContext";
import { CompareBriefs } from "@/pages/CompareBriefs";
import { InteractiveSystemGuide } from "@/pages/InteractiveSystemGuide";
import { LearningTrack } from "@/pages/LearningTrack";
import { ResearchStudio } from "@/pages/ResearchStudio";
import { UniverseMacro } from "@/pages/UniverseMacro";
import { Vision2030Lab } from "@/pages/Vision2030Lab";

interface HealthResponse {
  service: string;
  version: string;
  env: string;
  database: string;
  mcp_server: string;
}

export default function App() {
  const { lang, toggleLang } = useLanguage();
  const isAr = lang === "ar";
  const {
    activeMode,
    setActiveMode,
    activeTicker,
    activeSnapshotHash,
    compareTray,
    setMcpDrawerOpen,
    setIngestDrawerOpen,
    learningModalOpen,
    setLearningModalOpen,
  } = useWorkspace();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setMcpDrawerOpen(true, null);
      } else if (e.key === "Escape") {
        setLearningModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setMcpDrawerOpen, setLearningModalOpen]);

  const { data: health, isError } = useQuery<HealthResponse>({
    queryKey: ["health"],
    queryFn: async () => {
      const res = await fetch("/health");
      if (!res.ok) throw new Error("Backend offline");
      return res.json();
    },
    retry: false,
    refetchInterval: 15000,
  });

  const { data: liveAssets = [] } = useQuery({
    queryKey: ["assets"],
    queryFn: api.listAssets,
    retry: false,
  });

  const dbOk = health?.database === "ok";
  const isDemoMode = liveAssets.length === 0;

  // 3 Non-Traditional Mental Modes (replaces 8 fragmented CRUD tabs)
  const modes: {
    key: WorkbenchMode;
    icon: typeof FlaskConical;
    labelAr: string;
    labelEn: string;
    descAr: string;
    descEn: string;
  }[] = [
    {
      key: "studio",
      icon: FlaskConical,
      labelAr: "الاستوديو البحثي",
      labelEn: "Research Studio",
      descAr: "فرضية ← كود DSL/Python ← عائد ← متانة ← قوالب كمّية في شاشة واحدة",
      descEn: "Split-stage hypothesis, DSL/Python, live equity, robustness & templates",
    },
    {
      key: "universe",
      icon: Database,
      labelAr: "السوق والاقتصاد",
      labelEn: "Market & Macro",
      descAr: "أصول تداول تاسي، الخريطة المدارية، ساما، التضخم، وخام برنت",
      descEn: "TASI asset universe, orbital map, SAMA Repo, CPI & Brent macro series",
    },
    {
      key: "vision",
      icon: BookOpen,
      labelAr: "رؤية 2030 والوثائق",
      labelEn: "Vision 2030 & Docs",
      descAr: "عرض وبحث وتفريغ وثائق رؤية السعودية 2030 الاقتصادية ومؤشرات اقتصاد مزدهر",
      descEn: "Saudi Vision 2030 PDF study workbench, bilingual RRF search & Thriving Economy KPIs",
    },
    {
      key: "compare",
      icon: GitCompare,
      labelAr: "المقارنة والتقارير",
      labelEn: "Compare & Briefs",
      descAr: "مقارنة الاستراتيجيات وإصدار تقارير PDF / Markdown / LaTeX / CSV",
      descEn: "Multi-run equity overlay & 4-format deterministic research briefs",
    },
  ];



  return (
    <div className="min-h-screen text-q-obsidian">
      {/* Ultra-Clean 3-Mode Sticky Workbench Header */}
      <header className="sticky top-0 z-30 border-b border-q-slate/80 bg-q-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 lg:flex-nowrap">
          {/* Start Zone: Brand Lockup + Persistent Active Context Pill */}
          <div className="flex shrink-0 items-center gap-3">
            <button
              onClick={() => setActiveMode("studio")}
              className="text-start transition opacity-95 hover:opacity-100"
            >
              <QuintalLockup isAr={isAr} />
            </button>

            <button
              onClick={() => setCmdOpen(true)}
              className="hidden items-center gap-2 rounded-full border border-q-powder bg-q-subtle/90 px-3 py-1 font-mono text-[11px] font-semibold text-q-obsidian transition hover:border-q-azure 2xl:flex"
              title={isAr ? "تغيير السياق النشط" : "Switch active research context"}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-q-azure" />
              <bdi dir="ltr">{activeTicker}</bdi>
              <span className="text-q-inkMuted">·</span>
              <span className="text-[10px] font-normal text-q-inkSecondary">
                <bdi dir="ltr">#{activeSnapshotHash.slice(0, 6)}</bdi>
              </span>
            </button>
          </div>

          {/* Center Zone: ONLY 3 Core Mental Modes */}
          <nav
            data-tour="modes"
            aria-label="Workbench modes"
            className="flex items-center gap-1 rounded-full border border-q-slate bg-q-surface/95 p-1 shadow-q-pill"
          >
            {modes.map((m) => {
              const Icon = m.icon;
              const active = activeMode === m.key;
              return (
                <button
                  key={m.key}
                  onClick={() => setActiveMode(m.key)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-q-obsidian text-q-surface shadow-sm"
                      : "text-q-inkSecondary hover:bg-q-canvas hover:text-q-obsidian"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? "text-q-powder" : "text-q-azure"}`} />
                  <span>{isAr ? m.labelAr : m.labelEn}</span>
                  {m.key === "compare" && compareTray.length > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] ${
                        active ? "bg-q-azure text-white" : "bg-q-subtle text-q-azureDeep"
                      }`}
                    >
                      {compareTray.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* End Zone: Unified Learn Menu + Calm Grouped Utility Pill (Zero Competing Fills) */}
          <div className="flex shrink-0 items-center gap-2">
            <LearnMenu />

            <div className="flex items-center rounded-full border border-q-slate bg-q-surface/95 p-0.5 shadow-sm">
              <button
                type="button"
                data-tour="command-palette"
                onClick={() => setCmdOpen(true)}
                className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-q-inkSecondary transition hover:bg-q-canvas hover:text-q-obsidian"
                title={isAr ? "لوحة الأوامر السريعة (⌘K)" : "Command Palette (⌘K)"}
              >
                <Command className="h-3.5 w-3.5 text-q-azure" />
                <kbd dir="ltr" className="font-mono text-[10.5px] font-semibold text-q-obsidian">
                  ⌘K
                </kbd>
              </button>

              <span className="hidden h-4 w-px bg-q-slate/80 md:block" aria-hidden="true" />

              <button
                type="button"
                onClick={(e) => setMcpDrawerOpen(true, captureAnchorRect(e.currentTarget))}
                className="hidden items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium text-q-inkSecondary transition hover:bg-q-canvas hover:text-q-obsidian md:flex"
                title={isAr ? "فتح مركز أوامر MCP (⌘J)" : "Open MCP Command Center (⌘J)"}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    dbOk ? "bg-q-positive" : isError ? "bg-q-warning" : "bg-q-azure"
                  }`}
                />
                <span>{dbOk ? "MCP · PG" : "MCP"}</span>
              </button>

              <span className="h-4 w-px bg-q-slate/80" aria-hidden="true" />

              <button
                type="button"
                onClick={toggleLang}
                className="flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-q-inkSecondary transition hover:bg-q-canvas hover:text-q-obsidian"
                title={isAr ? "Switch to English" : "التحويل إلى العربية"}
              >
                <Globe className="h-3.5 w-3.5 text-q-azure" />
                <span>{isAr ? "EN" : "عربي"}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Single Slim Dismissible Demo Banner (Hidden in Interactive Guide; Never Stacked) */}
      {isDemoMode && !demoBannerDismissed && activeMode !== "guide" && (
        <div className="border-b border-q-powder/70 bg-q-subtle/60">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-1.5 text-[11.5px] sm:px-6">
            <div className="flex items-center gap-2 text-q-inkSecondary">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-q-azure" />
              <span>
                {isAr
                  ? "لقطة تداول تاسي التجريبية الحيّة — كل الرسوم والمنزلقات تفاعلية بالكامل."
                  : "Live TASI Demo Snapshot — all charts, sliders, and comparisons are interactive."}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={(e) => setIngestDrawerOpen(true, captureAnchorRect(e.currentTarget))}
                className="font-semibold text-q-azureDeep transition hover:text-q-azure hover:underline"
              >
                {isAr ? "مزامنة Postgres ←" : "Sync Postgres →"}
              </button>
              <button
                type="button"
                onClick={() => setDemoBannerDismissed(true)}
                className="rounded-md p-0.5 text-q-inkMuted transition hover:bg-q-surface hover:text-q-obsidian"
                aria-label={isAr ? "إخفاء التنبيه" : "Dismiss banner"}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Luminous Research Stage */}
      <main data-tour="main-stage" className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:py-6">
        {activeMode === "studio" && <ResearchStudio />}
        {activeMode === "universe" && <UniverseMacro />}
        {activeMode === "vision" && <Vision2030Lab />}
        {activeMode === "compare" && <CompareBriefs />}
        {activeMode === "guide" && <InteractiveSystemGuide />}
      </main>

      {/* Persistent Floating Compare Tray Pill (visible outside Compare mode when >= 1 run pinned) */}
      {activeMode !== "compare" && compareTray.length > 0 && (
        <div className="fixed bottom-5 end-5 z-30">
          <button
            onClick={() => setActiveMode("compare")}
            className="flex items-center gap-2.5 rounded-full bg-q-obsidian px-4 py-2.5 text-xs font-semibold text-q-surface shadow-xl ring-1 ring-q-obsidianBorder transition hover:bg-q-azure"
          >
            <GitCompare className="h-4 w-4 text-q-powder" />
            <span>
              {isAr
                ? `مقارنة ${compareTray.length} تجارب وإصدار تقرير`
                : `Compare ${compareTray.length} Runs & Export Brief`}
            </span>
          </button>
        </div>
      )}

      {/* Global Slide-Over Drawers & Explainability Overlays */}
      <McpCopilotDrawer />
      <DataIngestDrawer />
      <PlaybookLauncher />
      <GuidedTourOverlay />

      {/* Interactive Learning Track Modal Overlay (8 Quantitative Modules) */}
      {learningModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-q-obsidian/50 p-4 backdrop-blur-sm"
          onClick={() => setLearningModalOpen(false)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-3xl border border-q-slate bg-q-canvas p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-q-slate pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-q-azure" />
                <span className="text-sm font-bold text-q-obsidian">
                  {isAr
                    ? "المختبر التعليمي التفاعلي — قنطار"
                    : "Quintal Interactive Learning Lab"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLearningModalOpen(false)}
                className="rounded-xl p-1.5 text-q-inkMuted hover:bg-q-surface hover:text-q-obsidian"
                aria-label={isAr ? "إغلاق" : "Close"}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <LearningTrack />
          </div>
        </div>
      )}

      {/* Obsidian ⌘K Keyboard-First Command Palette */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        assets={liveAssets}
      />
    </div>
  );
}
