import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Cpu,
  Database,
  FileText,
  FlaskConical,
  Layers,
  Minus,
  Plus,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { captureAnchorRect } from "@/components/ui/AnchoredSurface";
import { useWorkspace } from "@/contexts/WorkspaceContext";

interface SystemPipelineLabProps {
  isAr: boolean;
  onInteract?: () => void;
}

type StageId = "source" | "postgres" | "engine" | "lenses" | "export";

function pseudoSha256(seedStr: string): string {
  let h1 = 0x8f4c2b91;
  let h2 = 0xa0e7135d;
  for (let i = 0; i < seedStr.length; i++) {
    const ch = seedStr.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 1597334677) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`.slice(0, 12);
}

export function SystemPipelineLab({ isAr, onInteract }: SystemPipelineLabProps) {
  const { setActiveMode, setUniverseSubView, setMcpDrawerOpen } = useWorkspace();
  const [activeStage, setActiveStage] = useState<StageId>("source");
  const [aramcoClose, setAramcoClose] = useState<number>(33.45);

  const snapshotHash = useMemo(
    () => pseudoSha256(`2222.SR|2026-04-02|close=${aramcoClose.toFixed(2)}`),
    [aramcoClose]
  );

  const stages: Array<{
    id: StageId;
    num: string;
    icon: typeof Database;
    titleAr: string;
    titleEn: string;
    subAr: string;
    subEn: string;
    roleAr: string;
    roleEn: string;
    payload: string;
    ctaAr: string;
    ctaEn: string;
    onCta: () => void;
  }> = [
    {
      id: "source",
      num: "01",
      icon: Database,
      titleAr: "شموع تداول OHLCV",
      titleEn: "Tadawul OHLCV Feed",
      subAr: "yfinance أو ملف CSV",
      subEn: "yfinance or Researcher CSV",
      roleAr:
        "البداية دائمًا من بيانات تاريخية نظيفة بتقويم تداول السعودي (الأحد–الخميس) تشمل الافتتاح والأعلى والأدنى والإغلاق وحجم التداول.",
      roleEn:
        "Every workflow starts with clean historical bars on Tadawul's Sun–Thu calendar: Open, High, Low, Close, and Volume.",
      payload: JSON.stringify(
        {
          ticker: "2222.SR",
          date: "2026-04-02",
          open: 33.1,
          high: Number(Math.max(33.6, aramcoClose + 0.15).toFixed(2)),
          low: Number(Math.min(32.95, aramcoClose - 0.15).toFixed(2)),
          close: Number(aramcoClose.toFixed(2)),
          volume: 14820500,
        },
        null,
        2
      ),
      ctaAr: "افتح سجل الأصول والمزامنة",
      ctaEn: "Open Market Registry",
      onCta: () => {
        setActiveMode("universe");
        setUniverseSubView("assets");
      },
    },
    {
      id: "postgres",
      num: "02",
      icon: ShieldCheck,
      titleAr: "PostgreSQL + SHA-256",
      titleEn: "PostgreSQL + SHA-256",
      subAr: "تخزين محلي وبصمة حتمية",
      subEn: "Local Cache & Hash",
      roleAr:
        "تُحفظ الشموع محليًا في PostgreSQL 16 وتُحسب بصمة SHA-256 للقطة؛ أي تغيير ولو بمقدار 0.05 ريال يغيّر البصمة فورًا لضمان عدم تضارب التقارير.",
      roleEn:
        "Candles are cached locally in PostgreSQL 16 with a SHA-256 snapshot fingerprint; changing even 0.05 SAR immediately updates the hash.",
      payload: JSON.stringify(
        {
          engine: "PostgreSQL 16 (localhost:5435)",
          snapshot_hash: `#${snapshotHash}`,
          close_2222_sr: Number(aramcoClose.toFixed(2)),
          reproducible: true,
        },
        null,
        2
      ),
      ctaAr: "جرّب مزامنة البيانات",
      ctaEn: "Explore Cached Universe",
      onCta: () => {
        setActiveMode("universe");
        setUniverseSubView("assets");
      },
    },
    {
      id: "engine",
      num: "03",
      icon: FlaskConical,
      titleAr: "المحرك الكمي الحتمي",
      titleEn: "Deterministic Quant Engine",
      subAr: "RRG · MST · Backtester",
      subEn: "RRG · MST · Backtester",
      roleAr:
        "يحسب المحرك الدوران النسبي (W-THU)، شجرة الارتباط MST بخوارزمية Prim، واختبارات الاستراتيجيات (DSL أو Python معزول) بدقة رياضية ثابتة.",
      roleEn:
        "Computes W-THU Relative Rotation, Prim's Mantegna MST correlation backbone, and DSL/Python backtests deterministically.",
      payload: JSON.stringify(
        {
          endpoint: "GET /api/v1/analytics/market-structure",
          rrg_cadence: "W-THU (Tadawul)",
          mst_metric: "d(i,j) = sqrt(2 * (1 - rho))",
          snapshot_hash: `#${snapshotHash}`,
        },
        null,
        2
      ),
      ctaAr: "افتح الاستوديو البحثي",
      ctaEn: "Open Research Studio",
      onCta: () => setActiveMode("studio"),
    },
    {
      id: "lenses",
      num: "04",
      icon: Layers,
      titleAr: "العدسات البصرية التفاعلية",
      titleEn: "Multi-Lens Instruments",
      subAr: "4 عدسات + شريط الزمن",
      subEn: "4 Lenses + Regime Replay",
      roleAr:
        "بدل جدول أرقام جامد، تعرض نفس البيانات عبر 4 عدسات متزامنة: العناقيد المدارية، الدوران النسبي، شبكة MST، وانتشار السيولة Beeswarm.",
      roleEn:
        "Renders the exact same snapshot across 4 synchronized lenses: Orbital Clusters, RRG, MST Correlation, and Beeswarm Breadth.",
      payload: JSON.stringify(
        {
          active_ticker: "2222.SR",
          live_close: Number(aramcoClose.toFixed(2)),
          lenses: ["Orbital", "RRG", "MST", "Beeswarm"],
          explain_mode: "Toggleable (Shift+?)",
        },
        null,
        2
      ),
      ctaAr: "استعرض العدسات الحية",
      ctaEn: "Open Multi-Lens Canvas",
      onCta: () => {
        setActiveMode("universe");
        setUniverseSubView("assets");
      },
    },
    {
      id: "export",
      num: "05",
      icon: FileText,
      titleAr: "المقارنة والتقارير وMCP",
      titleEn: "Compare, Briefs & MCP",
      subAr: "PDF / LaTeX / quintal-mcp",
      subEn: "PDF / LaTeX / quintal-mcp",
      roleAr:
        "قارن بين عدة تجارب، صدّر تقريرًا بحثيًا موثقًا ببصمة SHA-256 (PDF / Markdown / LaTeX / CSV)، أو اربط أدوات قنطار مباشرة عبر خادم MCP.",
      roleEn:
        "Overlay multiple runs, export 4-format deterministic briefs stamped with SHA-256, or connect agents via quintal-mcp.",
      payload: JSON.stringify(
        {
          export_formats: ["PDF", "Markdown", "LaTeX", "CSV"],
          mcp_server: "quintal-mcp (:3501)",
          verified_hash: `#${snapshotHash}`,
        },
        null,
        2
      ),
      ctaAr: "افتح المقارنة أو MCP",
      ctaEn: "Open Compare & Briefs",
      onCta: () => setActiveMode("compare"),
    },
  ];

  const current = stages.find((s) => s.id === activeStage) ?? stages[0];
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="q-card space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="q-eyebrow">
            {isAr
              ? "المحطة 01 // كيف يعمل نظام قنطار من الداخل؟"
              : "STATION 01 // HOW QUINTAL WORKS END-TO-END"}
          </span>
          <h2 className="mt-1 text-lg font-bold text-q-obsidian sm:text-xl">
            {isAr
              ? "خريطة تدفق البيانات الحية — اضغط أي مرحلة لفحصها"
              : "Live Data Pipeline — Click Any Stage to Inspect"}
          </h2>
        </div>

        {/* Hands-on Determinism Tweaker */}
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-q-powder bg-q-subtle/80 px-3 py-2 text-xs">
          <span className="font-medium text-q-obsidian">
            {isAr ? "جرّب تعديل إغلاق 2222.SR:" : "Tweak 2222.SR close:"}
          </span>
          <div className="flex items-center gap-1" dir="ltr">
            <button
              type="button"
              onClick={() => {
                setAramcoClose((v) => Math.max(25, Number((v - 0.05).toFixed(2))));
                onInteract?.();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-q-surface text-q-obsidian shadow-sm hover:bg-q-azure hover:text-white"
              aria-label="Decrease close"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="min-w-[54px] text-center font-mono font-bold text-q-azureDeep tabular-nums">
              {aramcoClose.toFixed(2)}
            </span>
            <button
              type="button"
              onClick={() => {
                setAramcoClose((v) => Math.min(45, Number((v + 0.05).toFixed(2))));
                onInteract?.();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-q-surface text-q-obsidian shadow-sm hover:bg-q-azure hover:text-white"
              aria-label="Increase close"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
          <span
            dir="ltr"
            className="rounded-full bg-q-obsidian px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-q-powder transition-colors"
          >
            SHA #{snapshotHash.slice(0, 8)}
          </span>
          {aramcoClose !== 33.45 && (
            <button
              type="button"
              onClick={() => setAramcoClose(33.45)}
              className="rounded-full p-1 text-q-inkSecondary hover:bg-q-surface hover:text-q-obsidian"
              title={isAr ? "إعادة ضبط" : "Reset"}
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* 5-Stage Interactive Pipeline Track with Animated SVG Pulse */}
      <div className="relative">
        {/* Animated SVG Data Flow Line (desktop) */}
        <div className="pointer-events-none absolute inset-x-10 top-8 hidden lg:block" dir="ltr">
          <svg viewBox="0 0 1000 20" className="h-5 w-full overflow-visible" aria-hidden="true">
            <path
              id="quintal-pipe-path"
              d="M 20 10 L 980 10"
              fill="none"
              stroke="#B8D9F8"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />
            <circle r="5" fill="#2584F5" className="motion-reduce:hidden">
              <animateMotion dur="4.2s" repeatCount="indefinite" path="M 20 10 L 980 10" />
            </circle>
            <circle r="3.5" fill="#0E8F63" opacity="0.85" className="motion-reduce:hidden">
              <animateMotion
                dur="4.2s"
                begin="2.1s"
                repeatCount="indefinite"
                path="M 20 10 L 980 10"
              />
            </circle>
          </svg>
        </div>

        <div className="relative z-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {stages.map((st) => {
            const Icon = st.icon;
            const active = st.id === activeStage;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setActiveStage(st.id);
                  onInteract?.();
                }}
                className={`flex flex-col items-start rounded-2xl border p-3.5 text-start transition ${
                  active
                    ? "border-q-azure bg-q-obsidian text-q-surface shadow-lg ring-2 ring-q-azure/30"
                    : "border-q-slate bg-q-canvas/90 text-q-obsidian hover:border-q-azure hover:bg-q-subtle/70"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      active ? "bg-q-azure text-white" : "bg-q-surface text-q-azure shadow-sm"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span
                    className={`font-mono text-[10px] font-bold ${
                      active ? "text-q-powder" : "text-q-inkMuted"
                    }`}
                  >
                    {st.num}
                  </span>
                </div>
                <div className="mt-3 text-xs font-bold">
                  {isAr ? st.titleAr : st.titleEn}
                </div>
                <div
                  className={`mt-0.5 text-[10.5px] ${
                    active ? "text-slate-300" : "text-q-inkSecondary"
                  }`}
                >
                  {isAr ? st.subAr : st.subEn}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Split Inspector for the Selected Stage */}
      <div className="grid gap-4 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 lg:grid-cols-12">
        <div className="flex flex-col justify-between space-y-3 lg:col-span-7">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-q-obsidian px-2.5 py-0.5 font-mono text-[10px] font-semibold text-q-powder">
                STAGE {current.num}
              </span>
              <span className="text-sm font-bold text-q-obsidian">
                {isAr ? current.titleAr : current.titleEn}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-q-inkSecondary">
              {isAr ? current.roleAr : current.roleEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={current.onCta}
              className="inline-flex items-center gap-1.5 rounded-full bg-q-azure px-4 py-2 text-xs font-semibold text-white transition hover:bg-q-azureDeep"
            >
              <span>{isAr ? current.ctaAr : current.ctaEn}</span>
              <ArrowIcon className="h-3.5 w-3.5" />
            </button>
            {current.id === "export" && (
              <button
                type="button"
                onClick={(e) => setMcpDrawerOpen(true, captureAnchorRect(e.currentTarget))}
                className="inline-flex items-center gap-1.5 rounded-full border border-q-slate bg-q-surface px-3.5 py-2 text-xs font-semibold text-q-obsidian hover:border-q-azure"
              >
                <Cpu className="h-3.5 w-3.5 text-q-azure" />
                {isAr ? "افتح درج MCP" : "Open MCP Drawer"}
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-q-inkMuted">
            <span>LIVE PAYLOAD INSPECTOR</span>
            <span className="text-q-positive">● SYNCED</span>
          </div>
          <pre
            dir="ltr"
            className="q-code-bay max-h-40 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-q-powder"
          >
            {current.payload}
          </pre>
        </div>
      </div>
    </div>
  );
}
