import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, Search } from "lucide-react";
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

  return (
    <div className="grid gap-6 lg:grid-cols-4">
      {/* Left: Runner Config & History */}
      <div className="space-y-4">
        <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            {isAr ? "تشغيل تجربة Backtest" : "Run Reproducible Backtest"}
          </h3>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">
              {isAr ? "الخوارزمية" : "Strategy Version"}
            </label>
            <select
              value={strategyVersionId}
              onChange={(e) => setStrategyVersionId(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg px-2.5 py-2 text-xs"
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
              <label className="mb-1 block text-[11px] text-slate-400">
                {isAr ? "السهم" : "Ticker"}
              </label>
              <input
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                {isAr ? "المؤشر" : "Benchmark"}
              </label>
              <input
                value={benchmark}
                onChange={(e) => setBenchmark(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-[11px]"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-[11px]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[10px] text-slate-400">Capital</label>
              <input
                type="number"
                value={capital}
                onChange={(e) => setCapital(Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-slate-400">Comm %</label>
              <input
                type="number"
                step="0.01"
                value={commission}
                onChange={(e) => setCommission(Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-slate-400">Slip bps</label>
              <input
                type="number"
                value={slippage}
                onChange={(e) => setSlippage(Number(e.target.value))}
                className="w-full rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-[10px] text-loss">SL %</label>
              <input
                type="number"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                placeholder="—"
                className="w-full rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-profit">TP %</label>
              <input
                type="number"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                placeholder="—"
                className="w-full rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-amber-400">Trail %</label>
              <input
                type="number"
                value={trailingStop}
                onChange={(e) => setTrailingStop(e.target.value)}
                placeholder="—"
                className="w-full rounded-lg border border-border bg-bg px-2 py-1.5 font-mono text-xs"
              />
            </div>
          </div>

          {errMsg && (
            <div className="rounded-lg border border-loss/40 bg-loss/10 p-2.5 text-[11px] text-loss">
              {errMsg}
            </div>
          )}

          <button
            onClick={() => runMutation.mutate()}
            disabled={runMutation.isPending || !strategyVersionId}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-2.5 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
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
        <div className="rounded-xl border border-border bg-surface p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
            {isAr ? `سجل التجارب (${runs.length})` : `Experiment Runs (${runs.length})`}
          </h3>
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
                  className={`cursor-pointer rounded-lg border p-2.5 text-xs transition ${
                    activeRunId === r.id
                      ? "border-accent bg-accent/10"
                      : "border-border bg-bg hover:border-accent/40"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-semibold text-slate-200">{r.tickers.join(", ")}</span>
                    <span className={ret >= 0 ? "text-profit" : "text-loss"}>
                      {ret >= 0 ? "+" : ""}
                      {ret.toFixed(2)}%
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    {r.start_date} → {r.end_date} · Sharpe {String(r.metrics?.sharpe_ratio ?? "—")}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Real Metrics, Charts & Trade Dissection */}
      <div className="space-y-5 lg:col-span-3">
        {!runDetail ? (
          <div className="rounded-xl border border-dashed border-border bg-surface/50 py-20 text-center text-xs text-slate-400">
            {isAr
              ? "اختر خوارزمية من المختبر وشغّل أول تجربة لعرض النتائج الحقيقية."
              : "Select a saved strategy and run your first backtest to inspect real metrics and trades."}
          </div>
        ) : (
          <>
            {/* Export Research Artifact Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
              <span className="text-xs font-semibold text-slate-300">
                {isAr ? "تصدير التقرير البحثي:" : "Export Research Brief:"}
              </span>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { fmt: "markdown", label: "Markdown (.md)" },
                    { fmt: "csv", label: "Trades (.csv)" },
                    { fmt: "latex", label: "LaTeX (.tex)" },
                    { fmt: "pdf", label: "PDF Brief (.pdf)" },
                  ] as const
                ).map((item) => (
                  <a
                    key={item.fmt}
                    href={api.runExportUrl(runDetail.id, item.fmt)}
                    download
                    className="rounded-lg border border-border bg-bg px-3 py-1.5 font-mono text-[11px] font-medium text-slate-200 transition hover:border-accent hover:text-accent"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            </div>

            {/* Institutional KPI Grid */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Total Return", val: `${m.total_return_pct ?? 0}%`, pos: Number(m.total_return_pct) >= 0 },
                { label: "CAGR", val: `${m.cagr_pct ?? 0}%`, pos: Number(m.cagr_pct) >= 0 },
                { label: "Sharpe / Sortino", val: `${m.sharpe_ratio ?? 0} / ${m.sortino_ratio ?? 0}` },
                { label: "Max Drawdown", val: `-${m.max_drawdown_pct ?? 0}%`, neg: true },
                { label: "Alpha / Beta", val: `${m.alpha_pct ?? "—"}% / ${m.beta ?? "—"}` },
                { label: "Win Rate / PF", val: `${m.win_rate_pct ?? 0}% / ${m.profit_factor ?? 0}` },
                { label: "VaR / CVaR (95%)", val: `${m.var_95_pct ?? 0}% / ${m.cvar_95_pct ?? 0}%` },
                { label: "Snapshot Hash", val: runDetail.data_snapshot_hash?.slice(0, 10) ?? "—" },
              ].map((kpi) => (
                <div key={kpi.label} className="rounded-xl border border-border bg-surface p-3.5">
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">{kpi.label}</p>
                  <p
                    className={`mt-1 font-mono text-base font-bold ${
                      kpi.neg ? "text-loss" : kpi.pos ? "text-profit" : "text-slate-100"
                    }`}
                  >
                    {kpi.val}
                  </p>
                </div>
              ))}
            </div>

            {/* Real Equity & Drawdown Charts */}
            <EquityChart points={runDetail.equity_points} isAr={isAr} />

            {/* Real Candlestick + Trade Markers */}
            {runCandles.length > 0 && (
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                  {isAr
                    ? "شارت الشموع مع إشارات الدخول والخروج الحقيقية"
                    : "Candlestick Chart with Executed Trade Markers"}
                </h3>
                <CandlestickChart candles={runCandles} trades={runDetail.trades} height={340} />
              </div>
            )}

            {/* Trade Dissection Ledger */}
            <div className="rounded-xl border border-border bg-surface">
              <div className="flex items-center justify-between border-b border-border px-4 py-3 text-xs">
                <span className="font-semibold uppercase tracking-wider text-slate-300">
                  {isAr
                    ? `تشريح الصفقات (${runDetail.trades.length}) — اضغط على أي صفقة لفحص المؤشرات`
                    : `Trade Dissection Ledger (${runDetail.trades.length}) — Click a trade to inspect indicator snapshot`}
                </span>
              </div>

              {selectedTrade && (
                <div className="border-b border-border bg-bg/80 p-4 text-xs">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold text-accent">
                      <Search className="h-3.5 w-3.5" />
                      {isAr ? "لقطة المؤشرات لحظة الدخول والخروج" : "Indicator Snapshot (Entry vs. Exit)"}
                    </span>
                    <button
                      onClick={() => setSelectedTrade(null)}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      ×
                    </button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2" dir="ltr">
                    <pre className="overflow-x-auto rounded-lg border border-border bg-surface p-3 font-mono text-[11px] text-profit">
                      {`ENTRY (${selectedTrade.entry_ts.slice(0, 10)})\n${JSON.stringify(
                        selectedTrade.indicator_snapshot?.entry ?? {},
                        null,
                        2
                      )}`}
                    </pre>
                    <pre className="overflow-x-auto rounded-lg border border-border bg-surface p-3 font-mono text-[11px] text-slate-300">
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
                  <thead className="sticky top-0 border-b border-border bg-bg text-slate-400">
                    <tr>
                      <th className="px-3 py-2.5 text-start">Entry</th>
                      <th className="px-3 py-2.5 text-start">Exit</th>
                      <th className="px-3 py-2.5 text-start">Reason</th>
                      <th className="px-3 py-2.5 text-end">Entry Px</th>
                      <th className="px-3 py-2.5 text-end">Exit Px</th>
                      <th className="px-3 py-2.5 text-end">Qty</th>
                      <th className="px-3 py-2.5 text-end">P&amp;L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono">
                    {runDetail.trades.map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTrade(t)}
                        className={`cursor-pointer transition hover:bg-bg/60 ${
                          selectedTrade?.id === t.id ? "bg-accent/10" : ""
                        }`}
                      >
                        <td className="px-3 py-2">{t.entry_ts.slice(0, 10)}</td>
                        <td className="px-3 py-2">{t.exit_ts?.slice(0, 10) ?? "—"}</td>
                        <td className="px-3 py-2 text-slate-400">{t.exit_reason}</td>
                        <td className="px-3 py-2 text-end">{t.entry_price.toFixed(2)}</td>
                        <td className="px-3 py-2 text-end">{t.exit_price?.toFixed(2) ?? "—"}</td>
                        <td className="px-3 py-2 text-end">{t.quantity}</td>
                        <td
                          className={`px-3 py-2 text-end font-semibold ${
                            (t.pnl ?? 0) >= 0 ? "text-profit" : "text-loss"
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
  );
}
