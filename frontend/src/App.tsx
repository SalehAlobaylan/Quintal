import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Command,
  Cpu,
  Database,
  FlaskConical,
  GitCompare,
  Globe,
  Plus,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { api } from "@/api/client";
import { QuintalLockup } from "@/components/brand/QuintalMark";
import { DataIngestDrawer } from "@/components/shell/DataIngestDrawer";
import { McpCopilotDrawer } from "@/components/shell/McpCopilotDrawer";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace, type WorkbenchMode } from "@/contexts/WorkspaceContext";
import { CompareBriefs } from "@/pages/CompareBriefs";
import { ResearchStudio } from "@/pages/ResearchStudio";
import { UniverseMacro } from "@/pages/UniverseMacro";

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
    setActiveTicker,
    activeSnapshotHash,
    compareTray,
    setMcpDrawerOpen,
    setIngestDrawerOpen,
  } = useWorkspace();

  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setMcpDrawerOpen(true);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setMcpDrawerOpen]);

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
      key: "compare",
      icon: GitCompare,
      labelAr: "المقارنة والتقارير",
      labelEn: "Compare & Briefs",
      descAr: "مقارنة الاستراتيجيات وإصدار تقارير PDF / Markdown / LaTeX / CSV",
      descEn: "Multi-run equity overlay & 4-format deterministic research briefs",
    },
  ];

  const commandActions = [
    ...modes.map((m) => ({
      id: m.key,
      icon: m.icon,
      title: isAr ? m.labelAr : m.labelEn,
      subtitle: isAr ? m.descAr : m.descEn,
      badge: activeMode === m.key ? "ACTIVE" : "MODE",
      run: () => setActiveMode(m.key),
    })),
    {
      id: "open-mcp",
      icon: Cpu,
      title: isAr ? "فتح مساعد وأدوات MCP (⌘J)" : "Open MCP Copilot Drawer (⌘J)",
      subtitle: isAr
        ? "تشغيل أدوات quintal-mcp وإدارة خوادم BYO-MCP"
        : "Run quintal-mcp tools & manage BYO-MCP connections",
      badge: "MCP",
      run: () => setMcpDrawerOpen(true),
    },
    {
      id: "open-ingest",
      icon: Plus,
      title: isAr ? "مزامنة أو استيراد بيانات سوق (yfinance / CSV)" : "Sync or Import Market Data",
      subtitle: isAr
        ? "تهيئة تاسي أو جلب شموع تاريخية وحفظها في PostgreSQL"
        : "Seed TASI, fetch yfinance candles, or ingest researcher CSV",
      badge: "DATA",
      run: () => setIngestDrawerOpen(true),
    },
    ...["2222.SR", "1120.SR", "7010.SR", "^TASI.SR"].map((tk) => ({
      id: `ticker-${tk}`,
      icon: Sparkles,
      title: isAr ? `تبديل السهم النشط إلى ${tk}` : `Switch active context to ${tk}`,
      subtitle: isAr ? "تحديث متزامن عبر الاستوديو والسوق" : "Synced across Studio & Market",
      badge: "TASI",
      run: () => {
        setActiveTicker(tk);
        setActiveMode("studio");
      },
    })),
  ];

  const filteredCommands = commandActions.filter((item) => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.badge.toLowerCase().includes(q)
    );
  });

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
              className="hidden items-center gap-2 rounded-full border border-q-powder bg-q-subtle/90 px-3 py-1 font-mono text-[11px] font-semibold text-q-obsidian transition hover:border-q-azure xl:flex"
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

          {/* End Zone: ⌘K Command + Clickable MCP Copilot Drawer Trigger + Locale */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-1.5 rounded-full bg-q-obsidian px-3 py-1.5 text-xs font-medium text-q-surface shadow-q-pill transition hover:bg-[#172130]"
              title="Command Palette (⌘K)"
            >
              <Command className="h-3.5 w-3.5 text-q-powder" />
              <kbd className="rounded bg-q-obsidianSurface px-1.5 py-0.5 font-mono text-[10px] text-q-powder">
                ⌘K
              </kbd>
            </button>

            <button
              onClick={() => setMcpDrawerOpen(true)}
              className="flex items-center gap-2 rounded-full border border-q-slate bg-q-surface px-3 py-1.5 font-mono text-[11px] font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
              title={isAr ? "فتح درج مساعد MCP (⌘J)" : "Open MCP Copilot Drawer (⌘J)"}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  dbOk ? "bg-q-positive" : isError ? "bg-q-warning" : "bg-q-azure"
                }`}
              />
              <span>{dbOk ? "MCP · PG OK" : "MCP Copilot"}</span>
            </button>

            <button
              onClick={toggleLang}
              className="flex items-center gap-1.5 rounded-full border border-q-slate bg-q-surface px-3 py-1.5 text-xs font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
              title={isAr ? "Switch to English" : "التحويل إلى العربية"}
            >
              <Globe className="h-3.5 w-3.5 text-q-azure" />
              <span>{isAr ? "EN" : "عربي"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Subtle Cold-Start Demo Banner (Only shown when Postgres has 0 synced assets) */}
      {isDemoMode && (
        <div className="border-b border-q-powder/70 bg-q-subtle/75">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
            <div className="flex items-center gap-2 text-q-obsidian">
              <Sparkles className="h-3.5 w-3.5 text-q-azure" />
              <span>
                {isAr
                  ? "أنت تستعرض لقطة تداول تاسي التجريبية الحيّة — كل الرسوم والمنزلقات تفاعلية بالكامل."
                  : "Exploring live TASI Demo Snapshot — all charts, sliders, and comparisons are interactive."}
              </span>
            </div>
            <button
              onClick={() => setIngestDrawerOpen(true)}
              className="rounded-full bg-q-obsidian px-3 py-1 text-[11px] font-semibold text-q-surface transition hover:bg-q-azure"
            >
              {isAr ? "مزامنة بيانات تداول الحية في Postgres ←" : "Sync Live TASI to Postgres →"}
            </button>
          </div>
        </div>
      )}

      {/* Main Luminous Research Stage */}
      <main className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:py-6">
        {activeMode === "studio" && <ResearchStudio />}
        {activeMode === "universe" && <UniverseMacro />}
        {activeMode === "compare" && <CompareBriefs />}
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

      {/* Global Slide-Over Drawers */}
      <McpCopilotDrawer />
      <DataIngestDrawer />

      {/* Obsidian ⌘K Koyfin-Inspired Command Palette */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-q-obsidian/45 px-4 pt-24 backdrop-blur-sm"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="q-obsidian-card w-full max-w-xl overflow-hidden p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-q-obsidianBorder px-3 py-2.5">
              <Search className="h-4 w-4 text-q-azure" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder={
                  isAr
                    ? "اكتب رمز سهم (2222.SR) أو وضعاً أو أداة MCP..."
                    : "Jump to ticker (2222.SR), workspace mode, or MCP drawer..."
                }
                className="w-full bg-transparent text-sm text-q-surface placeholder:text-slate-400 focus:outline-none"
              />
              <button
                onClick={() => setCmdOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-q-obsidianSurface hover:text-q-surface"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-1.5">
              {filteredCommands.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      item.run();
                      setCmdOpen(false);
                      setCmdQuery("");
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-start text-slate-200 transition hover:bg-q-obsidianSurface"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[10px] text-q-powder/70">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <Icon className="h-4 w-4 text-q-azure" />
                      <div>
                        <div className="text-sm font-medium">{item.title}</div>
                        <div className="text-xs text-slate-400">{item.subtitle}</div>
                      </div>
                    </div>
                    <span className="rounded-full bg-q-azure/20 px-2 py-0.5 font-mono text-[10px] text-q-powder">
                      {item.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
