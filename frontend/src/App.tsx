import { useQuery } from "@tanstack/react-query";
import { Activity, Database, FlaskConical, Globe, Layers, Terminal } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

interface HealthResponse {
  service: string;
  version: string;
  env: string;
  database: string;
  mcp_server: string;
}

const modules = [
  {
    icon: Database,
    titleAr: "مركز البيانات (الأسهم والاقتصاد)",
    titleEn: "Market & Macro Data Hub",
    descAr: "تخزين محلي في PostgreSQL لبيانات تاسي والأسواق العالمية ومؤشرات FRED والبنك الدولي.",
    descEn: "Local PostgreSQL cache for TASI, global equities, FRED & World Bank macro series.",
    phase: "Phase 1",
  },
  {
    icon: FlaskConical,
    titleAr: "مختبر الخوارزميات",
    titleEn: "Algorithm & Strategy Lab",
    descAr: "معادلات DSL ديناميكية + Python SDK معزول مع تتبع الإصدارات لكل تجربة بحثية.",
    descEn: "Dynamic indicator DSL + sandboxed Python SDK with immutable strategy versioning.",
    phase: "Phase 1–2",
  },
  {
    icon: Activity,
    titleAr: "التحليل العميق والمتانة",
    titleEn: "Robustness & Dissection Lab",
    descAr: "تشريح الصفقات على شارت الشموع + Walk-Forward + Parameter Sweep + Monte Carlo.",
    descEn: "Trade-level candlestick dissection, Walk-Forward validation, heatmaps & Monte Carlo.",
    phase: "Phase 2",
  },
  {
    icon: Layers,
    titleAr: "مختبر الاقتصاد القياسي",
    titleEn: "Economics & Regime Lab",
    descAr: "مصفوفات الارتباط، تقسيم أنظمة السوق، ودراسة الأحداث الاقتصادية (Event Study).",
    descEn: "Cross-asset correlation matrices, market regime attribution, and event studies.",
    phase: "Phase 2",
  },
  {
    icon: Terminal,
    titleAr: "بوابة MCP للباحثين",
    titleEn: "MCP-Native Research Hub",
    descAr: "تشغيل التجارب والمقارنات مباشرة عبر وكيلك الذكي وربط خوادم MCP خارجية.",
    descEn: "Expose Quintal as quintal-mcp for AI agents and register external BYO-MCP tools.",
    phase: "Phase 3",
  },
];

export default function App() {
  const { lang, toggleLang } = useLanguage();
  const isAr = lang === "ar";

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

  return (
    <div className="min-h-screen bg-bg text-slate-100">
      <header className="border-b border-border bg-surface/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-accent/40 bg-accent/10 font-mono text-lg font-bold text-accent">
              Q
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                {isAr ? "قنطار" : "Quintal"}{" "}
                <span className="text-xs font-normal text-slate-400">
                  {isAr ? "قنطار المالية للأبحاث" : "FinTech & Economics Research"}
                </span>
              </h1>
            </div>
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

      <main className="mx-auto max-w-6xl px-6 py-10">
        <section className="mb-10 rounded-2xl border border-border bg-surface p-8">
          <p className="mb-2 font-mono text-xs uppercase tracking-widest text-accent">
            Phase 0 · Clean-Slate Foundation Ready
          </p>
          <h2 className="text-2xl font-bold md:text-3xl">
            {isAr
              ? "منصة بحثية للأسواق المالية والاقتصاد والفينتك"
              : "Quantitative Financial Markets & Economics Research Workbench"}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-400">
            {isAr
              ? "بيئة محلية قابلة للتكرار لبناء وتفصيل ومقارنة خوارزميات الأسواق المالية، ربطها بالبيانات الاقتصادية الكلية، وتشغيل الأبحاث مباشرة عبر بروتوكول MCP."
              : "A local-first, reproducible workbench for designing, dissecting, and stress-testing market algorithms, linking macroeconomic series, and operating research via MCP."}
          </p>
        </section>

        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.titleEn}
                className="rounded-xl border border-border bg-surface p-5 transition hover:border-accent/40"
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="rounded-lg bg-accent/10 p-2 text-accent">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="rounded border border-border bg-bg px-2 py-0.5 font-mono text-[11px] text-slate-400">
                    {mod.phase}
                  </span>
                </div>
                <h3 className="font-semibold text-slate-100">
                  {isAr ? mod.titleAr : mod.titleEn}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {isAr ? mod.descAr : mod.descEn}
                </p>
              </div>
            );
          })}
        </section>
      </main>
    </div>
  );
}
