import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  Command,
  Cpu,
  Database,
  FlaskConical,
  GitCompare,
  Globe,
  Landmark,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { QuintalLockup } from "@/components/brand/QuintalMark";
import { useLanguage } from "@/contexts/LanguageContext";
import { CompareLab } from "@/pages/CompareLab";
import { DataHub } from "@/pages/DataHub";
import { EconomicsLab } from "@/pages/EconomicsLab";
import { ExperimentsLab } from "@/pages/ExperimentsLab";
import { LearningTrack } from "@/pages/LearningTrack";
import { McpHub } from "@/pages/McpHub";
import { RobustnessLab } from "@/pages/RobustnessLab";
import { StrategyLab } from "@/pages/StrategyLab";

interface HealthResponse {
  service: string;
  version: string;
  env: string;
  database: string;
  worker?: string;
  auth_enabled?: boolean;
  mcp_server: string;
}

type TabKey =
  | "data"
  | "strategy"
  | "experiments"
  | "compare"
  | "robustness"
  | "economics"
  | "mcp"
  | "learning";

export default function App() {
  const { lang, toggleLang } = useLanguage();
  const isAr = lang === "ar";
  const [activeTab, setActiveTab] = useState<TabKey>("data");
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const { data: health, isError } = useQuery<HealthResponse>({
    queryKey: ["health"],
    queryFn: async () => {
      const res = await fetch("/health");
      if (!res.ok) throw new Error("Backend offline");
      return res.json();
    },
    retry: false,
    refetchInterval: 10000,
  });

  const dbOk = health?.database === "ok";

  const tabs: {
    key: TabKey;
    icon: typeof Database;
    labelAr: string;
    labelEn: string;
    descAr: string;
    descEn: string;
  }[] = [
    {
      key: "data",
      icon: Database,
      labelAr: "البيانات",
      labelEn: "Data Hub",
      descAr: "تداول تاسي، استيراد CSV، وبصمة SHA-256",
      descEn: "TASI market ingestion, CSV import & SHA-256 snapshots",
    },
    {
      key: "strategy",
      icon: FlaskConical,
      labelAr: "الخوارزميات",
      labelEn: "Strategy Lab",
      descAr: "محرك DSL وبايثون وبناء الاستراتيجيات",
      descEn: "Dynamic DSL & sandboxed Python strategy workbench",
    },
    {
      key: "experiments",
      icon: Activity,
      labelAr: "التجارب",
      labelEn: "Experiments",
      descAr: "نتائج الاختبار الخلفي ومنحنيات العائد",
      descEn: "Backtest telemetry, equity divergence & trade ledger",
    },
    {
      key: "robustness",
      icon: ShieldCheck,
      labelAr: "المتانة",
      labelEn: "Robustness",
      descAr: "اختبارات Walk-Forward ومحاكاة مونت كارلو",
      descEn: "Walk-forward validation, Monte Carlo & sensitivity sweeps",
    },
    {
      key: "economics",
      icon: Landmark,
      labelAr: "الاقتصاد",
      labelEn: "Economics",
      descAr: "المؤشرات الكلية (FRED والبنك الدولي) ومقارنتها بتاسي",
      descEn: "Macroeconomic indicators (FRED / World Bank) vs. TASI",
    },
    {
      key: "compare",
      icon: GitCompare,
      labelAr: "المقارنة",
      labelEn: "Compare",
      descAr: "مقارنة الاستراتيجيات والمحافظ جنباً إلى جنب",
      descEn: "Side-by-side multi-strategy equity & risk comparison",
    },
    {
      key: "mcp",
      icon: Cpu,
      labelAr: "MCP",
      labelEn: "MCP Hub",
      descAr: "أدوات quintal-mcp وتصدير التقارير البحثية",
      descEn: "quintal-mcp tools, BYO-MCP registry & 4-format exporter",
    },
    {
      key: "learning",
      icon: BookOpen,
      labelAr: "التعلّم",
      labelEn: "Learn",
      descAr: "المسار البحثي لـ 8 استراتيجيات كمّية أساسية",
      descEn: "Bilingual curriculum across 8 canonical quant strategies",
    },
  ];

  const filteredTabs = tabs.filter((t) => {
    const q = cmdQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      t.labelEn.toLowerCase().includes(q) ||
      t.labelAr.includes(q) ||
      t.descEn.toLowerCase().includes(q) ||
      t.descAr.includes(q)
    );
  });

  return (
    <div className="min-h-screen text-q-obsidian">
      {/* Airy Frosted Mist Sticky Workbench Header (DESIGN.md §5.1) */}
      <header className="sticky top-0 z-30 border-b border-q-slate/80 bg-q-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6 lg:flex-nowrap">
          {/* Start Zone: Orbital Q + Bilingual Lockup */}
          <button
            onClick={() => setActiveTab("data")}
            className="shrink-0 text-start transition opacity-95 hover:opacity-100"
          >
            <QuintalLockup isAr={isAr} />
          </button>

          {/* Center Zone: Floating Pill Navigation Rail */}
          <nav
            aria-label="Workbench navigation"
            className="flex flex-wrap items-center gap-0.5 rounded-full border border-q-slate bg-q-surface/95 p-1 shadow-q-pill"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? "bg-q-subtle text-q-obsidian shadow-sm"
                      : "text-q-inkSecondary hover:bg-q-canvas hover:text-q-obsidian"
                  }`}
                >
                  {active && (
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-q-azure"
                      aria-hidden="true"
                    />
                  )}
                  <span>{isAr ? tab.labelAr : tab.labelEn}</span>
                </button>
              );
            })}
          </nav>

          {/* End Zone: Obsidian ⌘K Command Pill + Status + Language Switcher */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-1.5 rounded-full bg-q-obsidian px-3 py-1.5 text-xs font-medium text-q-surface shadow-q-pill transition hover:bg-[#172130]"
            >
              <Command className="h-3.5 w-3.5 text-q-powder" />
              <span className="hidden 2xl:inline text-q-powder/90">
                {isAr ? "ابحث في الأبحاث..." : "Search Research..."}
              </span>
              <kbd className="rounded bg-q-obsidianSurface px-1.5 py-0.5 font-mono text-[10px] text-q-powder">
                ⌘K
              </kbd>
            </button>

            <div className="hidden items-center gap-2 rounded-full border border-q-slate bg-q-surface px-3 py-1.5 font-mono text-[11px] sm:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  dbOk
                    ? "bg-q-positive"
                    : isError
                      ? "bg-q-negative"
                      : "bg-q-warning"
                }`}
              />
              <span className="text-q-inkSecondary">
                {dbOk
                  ? "MCP · PG OK"
                  : isError
                    ? isAr
                      ? "غير متصل"
                      : "OFFLINE"
                    : "SYNC..."}
              </span>
            </div>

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

      {/* Main Luminous Research Canvas */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:py-7">
        {activeTab === "data" && <DataHub />}
        {activeTab === "strategy" && <StrategyLab />}
        {activeTab === "experiments" && <ExperimentsLab />}
        {activeTab === "compare" && <CompareLab />}
        {activeTab === "robustness" && <RobustnessLab />}
        {activeTab === "economics" && <EconomicsLab />}
        {activeTab === "mcp" && <McpHub />}
        {activeTab === "learning" && <LearningTrack />}
      </main>

      {/* Obsidian ⌘K Quick Command Palette */}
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
                    ? "انتقل إلى مختبر أو أداة بحثية..."
                    : "Jump to workbench module, MCP hub, or learning track..."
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
              {filteredTabs.map((tab, idx) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setCmdOpen(false);
                      setCmdQuery("");
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-start transition ${
                      active
                        ? "bg-q-azure/20 text-q-surface"
                        : "text-slate-200 hover:bg-q-obsidianSurface"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[10px] text-q-powder/70">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <Icon className="h-4 w-4 text-q-azure" />
                      <div>
                        <div className="text-sm font-medium">
                          {isAr ? tab.labelAr : tab.labelEn}
                        </div>
                        <div className="text-xs text-slate-400">
                          {isAr ? tab.descAr : tab.descEn}
                        </div>
                      </div>
                    </div>
                    {active && (
                      <span className="rounded-full bg-q-azure/25 px-2 py-0.5 font-mono text-[10px] text-q-powder">
                        ACTIVE
                      </span>
                    )}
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
