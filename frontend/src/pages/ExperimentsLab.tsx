import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Search, Sparkles } from "lucide-react";
import { api, type RunDetail, type RunTrade } from "@/api/client";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { EquityChart } from "@/components/charts/EquityChart";
import { useLanguage } from "@/contexts/LanguageContext";

export function ExperimentsLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();

  const [strategyVersionId, setStrategyVersionId] = useState("");
  const [ticker, setTicker] = useState("2222.SR");
  const [benchmark, setBenchmark] = useState("^TASI.SR");
  const [startDate, setStartDate] = useState("2022-01-01");
  const [endDate, setEndDate] = useState("2025-12-31");
  const [capital, setCapital] = useState(100000);
  const [commission, setCommission] = useState(0.1);
  const [slippage, setSlippage] = useState(5);
  const [stopLoss, setStopLoss] = useState<string>("5");
  const [takeProfit, setTakeProfit] = useState<string>("12");
  const [trailingStop, setTrailingStop] = useState<string>("");
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [selectedTrade, setSelectedTrade] = useState<RunTrade | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const { data: strategies = [] } = useQuery({
    queryKey: ["strategies"],
    queryFn: api.listStrategies,
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["runs"],
    queryFn: api.listRuns,
  });

  const activeRunId = selectedRunId ?? runs[0]?.id ?? null;

  const { data: runDetail } = useQuery<RunDetail>({
    queryKey: ["run", activeRunId],
    queryFn: () => api.getRun(activeRunId!),
    enabled: Boolean(activeRunId),
  });

  const activeTicker = runDetail?.tickers[0];
  const { data: runCandles = [] } = useQuery({
    queryKey: ["run-candles", activeTicker, runDetail?.start_date, runDetail?.end_date],
    queryFn: () => api.getCandles(activeTicker!, runDetail?.start_date, runDetail?.end_date),
    enabled: Boolean(activeTicker && runDetail),
  });

  const runMutation = useMutation({
    mutationFn: () =>
      api.runBacktest({
        strategy_version_id: strategyVersionId,
        ticker,
        benchmark_ticker: benchmark || null,
        start_date: startDate,
        end_date: endDate,
        initial_capital: capital,
        commission_pct: commission,
        slippage_bps: slippage,
        max_position_pct: 100,
        stop_loss_pct: stopLoss ? Number(stopLoss) : null,
        take_profit_pct: takeProfit ? Number(takeProfit) : null,
        trailing_stop_pct: trailingStop ? Number(trailingStop) : null,
        execution_timing: "next_open",
        auto_sync_data: true,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["runs"] });
      setSelectedRunId(res.id);
      setSelectedTrade(null);
      setErrMsg(null);
    },
    onError: (err: Error) => setErrMsg(err.message),
  });

  const m = runDetail?.metrics ?? {};
  const totalRet = Number(m.total_return_pct ?? 0);

  return (
    <div className="space-y-6">
      <div>
        <p className="q-eyebrow">
          {isAr ? "03 // مختبر التجارب والاختبار الخلفي" : "03 // Reproducible Backtest Experiments"}
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-q-obsidian">
          {isAr
            ? "تشريح العوائد والصفقات بدقة تداول تاسي"
            : "Backtest Telemetry, Equity Divergence & Trade Dissection"}
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Runner Config & History */}
        <div className="space-y-5 lg:col-span-3">
          <div className="q-card space-y-3.5 p-5">
            <h3 className="q-eyebrow">
              {isAr ? "تشغيل تجربة Backtest" : "Configure Backtest Run"}
            </h3>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-q-inkSecondary">
                {isAr ? "الخوارزمية" : "Strategy Version"}
              </label>
              <select
                value={strategyVersionId}
                onChange={(e) => setStrategyVersionId(e.target.value)}
                className="q-input w-full text-xs"
              >
                <option value="">{isAr ? "اختر خوارزمية..." : "Select strategy..."}</option>
                {strategies.map((s) =>
                  s.latest_version ? (
                    <option key={s.latest_version.id} value={s.latest_version.id}>
                      {s.name} (v{s.latest_version.version_number})
                    </option>
                  ) : null
                )}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-q-inkSecondary">
                  {isAr ? "السهم" : "Ticker"}
                </label>
                <input
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value)}
                  className="q-input w-full font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-q-inkSecondary">
                  {isAr ? "المؤشر" : "Benchmark"}
                </label>
                <input
                  value={benchmark}
                  onChange={(e) => setBenchmark(e.target.value)}
                  className="q-input w-full font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="q-input font-mono text-[11px]"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="q-input font-mono text-[11px]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-medium text-q-inkMuted">Capital</label>
                <input
                  type="number"
                  value={capital}
                  onChange={(e) => setCapital(Number(e.target.value))}
                  className="q-input w-full px-2 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-q-inkMuted">Comm %</label>
                <input
                  type="number"
                  step="0.01"
                  value={commission}
                  onChange={(e) => setCommission(Number(e.target.value))}
                  className="q-input w-full px-2 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-medium text-q-inkMuted">Slip bps</label>
                <input
                  type="number"
                  value={slippage}
                  onChange={(e) => setSlippage(Number(e.target.value))}
                  className="q-input w-full px-2 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-q-negative">SL %</label>
                <input
                  type="number"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  placeholder="—"
                  className="q-input w-full px-2 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-q-positive">TP %</label>
                <input
                  type="number"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  placeholder="—"
                  className="q-input w-full px-2 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-q-warning">Trail %</label>
                <input
                  type="number"
                  value={trailingStop}
                  onChange={(e) => setTrailingStop(e.target.value)}
                  placeholder="—"
                  className="q-input w-full px-2 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            {errMsg && (
              <div className="rounded-inner border border-q-negative/30 bg-q-negativeBg p-2.5 text-[11px] font-medium text-q-negative">
                {errMsg}
              </div>
            )}

            <button
              onClick={() => runMutation.mutate()}
              disabled={runMutation.isPending || !strategyVersionId}
              className="q-btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-xs disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {runMutation.isPending
                ? isAr
                  ? "جارٍ التنفيذ..."
                  : "Running..."
                : isAr
                  ? "تشغيل الاختبار"
                  : "Run Backtest"}
            </button>
          </div>

          {/* Run History */}
          <div className="q-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="q-eyebrow">{isAr ? "سجل التجارب" : "Run History"}</h3>
              <span className="rounded-full bg-q-subtle px-2 py-0.5 font-mono text-[10px] text-q-azureDeep">
                {runs.length}
              </span>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {runs.map((r) => {
                const ret = Number(r.metrics?.total_return_pct ?? 0);
                return (
                  <div
                    key={r.id}
                    onClick={() => {
                      setSelectedRunId(r.id);
                      setSelectedTrade(null);
                    }}
                    className={`cursor-pointer rounded-inner border p-3 text-xs transition ${
                      activeRunId === r.id
                        ? "border-q-azure bg-q-subtle shadow-sm"
                        : "border-q-slate bg-q-canvas/60 hover:border-q-powder hover:bg-q-subtle/50"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-semibold text-q-obsidian">{r.tickers.join(", ")}</span>
                      <span
                        className={`font-semibold tabular-nums ${
                          ret >= 0 ? "text-q-positive" : "text-q-negative"
                        }`}
                      >
                        {ret >= 0 ? "+" : ""}
                        {ret.toFixed(2)}%
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-q-inkMuted tabular-nums">
                      {r.start_date} → {r.end_date} · Sharpe {String(r.metrics?.sharpe_ratio ?? "—")}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Deep Obsidian Hero + Charts + Trade Ledger */}
        <div className="space-y-5 lg:col-span-9">
          {!runDetail ? (
            <div className="q-card flex flex-col items-center justify-center py-24 text-center">
              <div className="q-orbital-pulse mb-4 h-12 w-12 rounded-full border-2 border-q-powder bg-q-subtle" />
              <p className="text-sm font-medium text-q-obsidian">
                {isAr ? "لا توجد تجربة محددة بعد" : "No Backtest Experiment Selected"}
              </p>
              <p className="mt-1 text-xs text-q-inkSecondary">
                {isAr
                  ? "اختر خوارزمية من المختبر وشغّل أول تجربة لعرض النتائج الحقيقية."
                  : "Select a saved strategy and run a backtest to inspect real metrics and trades."}
              </p>
            </div>
          ) : (
            <>
              {/* Hero Deep Obsidian Alpha Focal Card + Supporting Metrics Strip */}
              <div className="grid gap-5 lg:grid-cols-12">
                <div className="q-obsidian-card flex flex-col justify-between p-6 lg:col-span-5">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-q-powder/80">
                        {isAr ? "ملخص أداء الاستراتيجية" : "Strategy Alpha · Verified Run"}
                      </span>
                      <Sparkles className="h-4 w-4 text-q-azure" />
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="font-mono text-4xl font-semibold tracking-tight text-q-powder tabular-nums">
                        {totalRet >= 0 ? "+" : ""}
                        {totalRet.toFixed(2)}%
                      </span>
                      <span className="text-xs text-slate-400">TOTAL</span>
                    </div>
                    <div className="mt-5 grid grid-cols-2 gap-3 border-t border-q-obsidianBorder pt-4 text-xs">
                      <div>
                        <div className="text-slate-400">Sharpe / Sortino</div>
                        <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                          {String(m.sharpe_ratio ?? 0)} / {String(m.sortino_ratio ?? 0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Max Drawdown</div>
                        <div className="mt-0.5 font-mono text-sm font-semibold text-rose-300 tabular-nums">
                          -{Math.abs(Number(m.max_drawdown_pct ?? 0)).toFixed(2)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">CAGR</div>
                        <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                          {String(m.cagr_pct ?? 0)}%
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Alpha / Beta</div>
                        <div className="mt-0.5 font-mono text-sm font-semibold text-q-powder tabular-nums">
                          {String(m.alpha_pct ?? "—")}% / {String(m.beta ?? "—")}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-1.5 border-t border-q-obsidianBorder pt-4">
                    {(
                      [
                        { fmt: "markdown", label: ".md" },
                        { fmt: "csv", label: ".csv" },
                        { fmt: "latex", label: ".tex" },
                        { fmt: "pdf", label: "PDF Brief" },
                      ] as const
                    ).map((item) => (
                      <a
                        key={item.fmt}
                        href={api.runExportUrl(runDetail.id, item.fmt)}
                        download
                        className="rounded-full bg-q-obsidianSurface px-3 py-1 font-mono text-[10px] font-medium text-q-powder transition hover:bg-q-azure hover:text-white"
                      >
                        {item.label}
                      </a>
                    ))}
                  </div>
                </div>

                {/* Supporting Institutional Telemetry Cards */}
                <div className="grid grid-cols-2 gap-4 lg:col-span-7">
                  {[
                    {
                      label: isAr ? "نسبة الربح / عامل الربح" : "Win Rate / Profit Factor",
                      val: `${m.win_rate_pct ?? 0}% / ${m.profit_factor ?? 0}`,
                      sub: `${runDetail.trades.length} ${isAr ? "صفقة منفذة" : "executed trades"}`,
                    },
                    {
                      label: "VaR / CVaR (95%)",
                      val: `${m.var_95_pct ?? 0}% / ${m.cvar_95_pct ?? 0}%`,
                      sub: isAr ? "مخاطر الذيل الإحصائية" : "Tail risk distribution",
                    },
                    {
                      label: isAr ? "الأصول والنطاق" : "Universe & Window",
                      val: runDetail.tickers.join(", "),
                      sub: `${runDetail.start_date} → ${runDetail.end_date}`,
                    },
                    {
                      label: isAr ? "بصمة اللقطة SHA-256" : "Snapshot Hash (SHA-256)",
                      val: runDetail.data_snapshot_hash?.slice(0, 12) ?? "—",
                      sub: isAr ? "إعادة إنتاج حتمية" : "Deterministic reproducibility",
                    },
                  ].map((kpi) => (
                    <div key={kpi.label} className="q-card flex flex-col justify-between p-5">
                      <p className="q-eyebrow">{kpi.label}</p>
                      <p className="mt-2 font-mono text-lg font-semibold text-q-obsidian tabular-nums">
                        {kpi.val}
                      </p>
                      <p className="mt-1 text-[11px] text-q-inkMuted">{kpi.sub}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Real Equity & Drawdown Charts */}
              <EquityChart points={runDetail.equity_points} isAr={isAr} />

              {/* Real Candlestick + Trade Markers */}
              {runCandles.length > 0 && (
                <div className="space-y-2">
                  <h3 className="q-eyebrow px-1">
                    {isAr
                      ? "شارت الشموع مع إشارات الدخول والخروج الحقيقية"
                      : "Candlestick Chart with Executed Trade Markers"}
                  </h3>
                  <CandlestickChart candles={runCandles} trades={runDetail.trades} height={340} />
                </div>
              )}

              {/* Trade Dissection Ledger */}
              <div className="q-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-q-slate px-5 py-3.5">
                  <span className="q-eyebrow">
                    {isAr
                      ? `تشريح الصفقات (${runDetail.trades.length}) — اضغط على أي صفقة لفحص المؤشرات`
                      : `Trade Dissection Ledger (${runDetail.trades.length}) — Click a row for indicator snapshot`}
                  </span>
                </div>

                {selectedTrade && (
                  <div className="border-b border-q-slate bg-q-subtle/60 p-4 text-xs">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-semibold text-q-azureDeep">
                        <Search className="h-3.5 w-3.5" />
                        {isAr
                          ? "لقطة المؤشرات لحظة الدخول والخروج"
                          : "Indicator Snapshot (Entry vs. Exit)"}
                      </span>
                      <button
                        onClick={() => setSelectedTrade(null)}
                        className="rounded px-2 py-0.5 text-q-inkSecondary hover:bg-q-surface hover:text-q-obsidian"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2" dir="ltr">
                      <pre className="q-code-bay overflow-x-auto p-3.5 text-[11px] text-emerald-300">
                        {`ENTRY (${selectedTrade.entry_ts.slice(0, 10)})\n${JSON.stringify(
                          selectedTrade.indicator_snapshot?.entry ?? {},
                          null,
                          2
                        )}`}
                      </pre>
                      <pre className="q-code-bay overflow-x-auto p-3.5 text-[11px] text-q-powder">
                        {`EXIT (${selectedTrade.exit_ts?.slice(0, 10) ?? "OPEN"} · ${selectedTrade.exit_reason})\n${JSON.stringify(
                          selectedTrade.indicator_snapshot?.exit ?? {},
                          null,
                          2
                        )}`}
                      </pre>
                    </div>
                  </div>
                )}

                <div className="max-h-80 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 border-b border-q-slate bg-q-canvas text-[11px] uppercase tracking-wider text-q-inkMuted">
                      <tr>
                        <th className="px-4 py-2.5 text-start">Entry</th>
                        <th className="px-4 py-2.5 text-start">Exit</th>
                        <th className="px-4 py-2.5 text-start">Reason</th>
                        <th className="px-4 py-2.5 text-end">Entry Px</th>
                        <th className="px-4 py-2.5 text-end">Exit Px</th>
                        <th className="px-4 py-2.5 text-end">Qty</th>
                        <th className="px-4 py-2.5 text-end">P&amp;L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-q-subtle font-mono tabular-nums">
                      {runDetail.trades.map((t) => (
                        <tr
                          key={t.id}
                          onClick={() => setSelectedTrade(t)}
                          className={`cursor-pointer transition hover:bg-q-subtle/60 ${
                            selectedTrade?.id === t.id ? "bg-q-subtle" : ""
                          }`}
                        >
                          <td className="px-4 py-2.5 text-q-obsidian">{t.entry_ts.slice(0, 10)}</td>
                          <td className="px-4 py-2.5 text-q-inkSecondary">
                            {t.exit_ts?.slice(0, 10) ?? "—"}
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="rounded-full bg-q-canvas px-2 py-0.5 text-[10px] text-q-inkSecondary">
                              {t.exit_reason}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-end text-q-obsidian">
                            {t.entry_price.toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-end text-q-obsidian">
                            {t.exit_price?.toFixed(2) ?? "—"}
                          </td>
                          <td className="px-4 py-2.5 text-end text-q-inkSecondary">{t.quantity}</td>
                          <td
                            className={`px-4 py-2.5 text-end font-semibold ${
                              (t.pnl ?? 0) >= 0 ? "text-q-positive" : "text-q-negative"
                            }`}
                          >
                            {(t.pnl ?? 0) >= 0 ? "+" : ""}
                            {(t.pnl ?? 0).toFixed(2)} ({(t.pnl_pct ?? 0).toFixed(1)}%)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
