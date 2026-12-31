import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  Cpu,
  Database,
  FlaskConical,
  GitCompare,
  Globe,
  Landmark,
  ShieldCheck,
} from "lucide-react";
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

  const tabs: { key: TabKey; icon: typeof Database; labelAr: string; labelEn: string }[] = [
    { key: "data", icon: Database, labelAr: "البيانات", labelEn: "Data Hub" },
    { key: "strategy", icon: FlaskConical, labelAr: "الخوارزميات", labelEn: "Strategy Lab" },
    { key: "experiments", icon: Activity, labelAr: "التجارب", labelEn: "Experiments" },
    { key: "compare", icon: GitCompare, labelAr: "المقارنة", labelEn: "Compare" },
    { key: "robustness", icon: ShieldCheck, labelAr: "المتانة", labelEn: "Robustness" },
    { key: "economics", icon: Landmark, labelAr: "الاقتصاد", labelEn: "Economics" },
    { key: "mcp", icon: Cpu, labelAr: "مركز MCP", labelEn: "MCP Hub" },
    { key: "learning", icon: BookOpen, labelAr: "التعلّم", labelEn: "Learn" },
  ];

  return (
    <div className="min-h-screen bg-bg text-slate-100">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-3.5">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/40 bg-accent/10 font-mono text-lg font-bold text-accent">
                Q
              </div>
              <div>
                <h1 className="text-base font-bold leading-tight tracking-tight">
                  {isAr ? "قنطار" : "Quintal"}
                </h1>
                <p className="text-[11px] text-slate-400">
                  {isAr ? "قنطار المالية للأبحاث" : "Quant & Economics Workbench"}
                </p>
              </div>
            </div>

            <nav className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-bg p-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-accent/15 text-accent"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {isAr ? tab.labelAr : tab.labelEn}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-border bg-bg px-3 py-1 font-mono text-xs">
              <span
                className={`h-2 w-2 rounded-full ${
                  dbOk ? "bg-profit" : isError ? "bg-loss" : "bg-amber-400"
                }`}
              />
              <span className="text-slate-300">
                {dbOk
                  ? "PostgreSQL: OK"
                  : isError
                    ? isAr
                      ? "الباكند غير متصل"
                      : "Backend Offline"
                    : "Connecting..."}
              </span>
            </div>

            <button
              onClick={toggleLang}
              className="flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-accent/50"
            >
              <Globe className="h-3.5 w-3.5 text-accent" />
              {isAr ? "EN" : "العربية"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {activeTab === "data" && <DataHub />}
        {activeTab === "strategy" && <StrategyLab />}
        {activeTab === "experiments" && <ExperimentsLab />}
        {activeTab === "compare" && <CompareLab />}
        {activeTab === "robustness" && <RobustnessLab />}
        {activeTab === "economics" && <EconomicsLab />}
        {activeTab === "mcp" && <McpHub />}
        {activeTab === "learning" && <LearningTrack />}
      </main>
    </div>
  );
}
