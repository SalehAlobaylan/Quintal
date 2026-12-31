import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Database, Download, RefreshCw, Upload } from "lucide-react";
import { api } from "@/api/client";
import { CandlestickChart } from "@/components/charts/CandlestickChart";
import { useLanguage } from "@/contexts/LanguageContext";

export function DataHub() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();

  const [selectedTicker, setSelectedTicker] = useState<string>("2222.SR");
  const [syncTicker, setSyncTicker] = useState<string>("2222.SR");
  const [startDate, setStartDate] = useState<string>("2021-01-01");
  const [endDate, setEndDate] = useState<string>("2025-12-31");
  const [csvTicker, setCsvTicker] = useState<string>("");
  const [csvName, setCsvName] = useState<string>("");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data: assets = [], isLoading } = useQuery({
    queryKey: ["assets"],
    queryFn: api.listAssets,
  });

  const { data: candles = [] } = useQuery({
    queryKey: ["candles", selectedTicker],
    queryFn: () => api.getCandles(selectedTicker),
    enabled: Boolean(selectedTicker) && assets.some((a) => a.ticker === selectedTicker),
  });

  const seedMutation = useMutation({
    mutationFn: api.seedAssets,
    onSuccess: (list) => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      setStatusMsg(
        isAr ? `تم تهيئة ${list.length} أصل بنجاح.` : `Seeded ${list.length} TASI & global assets.`
      );
    },
    onError: (err: Error) => setStatusMsg(err.message),
  });

  const syncMutation = useMutation({
    mutationFn: () =>
      api.syncCandles({ ticker: syncTicker, start_date: startDate, end_date: endDate }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      qc.invalidateQueries({ queryKey: ["candles", res.ticker] });
      setSelectedTicker(res.ticker);
      setStatusMsg(
        isAr
          ? `تمت مزامنة ${res.bars_upserted} شمعة للسهم ${res.ticker} في PostgreSQL.`
          : `Synced ${res.bars_upserted} bars for ${res.ticker} into local PostgreSQL.`
      );
    },
    onError: (err: Error) => setStatusMsg(err.message),
  });

  const csvMutation = useMutation({
    mutationFn: async () => {
      if (!csvFile || !csvTicker || !csvName) {
        throw new Error(isAr ? "يرجى تعبئة الرمز والاسم واختيار ملف CSV" : "Fill ticker, name, and CSV file");
      }
      const fd = new FormData();
      fd.append("ticker", csvTicker);
      fd.append("name_en", csvName);
      fd.append("file", csvFile);
      return api.importCsv(fd);
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      setSelectedTicker(res.ticker);
      setStatusMsg(
        isAr
          ? `تم استيراد ${res.bars_imported} صف لبيانات ${res.ticker}.`
          : `Imported ${res.bars_imported} rows for ${res.ticker}.`
      );
    },
    onError: (err: Error) => setStatusMsg(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">
            {isAr ? "مركز البيانات (السوق السعودي والعالمي)" : "Market & Custom Data Hub"}
          </h2>
          <p className="text-xs text-slate-400">
            {isAr
              ? "جلب وتخزين بيانات الشموع محلياً في PostgreSQL لضمان دقة وتكرار الأبحاث."
              : "Cache historical OHLCV bars locally in PostgreSQL for deterministic research."}
          </p>
        </div>

        <button
          onClick={() => seedMutation.mutate()}
          disabled={seedMutation.isPending}
          className="flex items-center gap-2 rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-xs font-semibold text-accent transition hover:bg-accent/20 disabled:opacity-50"
        >
          <Database className="h-3.5 w-3.5" />
          {isAr ? "تهيئة أصول تاسي الافتراضية" : "Seed Default TASI & Global Assets"}
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-accent/30 bg-accent/10 px-4 py-2.5 text-xs text-slate-200">
          {statusMsg}
        </div>
      )}

      {/* Sync & CSV Import Controls */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-4">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Download className="h-3.5 w-3.5 text-accent" />
            {isAr ? "مزامنة عبر yfinance" : "Sync Market Data (yfinance)"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              value={syncTicker}
              onChange={(e) => setSyncTicker(e.target.value)}
              placeholder="2222.SR"
              className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
            />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
            />
          </div>
          <button
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            className="mt-3 flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncMutation.isPending ? "animate-spin" : ""}`} />
            {syncMutation.isPending
              ? isAr
                ? "جارٍ المزامنة..."
                : "Syncing..."
              : isAr
                ? "جلب وحفظ في Postgres"
                : "Fetch & Cache to Postgres"}
          </button>
        </div>

        <div className="rounded-xl border border-border bg-surface p-4">
          <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Upload className="h-3.5 w-3.5 text-accent" />
            {isAr ? "استيراد بيانات باحث مخصصة (CSV)" : "Import Custom Researcher Dataset (CSV)"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              value={csvTicker}
              onChange={(e) => setCsvTicker(e.target.value)}
              placeholder={isAr ? "الرمز (مثلاً SAMA_IDX)" : "Ticker (e.g. SAMA_IDX)"}
              className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
            />
            <input
              value={csvName}
              onChange={(e) => setCsvName(e.target.value)}
              placeholder={isAr ? "اسم السلسلة" : "Series Name"}
              className="rounded-lg border border-border bg-bg px-3 py-2 text-xs"
            />
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
              className="rounded-lg border border-border bg-bg px-2 py-1.5 text-xs text-slate-300"
            />
          </div>
          <button
            onClick={() => csvMutation.mutate()}
            disabled={csvMutation.isPending}
            className="mt-3 rounded-lg border border-border bg-bg px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-accent/50 disabled:opacity-50"
          >
            {isAr ? "رفع واستيراد CSV" : "Upload & Ingest CSV"}
          </button>
        </div>
      </div>

      {/* Candlestick Inspector */}
      {candles.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono font-semibold text-slate-200">
              {selectedTicker} — {candles.length} {isAr ? "شمعة مخزنة" : "cached bars"}
            </span>
          </div>
          <CandlestickChart candles={candles} />
        </div>
      )}

      {/* Cached Assets Table */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-border bg-bg/60 text-slate-400">
              <tr>
                <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Ticker"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الأصل" : "Asset"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "السوق" : "Exchange"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "العملة" : "Currency"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "الشموع" : "Bars"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "النطاق" : "Coverage"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    {isAr ? "جارٍ التحميل..." : "Loading..."}
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    {isAr
                      ? "لا توجد أصول بعد. اضغط «تهيئة أصول تاسي الافتراضية» للبدء."
                      : "No assets cached yet. Click 'Seed Default TASI & Global Assets' to start."}
                  </td>
                </tr>
              ) : (
                assets.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => {
                      setSelectedTicker(a.ticker);
                      setSyncTicker(a.ticker);
                    }}
                    className={`cursor-pointer transition hover:bg-bg/50 ${
                      selectedTicker === a.ticker ? "bg-accent/5" : ""
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-accent">{a.ticker}</td>
                    <td className="px-4 py-3">{isAr && a.name_ar ? a.name_ar : a.name_en}</td>
                    <td className="px-4 py-3 text-slate-400">{a.exchange}</td>
                    <td className="px-4 py-3 font-mono">{a.currency}</td>
                    <td className="px-4 py-3 text-end font-mono">{a.bar_count.toLocaleString()}</td>
                    <td className="px-4 py-3 text-end font-mono text-slate-400">
                      {a.first_ts && a.last_ts
                        ? `${a.first_ts.slice(0, 10)} → ${a.last_ts.slice(0, 10)}`
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
