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
  if (val >= 0.7) return "bg-emerald-500/40 text-emerald-100";
  if (val >= 0.3) return "bg-emerald-500/20 text-emerald-200";
  if (val <= -0.7) return "bg-rose-500/40 text-rose-100";
  if (val <= -0.3) return "bg-rose-500/20 text-rose-200";
  return "bg-slate-800/70 text-slate-300";
}

export function EconomicsLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();

  const [tab, setTab] = useState<EconTab>("macro");
  const [selectedMacroCode, setSelectedMacroCode] = useState<string>("FRED:DCOILBRENTEU");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Macro queries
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
    mutationFn: (code: string) =>
      api.syncMacroSeries({ code, start_date: "2015-01-01" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["macro-series"] });
      qc.invalidateQueries({ queryKey: ["macro-obs", selectedMacroCode] });
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  // Correlation state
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

  // Regime state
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

  // Event study state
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">
            {isAr ? "الاقتصاد الكلي والاقتصاد القياسي" : "Macro & Econometrics Lab"}
          </h2>
          <p className="text-xs text-slate-400">
            {isAr
              ? "بيانات FRED والبنك الدولي (السعودية والعالم)، مصفوفات الارتباط، تحليل الأنظمة السوقية، ودراسات الأحداث (CAR)."
              : "FRED & World Bank macro series, cross-asset correlation matrices, market regime attribution, and CAR event studies."}
          </p>
        </div>

        <div className="flex rounded-lg border border-border bg-bg p-1">
          {[
            { k: "macro" as EconTab, icon: Landmark, en: "Macro Series", ar: "السلاسل الاقتصادية" },
            { k: "correlation" as EconTab, icon: Network, en: "Correlations", ar: "الارتباطات" },
            { k: "regimes_events" as EconTab, icon: BarChart3, en: "Regimes & Events", ar: "الأنظمة والأحداث" },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.k}
                onClick={() => {
                  setTab(t.k);
                  setErrorMsg(null);
                }}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  tab === t.k ? "bg-accent/15 text-accent" : "text-slate-400 hover:text-slate-200"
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
        <div className="rounded-lg border border-loss/40 bg-loss/10 p-3 text-xs text-loss">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: MACRO SERIES */}
      {tab === "macro" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-2 rounded-xl border border-border bg-surface p-4">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              {isAr ? "المؤشرات الكلية (FRED / World Bank)" : "Macro Catalog (FRED & World Bank)"}
            </h3>
            {macroList.map((m) => (
              <div
                key={m.code}
                onClick={() => setSelectedMacroCode(m.code)}
                className={`cursor-pointer rounded-lg border p-3 transition ${
                  selectedMacroCode === m.code
                    ? "border-accent bg-accent/10"
                    : "border-border bg-bg hover:border-slate-600"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-100">
                      {isAr && m.name_ar ? m.name_ar : m.name_en}
                    </p>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {m.code} · {m.observation_count} obs
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      syncMacroMutation.mutate(m.code);
                    }}
                    disabled={syncMacroMutation.isPending}
                    className="rounded-md border border-border bg-surface p-1.5 text-slate-300 hover:border-accent hover:text-accent"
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
                  <p className="mt-1.5 font-mono text-xs font-bold text-accent">
                    {m.latest_value} <span className="text-[10px] font-normal text-slate-400">{m.unit}</span>
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-surface p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-mono text-sm font-bold text-slate-100">{selectedMacroCode}</h3>
              <button
                onClick={() => syncMacroMutation.mutate(selectedMacroCode)}
                disabled={syncMacroMutation.isPending}
                className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-bg"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {isAr ? "مزامنة السلسلة" : "Sync Series"}
              </button>
            </div>
            {macroObs.length === 0 ? (
              <div className="flex h-72 items-center justify-center text-xs text-slate-500">
                {isAr
                  ? "اضغط على مزامنة السلسلة لجلب البيانات الحقيقية وحفظها في PostgreSQL."
                  : "Click Sync Series to fetch real macro observations into PostgreSQL."}
              </div>
            ) : (
              <div className="h-80 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={macroObs}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="obs_date" stroke="#64748b" tick={{ fontSize: 10 }} minTickGap={35} />
                    <YAxis stroke="#64748b" tick={{ fontSize: 10 }} domain={["auto", "auto"]} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "11px" }}
                    />
                    <Area type="monotone" dataKey="value" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.15} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CORRELATION MATRIX */}
      {tab === "correlation" && (
        <div className="space-y-5">
          <div className="grid gap-4 rounded-xl border border-border bg-surface p-5 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Market Tickers (comma-separated)</label>
              <input
                dir="ltr"
                value={corrTickers}
                onChange={(e) => setCorrTickers(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Macro Codes (optional)</label>
              <input
                dir="ltr"
                value={corrMacros}
                onChange={(e) => setCorrMacros(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={corrStart}
                onChange={(e) => setCorrStart(e.target.value)}
                className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
              <input
                type="date"
                value={corrEnd}
                onChange={(e) => setCorrEnd(e.target.value)}
                className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <div className="flex items-center">
              <button
                onClick={() => corrMutation.mutate()}
                disabled={corrMutation.isPending}
                className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg"
              >
                <Play className="h-3.5 w-3.5" />
                {isAr ? "حساب مصفوفة الارتباط" : "Compute Correlation Matrix"}
              </button>
            </div>
          </div>

          {corrRes && (
            <div className="overflow-x-auto rounded-xl border border-border bg-surface p-5" dir="ltr">
              <p className="mb-3 font-mono text-xs text-slate-400">
                {corrRes.observations} overlapping return observations ({corrRes.start_date} → {corrRes.end_date})
              </p>
              <table className="w-full border-separate border-spacing-1 text-center font-mono text-xs">
                <thead>
                  <tr>
                    <th className="p-2" />
                    {corrRes.labels.map((lbl) => (
                      <th key={lbl} className="p-2 text-slate-300">
                        {lbl}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {corrRes.labels.map((rowLbl, rIdx) => (
                    <tr key={rowLbl}>
                      <td className="p-2 text-start font-semibold text-slate-300">{rowLbl}</td>
                      {corrRes.matrix[rIdx].map((val, cIdx) => (
                        <td key={cIdx} className={`rounded p-2.5 font-semibold ${corrColor(val)}`}>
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
          {/* Regime Attribution */}
          <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <BarChart3 className="h-4 w-4 text-accent" />
              {isAr ? "تحليل الأداء حسب أنظمة السوق" : "Per-Regime Strategy Attribution"}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={regRunId || runs[0]?.id || ""}
                onChange={(e) => setRegRunId(e.target.value)}
                className="rounded-lg border border-border bg-bg px-3 py-2 text-xs"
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
                className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <button
              onClick={() => regMutation.mutate()}
              disabled={regMutation.isPending || runs.length === 0}
              className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg disabled:opacity-40"
            >
              <Play className="h-3.5 w-3.5" />
              {isAr ? "تحليل الأنظمة" : "Run Regime Attribution"}
            </button>

            {regRes && (
              <div className="space-y-2 pt-2">
                <p className="font-mono text-[11px] text-slate-400">
                  Vol Split: {regRes.vol_threshold_annualized_pct}% · {regRes.total_bars_analyzed} bars
                </p>
                {regRes.regimes.map((row) => (
                  <div
                    key={row.regime}
                    className="flex items-center justify-between rounded-lg border border-border bg-bg px-3 py-2.5 font-mono text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-200">{row.regime}</span>
                      <span className="ms-2 text-[10px] text-slate-400">({row.pct_of_time}%)</span>
                    </div>
                    <div className="flex gap-4">
                      <span className={row.cumulative_return_pct >= 0 ? "text-profit" : "text-loss"}>
                        {row.cumulative_return_pct >= 0 ? "+" : ""}
                        {row.cumulative_return_pct}%
                      </span>
                      <span className="text-slate-300">S: {row.sharpe_ratio}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Event Study */}
          <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <CalendarRange className="h-4 w-4 text-accent" />
              {isAr ? "دراسة الأحداث (CAR)" : "Market-Model Event Study (CAR)"}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                dir="ltr"
                value={evTicker}
                onChange={(e) => setEvTicker(e.target.value)}
                placeholder="2222.SR"
                className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
              <input
                dir="ltr"
                value={evBench}
                onChange={(e) => setEvBench(e.target.value)}
                placeholder="^TASI.SR"
                className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
              />
            </div>
            <input
              dir="ltr"
              value={evDates}
              onChange={(e) => setEvDates(e.target.value)}
              placeholder="YYYY-MM-DD, YYYY-MM-DD"
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
            />
            <button
              onClick={() => evMutation.mutate()}
              disabled={evMutation.isPending}
              className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg"
            >
              <Play className="h-3.5 w-3.5" />
              {isAr ? "تشغيل دراسة الأحداث" : "Run Event Study"}
            </button>

            {evRes && (
              <div className="space-y-3 pt-2">
                <div className="flex gap-6 font-mono text-xs">
                  <span>
                    CAR:{" "}
                    <strong
                      className={
                        evRes.cumulative_abnormal_return_pct >= 0 ? "text-profit" : "text-loss"
                      }
                    >
                      {evRes.cumulative_abnormal_return_pct}%
                    </strong>
                  </span>
                  <span>
                    t-stat: <strong className="text-accent">{evRes.t_stat}</strong>
                  </span>
                  <span className="text-slate-400">Events: {evRes.events_analyzed}</span>
                </div>
                <div className="h-52 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evRes.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="day" stroke="#64748b" tick={{ fontSize: 10 }} />
                      <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                      <ReferenceLine x={0} stroke="#f59e0b" strokeDasharray="3 3" />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", fontSize: "11px" }}
                      />
                      <Line type="monotone" dataKey="car_pct" name="CAR %" stroke="#38bdf8" strokeWidth={2} dot={false} />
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
