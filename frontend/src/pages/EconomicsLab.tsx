import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, CalendarRange, Landmark, Network, Play, RefreshCw } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  api,
  type CorrelationMatrixResponse,
  type EventStudyResponse,
  type RegimeAttributionResponse,
} from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";

type EconTab = "macro" | "correlation" | "regimes_events";

function corrColor(val: number): string {
  if (val >= 0.7) return "bg-q-azure text-white";
  if (val >= 0.3) return "bg-q-powder text-q-obsidian";
  if (val <= -0.7) return "bg-q-obsidian text-q-surface";
  if (val <= -0.3) return "bg-q-negativeBg text-q-negative";
  return "bg-q-canvas text-q-inkSecondary";
}

export function EconomicsLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();

  const [tab, setTab] = useState<EconTab>("macro");
  const [selectedMacroCode, setSelectedMacroCode] = useState<string>("FRED:DCOILBRENTEU");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: macroList = [] } = useQuery({
    queryKey: ["macro-series"],
    queryFn: api.listMacroSeries,
  });

  const { data: macroObs = [] } = useQuery({
    queryKey: ["macro-obs", selectedMacroCode],
    queryFn: () => api.getMacroObservations(selectedMacroCode),
    enabled: Boolean(selectedMacroCode),
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["runs"],
    queryFn: api.listRuns,
  });

  const syncMacroMutation = useMutation({
    mutationFn: (code: string) => api.syncMacroSeries({ code, start_date: "2015-01-01" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["macro-series"] });
      qc.invalidateQueries({ queryKey: ["macro-obs", selectedMacroCode] });
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const [corrTickers, setCorrTickers] = useState("^TASI.SR, 2222.SR, 1180.SR, BZ=F, SPY");
  const [corrMacros, setCorrMacros] = useState("FRED:DCOILBRENTEU, FRED:DGS10");
  const [corrStart, setCorrStart] = useState("2022-01-01");
  const [corrEnd, setCorrEnd] = useState("2025-12-31");
  const [corrRes, setCorrRes] = useState<CorrelationMatrixResponse | null>(null);

  const corrMutation = useMutation({
    mutationFn: () =>
      api.runCorrelation({
        tickers: corrTickers.split(",").map((s) => s.trim()).filter(Boolean),
        macro_codes: corrMacros.split(",").map((s) => s.trim()).filter(Boolean),
        start_date: corrStart,
        end_date: corrEnd,
        auto_sync_data: true,
      }),
    onSuccess: (d) => {
      setCorrRes(d);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const [regRunId, setRegRunId] = useState("");
  const [regMarket, setRegMarket] = useState("^TASI.SR");
  const [regRes, setRegRes] = useState<RegimeAttributionResponse | null>(null);

  const regMutation = useMutation({
    mutationFn: () =>
      api.runRegimeAttribution({
        run_id: regRunId || runs[0]?.id || "",
        market_ticker: regMarket,
        trend_window: 50,
        vol_window: 20,
        auto_sync_data: true,
      }),
    onSuccess: (d) => {
      setRegRes(d);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const [evTicker, setEvTicker] = useState("2222.SR");
  const [evBench, setEvBench] = useState("^TASI.SR");
  const [evDates, setEvDates] = useState("2023-06-04, 2024-06-02, 2024-11-05");
  const [evRes, setEvRes] = useState<EventStudyResponse | null>(null);

  const evMutation = useMutation({
    mutationFn: () =>
      api.runEventStudy({
        ticker: evTicker,
        benchmark_ticker: evBench,
        event_dates: evDates.split(",").map((s) => s.trim()).filter(Boolean),
        pre_window: 10,
        post_window: 10,
        estimation_window: 90,
        start_date: "2022-01-01",
        end_date: "2025-12-31",
        auto_sync_data: true,
      }),
    onSuccess: (d) => {
      setEvRes(d);
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const activeMacroMeta = macroList.find((m) => m.code === selectedMacroCode);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="q-eyebrow">
            {isAr ? "05 // الاقتصاد الكلي والاقتصاد القياسي" : "05 // Macroeconomics & Econometrics Lab"}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-q-obsidian">
            {isAr
              ? "السلاسل الكلية، الارتباطات، الأنظمة السوقية ودراسات الأحداث"
              : "FRED & World Bank Macro, Correlations, Regimes & Event Studies"}
          </h2>
        </div>

        <div className="flex rounded-full border border-q-slate bg-q-subtle p-1">
          {[
            { k: "macro" as EconTab, icon: Landmark, en: "Macro Series", ar: "السلاسل الاقتصادية" },
            { k: "correlation" as EconTab, icon: Network, en: "Correlations", ar: "الارتباطات" },
            {
              k: "regimes_events" as EconTab,
              icon: BarChart3,
              en: "Regimes & Events",
              ar: "الأنظمة والأحداث",
            },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.k}
                onClick={() => {
                  setTab(t.k);
                  setErrorMsg(null);
                }}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  tab === t.k
                    ? "bg-q-obsidian text-q-surface shadow-sm"
                    : "text-q-inkSecondary hover:text-q-obsidian"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {isAr ? t.ar : t.en}
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-inner border border-q-negative/30 bg-q-negativeBg p-3.5 text-xs font-medium text-q-negative">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: MACRO SERIES */}
      {tab === "macro" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="q-card space-y-2.5 p-5 lg:col-span-4">
            <h3 className="q-eyebrow mb-3">
              {isAr ? "المؤشرات الكلية (FRED / World Bank)" : "Macro Catalog (FRED & World Bank)"}
            </h3>
            {macroList.map((m) => (
              <div
                key={m.code}
                onClick={() => setSelectedMacroCode(m.code)}
                className={`cursor-pointer rounded-inner border p-3.5 transition ${
                  selectedMacroCode === m.code
                    ? "border-q-azure bg-q-subtle shadow-sm"
                    : "border-q-slate bg-q-canvas/60 hover:border-q-powder hover:bg-q-subtle/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-q-obsidian">
                      {isAr && m.name_ar ? m.name_ar : m.name_en}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-q-inkMuted">
                      {m.code} · {m.observation_count} obs
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      syncMacroMutation.mutate(m.code);
                    }}
                    disabled={syncMacroMutation.isPending}
                    className="rounded-full border border-q-slate bg-q-surface p-1.5 text-q-inkSecondary hover:border-q-azure hover:text-q-azure"
                    title="Sync"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        syncMacroMutation.isPending ? "animate-spin" : ""
                      }`}
                    />
                  </button>
                </div>
                {m.latest_value !== null && (
                  <p className="mt-2 font-mono text-sm font-semibold text-q-azureDeep tabular-nums">
                    {m.latest_value}{" "}
                    <span className="text-[10px] font-normal text-q-inkMuted">{m.unit}</span>
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-5 lg:col-span-8">
            {/* Obsidian Macro Focal Banner */}
            <div className="q-obsidian-card flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-q-powder/80">
                  {selectedMacroCode}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-q-surface">
                  {activeMacroMeta
                    ? isAr && activeMacroMeta.name_ar
                      ? activeMacroMeta.name_ar
                      : activeMacroMeta.name_en
                    : selectedMacroCode}
                </h3>
              </div>
              <div className="flex items-center gap-4">
                {activeMacroMeta?.latest_value !== null && activeMacroMeta?.latest_value !== undefined && (
                  <div className="text-end">
                    <div className="font-mono text-3xl font-semibold text-q-powder tabular-nums">
                      {activeMacroMeta.latest_value}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {activeMacroMeta.unit}
                    </div>
                  </div>
                )}
                <button
                  onClick={() => syncMacroMutation.mutate(selectedMacroCode)}
                  disabled={syncMacroMutation.isPending}
                  className="flex items-center gap-1.5 rounded-xl bg-q-canvas px-4 py-2 text-xs font-semibold text-q-obsidian transition hover:bg-q-powder"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {isAr ? "مزامنة السلسلة" : "Sync Series"}
                </button>
              </div>
            </div>

            <div className="q-card p-6">
              {macroObs.length === 0 ? (
                <div className="flex h-72 items-center justify-center text-xs text-q-inkSecondary">
                  {isAr
                    ? "اضغط على مزامنة السلسلة لجلب البيانات الحقيقية وحفظها في PostgreSQL."
                    : "Click Sync Series to fetch real macro observations into PostgreSQL."}
                </div>
              ) : (
                <div className="h-80 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={macroObs}>
                      <defs>
                        <linearGradient id="qMacroGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2584F5" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#2584F5" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                      <XAxis
                        dataKey="obs_date"
                        tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                        axisLine={{ stroke: "#CDDCE8" }}
                        tickLine={false}
                        minTickGap={35}
                      />
                      <YAxis
                        tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                        axisLine={false}
                        tickLine={false}
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0B0F14",
                          border: "1px solid #233040",
                          borderRadius: "12px",
                          color: "#F4F9FF",
                          fontSize: "11px",
                          fontFamily: "IBM Plex Mono",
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
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CORRELATION MATRIX */}
      {tab === "correlation" && (
        <div className="space-y-5">
          <div className="q-card grid gap-4 p-6 md:grid-cols-2">
            <div>
              <label className="q-eyebrow mb-1.5 block">Market Tickers (comma-separated)</label>
              <input
                dir="ltr"
                value={corrTickers}
                onChange={(e) => setCorrTickers(e.target.value)}
                className="q-input w-full font-mono text-xs"
              />
            </div>
            <div>
              <label className="q-eyebrow mb-1.5 block">Macro Codes (optional)</label>
              <input
                dir="ltr"
                value={corrMacros}
                onChange={(e) => setCorrMacros(e.target.value)}
                className="q-input w-full font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={corrStart}
                onChange={(e) => setCorrStart(e.target.value)}
                className="q-input font-mono text-xs"
              />
              <input
                type="date"
                value={corrEnd}
                onChange={(e) => setCorrEnd(e.target.value)}
                className="q-input font-mono text-xs"
              />
            </div>
            <div className="flex items-center">
              <button
                onClick={() => corrMutation.mutate()}
                disabled={corrMutation.isPending}
                className="q-btn-primary flex items-center gap-2 px-4 py-2.5 text-xs"
              >
                <Play className="h-3.5 w-3.5" />
                {isAr ? "حساب مصفوفة الارتباط" : "Compute Correlation Matrix"}
              </button>
            </div>
          </div>

          {corrRes && (
            <div className="q-card overflow-x-auto p-6" dir="ltr">
              <p className="mb-4 font-mono text-xs text-q-inkSecondary">
                {corrRes.observations} overlapping return observations ({corrRes.start_date} →{" "}
                {corrRes.end_date})
              </p>
              <table className="w-full border-separate border-spacing-1.5 text-center font-mono text-xs tabular-nums">
                <thead>
                  <tr>
                    <th className="p-2" />
                    {corrRes.labels.map((lbl) => (
                      <th key={lbl} className="p-2 text-q-obsidian">
                        {lbl}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {corrRes.labels.map((rowLbl, rIdx) => (
                    <tr key={rowLbl}>
                      <td className="p-2 text-start font-semibold text-q-obsidian">{rowLbl}</td>
                      {corrRes.matrix[rIdx].map((val, cIdx) => (
                        <td
                          key={cIdx}
                          className={`rounded-lg p-2.5 font-semibold ${corrColor(val)}`}
                        >
                          {val.toFixed(2)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: REGIMES & EVENT STUDY */}
      {tab === "regimes_events" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="q-card space-y-4 p-6">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-q-obsidian">
              <BarChart3 className="h-4 w-4 text-q-azure" />
              {isAr ? "تحليل الأداء حسب أنظمة السوق" : "Per-Regime Strategy Attribution"}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={regRunId || runs[0]?.id || ""}
                onChange={(e) => setRegRunId(e.target.value)}
                className="q-input text-xs"
              >
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.strategy_name || "Strategy"} ({r.tickers.join(",")})
                  </option>
                ))}
              </select>
              <input
                dir="ltr"
                value={regMarket}
                onChange={(e) => setRegMarket(e.target.value)}
                placeholder="^TASI.SR"
                className="q-input font-mono text-xs"
              />
            </div>
            <button
              onClick={() => regMutation.mutate()}
              disabled={regMutation.isPending || runs.length === 0}
              className="q-btn-primary flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              {isAr ? "تحليل الأنظمة" : "Run Regime Attribution"}
            </button>

            {regRes && (
              <div className="space-y-2.5 pt-2">
                <p className="font-mono text-[11px] text-q-inkMuted">
                  Vol Split: {regRes.vol_threshold_annualized_pct}% · {regRes.total_bars_analyzed}{" "}
                  bars
                </p>
                {regRes.regimes.map((row) => (
                  <div
                    key={row.regime}
                    className="flex items-center justify-between rounded-inner border border-q-slate bg-q-canvas/70 px-4 py-3 font-mono text-xs tabular-nums"
                  >
                    <div>
                      <span className="font-semibold text-q-obsidian">{row.regime}</span>
                      <span className="ms-2 text-[10px] text-q-inkMuted">
                        ({row.pct_of_time}%)
                      </span>
                    </div>
                    <div className="flex gap-4">
                      <span
                        className={`font-semibold ${
                          row.cumulative_return_pct >= 0 ? "text-q-positive" : "text-q-negative"
                        }`}
                      >
                        {row.cumulative_return_pct >= 0 ? "+" : ""}
                        {row.cumulative_return_pct}%
                      </span>
                      <span className="text-q-inkSecondary">S: {row.sharpe_ratio}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="q-card space-y-4 p-6">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-q-obsidian">
              <CalendarRange className="h-4 w-4 text-q-azure" />
              {isAr ? "دراسة الأحداث (CAR)" : "Market-Model Event Study (CAR)"}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                dir="ltr"
                value={evTicker}
                onChange={(e) => setEvTicker(e.target.value)}
                placeholder="2222.SR"
                className="q-input font-mono text-xs"
              />
              <input
                dir="ltr"
                value={evBench}
                onChange={(e) => setEvBench(e.target.value)}
                placeholder="^TASI.SR"
                className="q-input font-mono text-xs"
              />
            </div>
            <input
              dir="ltr"
              value={evDates}
              onChange={(e) => setEvDates(e.target.value)}
              placeholder="YYYY-MM-DD, YYYY-MM-DD"
              className="q-input w-full font-mono text-xs"
            />
            <button
              onClick={() => evMutation.mutate()}
              disabled={evMutation.isPending}
              className="q-btn-obsidian flex items-center gap-2 px-4 py-2 text-xs"
            >
              <Play className="h-3.5 w-3.5" />
              {isAr ? "تشغيل دراسة الأحداث" : "Run Event Study"}
            </button>

            {evRes && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap gap-6 font-mono text-xs tabular-nums">
                  <span>
                    CAR:{" "}
                    <strong
                      className={
                        evRes.cumulative_abnormal_return_pct >= 0
                          ? "text-q-positive"
                          : "text-q-negative"
                      }
                    >
                      {evRes.cumulative_abnormal_return_pct}%
                    </strong>
                  </span>
                  <span>
                    t-stat: <strong className="text-q-azureDeep">{evRes.t_stat}</strong>
                  </span>
                  <span className="text-q-inkMuted">Events: {evRes.events_analyzed}</span>
                </div>
                <div className="h-52 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evRes.series}>
                      <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                      />
                      <YAxis
                        tick={{ fill: "#64748B", fontSize: 10, fontFamily: "IBM Plex Mono" }}
                      />
                      <ReferenceLine x={0} stroke="#0B0F14" strokeDasharray="3 3" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0B0F14",
                          border: "1px solid #233040",
                          borderRadius: "12px",
                          color: "#F4F9FF",
                          fontSize: "11px",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="car_pct"
                        name="CAR %"
                        stroke="#2584F5"
                        strokeWidth={2.2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
