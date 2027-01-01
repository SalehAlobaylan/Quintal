import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  Database,
  FlaskConical,
  Landmark,
  Plus,
  ShieldCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/api/client";
import { captureAnchorRect } from "@/components/ui/AnchoredSurface";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { EconomicsLabPanel } from "@/components/economics/EconomicsLabPanel";
import { ChartPlainNarrative, Explainable } from "@/components/explain/Explainable";
import { MacroCycleClock } from "@/components/visuals/MacroCycleClock";
import { MarketUniverseCanvas } from "@/components/visuals/MarketUniverseCanvas";
import { TadawulVolumeProfile } from "@/components/visuals/TadawulVolumeProfile";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  DEMO_ASSETS,
  DEMO_MACRO_SERIES,
  generateDemoCandles,
} from "@/data/demoSnapshot";

export function UniverseMacro() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const {
    activeTicker,
    setActiveTicker,
    setIngestDrawerOpen,
    openInStudio,
    universeSubView: subView,
    setUniverseSubView: setSubView,
  } = useWorkspace();

  const [selectedMacroCode, setSelectedMacroCode] = useState("SAMA_REPO");

  const { data: liveAssets = [] } = useQuery({
    queryKey: ["assets"],
    queryFn: api.listAssets,
    retry: false,
  });

  const { data: liveMacro = [] } = useQuery({
    queryKey: ["macro-series"],
    queryFn: api.listMacroSeries,
    retry: false,
  });

  const isDemo = liveAssets.length === 0;
  const assets = liveAssets.length > 0 ? liveAssets : DEMO_ASSETS;
  const macroSeries = liveMacro.length > 0 ? liveMacro : DEMO_MACRO_SERIES;

  const activeAsset = assets.find((a) => a.ticker === activeTicker) ?? assets[0];

  const { data: liveCandles = [] } = useQuery({
    queryKey: ["candles", activeAsset?.ticker],
    queryFn: () => api.getCandles(activeAsset.ticker),
    enabled: Boolean(activeAsset?.ticker) && !isDemo,
    retry: false,
  });

  const candles = useMemo(() => {
    if (liveCandles.length > 0) return liveCandles;
    const base = activeAsset?.ticker.includes("1120")
      ? 88.5
      : activeAsset?.ticker.includes("7010")
        ? 41.2
        : activeAsset?.ticker.includes("TASI")
          ? 12140
          : 29.8;
    return generateDemoCandles(base, 140);
  }, [liveCandles, activeAsset?.ticker]);



  const macroChartData = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        date: `2024-${String((i % 12) + 1).padStart(2, "0")}`,
        value: Number(
          (
            (selectedMacroCode === "DCOILBRENTEU"
              ? 76
              : selectedMacroCode === "SAU_CPI_YOY"
                ? 2.0
                : 5.25) +
            Math.sin(i * 0.4) * (selectedMacroCode === "DCOILBRENTEU" ? 6.5 : 0.35)
          ).toFixed(2)
        ),
      })),
    [selectedMacroCode]
  );

  return (
    <div className="space-y-5">
      {/* Unified Header Row — Zero Permanent Admin Forms */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="q-eyebrow">
            {isAr
              ? "السوق والاقتصاد الكلي // طبقة المدخلات الموحّدة لتداول تاسي وساما"
              : "MARKET UNIVERSE & MACROECONOMICS // UNIFIED TASI & SAMA INPUT LAYER"}
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-q-obsidian sm:text-2xl">
            {isAr
              ? "سجل أصول تداول والمؤشرات الاقتصادية الكلية"
              : "Deterministic TASI Registry & Macroeconomic Series"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sub-View Segmented Pill */}
          <div className="flex rounded-full border border-q-slate bg-q-surface p-1 shadow-q-pill">
            <button
              onClick={() => setSubView("assets")}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                subView === "assets"
                  ? "bg-q-obsidian text-q-surface"
                  : "text-q-inkSecondary hover:text-q-obsidian"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              {isAr ? `أصول تاسي (${assets.length})` : `Market Assets (${assets.length})`}
            </button>
            <button
              onClick={() => setSubView("macro")}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                subView === "macro"
                  ? "bg-q-obsidian text-q-surface"
                  : "text-q-inkSecondary hover:text-q-obsidian"
              }`}
            >
              <Landmark className="h-3.5 w-3.5" />
              {isAr ? `الاقتصاد الكلي (${macroSeries.length})` : `Macro Series (${macroSeries.length})`}
            </button>
          </div>

          {/* Origin-Anchored Ingest Popover Trigger */}
          <button
            onClick={(e) => setIngestDrawerOpen(true, captureAnchorRect(e.currentTarget))}
            className="q-btn-primary flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            {isAr ? "مزامنة / استيراد بيانات" : "Sync / Import Data"}
          </button>
        </div>
      </div>

      {subView === "assets" ? (
        <>
          {/* Multi-Lens Market Universe Canvas (Orbital + RRG + MST + Beeswarm + Replay) + Deep Obsidian Card */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <MarketUniverseCanvas
                assets={assets}
                selectedTicker={activeAsset?.ticker ?? "2222.SR"}
                onSelectTicker={(id) => setActiveTicker(id)}
                isAr={isAr}
              />
            </div>

            <div className="q-obsidian-card flex flex-col justify-between p-6 lg:col-span-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-q-powder/80">
                    {isAr ? "نواة البيانات النشطة" : "ACTIVE SNAPSHOT INTEGRITY"}
                  </span>
                  <ShieldCheck className="h-4 w-4 text-q-azure" />
                </div>
                <div className="mt-3 font-mono text-3xl font-semibold tracking-tight text-q-powder">
                  <bdi dir="ltr">{activeAsset?.ticker ?? "2222.SR"}</bdi>
                </div>
                <p className="mt-1 text-sm text-slate-300">
                  {isAr
                    ? activeAsset?.name_ar || activeAsset?.name_en
                    : activeAsset?.name_en}
                </p>

                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-q-obsidianBorder pt-4 text-xs">
                  <div>
                    <div className="text-slate-400">{isAr ? "الشموع المخزنة" : "Cached Bars"}</div>
                    <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                      {activeAsset?.bar_count.toLocaleString() ?? "0"}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">{isAr ? "السوق / العملة" : "Exchange / CCY"}</div>
                    <div dir="ltr" className="mt-0.5 font-mono text-sm font-semibold text-q-surface">
                      {activeAsset?.exchange ?? "Tadawul"} · {activeAsset?.currency ?? "SAR"}
                    </div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-slate-400">{isAr ? "النطاق الزمني" : "Date Coverage"}</div>
                    <div dir="ltr" className="mt-0.5 font-mono text-xs text-q-powder">
                      {activeAsset?.first_ts ?? "2021-01-03"} → {activeAsset?.last_ts ?? "2026-04-02"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-2">
                <button
                  onClick={() => openInStudio(activeAsset?.ticker ?? "2222.SR")}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-q-azure py-2.5 text-xs font-semibold text-white transition hover:bg-q-azureDeep"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  {isAr ? "اختبر في الاستوديو البحثي" : "Open in Research Studio"}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={(e) => setIngestDrawerOpen(true, captureAnchorRect(e.currentTarget))}
                  className="w-full rounded-full bg-q-obsidianSurface py-2 text-xs font-medium text-q-powder transition hover:bg-q-obsidianBorder"
                >
                  {isAr ? "تحديث الشموع في Postgres" : "Sync Latest Bars to Postgres"}
                </button>
              </div>
            </div>
          </div>

          {/* Watchlist + Live Candlestick + Tadawul-Aware Volume Profile */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="q-card overflow-hidden lg:col-span-4">
              <div className="border-b border-q-slate px-5 py-3.5">
                <span className="q-eyebrow">
                  {isAr ? "قائمة المتابعة المسجلة" : "Registered TASI & Global Watchlist"}
                </span>
              </div>
              <div className="divide-y divide-q-subtle">
                {assets.map((a) => {
                  const selected = a.ticker === activeAsset?.ticker;
                  return (
                    <div
                      key={a.ticker}
                      onClick={() => setActiveTicker(a.ticker)}
                      className={`flex cursor-pointer items-center justify-between px-4 py-3 text-xs transition ${
                        selected ? "bg-q-subtle" : "hover:bg-q-canvas/70"
                      }`}
                    >
                      <div>
                        <div className="font-mono font-semibold text-q-obsidian">
                          <bdi dir="ltr">{a.ticker}</bdi>
                        </div>
                        <div className="text-[11px] text-q-inkSecondary">
                          {isAr ? a.name_ar || a.name_en : a.name_en}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-q-canvas px-2 py-0.5 font-mono text-[10px] text-q-inkSecondary">
                          {a.bar_count.toLocaleString()}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openInStudio(a.ticker);
                          }}
                          className="rounded-full border border-q-slate bg-q-surface px-2.5 py-1 text-[10px] font-semibold text-q-azureDeep hover:border-q-azure"
                        >
                          {isAr ? "استوديو" : "Studio"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="q-card space-y-2 p-5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <Explainable id="candlesticks" ticker={activeAsset?.ticker}>
                  <span className="q-eyebrow">
                    <bdi dir="ltr">{activeAsset?.ticker}</bdi> —{" "}
                    {isAr ? `${candles.length} شمعة يومية` : `${candles.length} Daily OHLCV Bars`}
                  </span>
                </Explainable>
                <span className="font-mono text-[10px] text-q-inkMuted">TADAWUL · SAR</span>
              </div>
              <ChartPlainNarrative
                conceptId="candlesticks"
                ticker={activeAsset?.ticker}
                textAr={`كل شمعة تلخّص يوم تداول كامل لسهم ${activeAsset?.ticker ?? "2222.SR"}: الأخضر يعني إغلاق أعلى من الافتتاح، والأحمر يعني سيطرة البيع.`}
                textEn={`Each candle summarizes one Tadawul session for ${activeAsset?.ticker ?? "2222.SR"}: green closes above open, red closes below.`}
              />
              <CandlestickChart candles={candles} height={310} />
            </div>

            <div className="space-y-2 lg:col-span-3">
              <ChartPlainNarrative
                conceptId="volume_profile"
                ticker={activeAsset?.ticker}
                textAr="أطول شريط أفقي هو نقطة التحكم (POC) — السعر الذي تركزت عنده أكبر سيولة."
                textEn="The longest horizontal bar is the Point of Control (POC) — where most volume traded."
              />
              <TadawulVolumeProfile
                candles={candles}
                ticker={activeAsset?.ticker ?? "2222.SR"}
                isAr={isAr}
              />
            </div>
          </div>
        </>
      ) : (
        /* MACROECONOMICS VIEW */
        <div className="space-y-5">
          <EconomicsLabPanel />

          <ChartPlainNarrative
            conceptId="macro_clock"
            textAr="ساعة الدورة الاقتصادية تربط فائدة ساما (Repo) بسعر برنت لتحديد ما إذا كانت البيئة مواتية للبنوك أم للطاقة."
            textEn="The Saudi Macro Clock maps SAMA Repo against Brent Crude to show whether banks or energy lead the regime."
          />
          <MacroCycleClock isAr={isAr} />

          <div className="grid gap-4 md:grid-cols-3">
            {macroSeries.map((ms) => {
              const active = ms.code === selectedMacroCode;
              return (
                <button
                  key={ms.code}
                  onClick={() => setSelectedMacroCode(ms.code)}
                  className={`q-card p-5 text-start transition ${
                    active ? "border-q-azure bg-q-subtle shadow-sm" : "hover:border-q-powder"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-semibold uppercase text-q-azureDeep">
                      <bdi dir="ltr">{ms.code}</bdi>
                    </span>
                    <span className="rounded-full bg-q-canvas px-2 py-0.5 font-mono text-[10px] text-q-inkMuted">
                      {ms.source}
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-q-obsidian">
                    {isAr ? ms.name_ar || ms.name_en : ms.name_en}
                  </p>
                  <p dir="ltr" className="mt-3 font-mono text-2xl font-semibold text-q-obsidian tabular-nums">
                    {ms.latest_value ?? "—"} <span className="text-xs text-q-inkMuted">{ms.unit}</span>
                  </p>
                </button>
              );
            })}
          </div>

          <div className="q-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="q-eyebrow">
                {isAr ? "السلسلة الزمنية للاقتصاد الكلي" : "Macroeconomic Time Series"} —{" "}
                <bdi dir="ltr">{selectedMacroCode}</bdi>
              </span>
              <button
                onClick={() => openInStudio(activeTicker)}
                className="rounded-full border border-q-slate bg-q-canvas px-3 py-1 text-xs font-medium text-q-azureDeep hover:border-q-azure"
              >
                {isAr ? "قيّم الاستراتيجية في هذا النظام ←" : "Evaluate Regime in Studio →"}
              </button>
            </div>
            <div className="h-72 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={macroChartData}>
                  <defs>
                    <linearGradient id="qMacroGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2584F5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2584F5" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                  />
                  <YAxis
                    tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                    domain={["auto", "auto"]}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0B0F14",
                      border: "1px solid #233040",
                      borderRadius: "12px",
                      color: "#F4F9FF",
                      fontSize: "11px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#2584F5"
                    strokeWidth={2.2}
                    fill="url(#qMacroGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
