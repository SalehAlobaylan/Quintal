import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Database, Download, RefreshCw, ShieldCheck, Upload } from "lucide-react";
import { api } from "@/api/client";
import { OrbitalClusterMap, type OrbitalNode } from "@/components/brand/OrbitalClusterMap";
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
        throw new Error(
          isAr ? "يرجى تعبئة الرمز والاسم واختيار ملف CSV" : "Fill ticker, name, and CSV file"
        );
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

  const totalBars = useMemo(
    () => assets.reduce((acc, a) => acc + (a.bar_count || 0), 0),
    [assets]
  );

  const selectedAsset = useMemo(
    () => assets.find((a) => a.ticker === selectedTicker) ?? assets[0] ?? null,
    [assets, selectedTicker]
  );

  const orbitalNodes: OrbitalNode[] = useMemo(() => {
    if (assets.length === 0) {
      return [
        { id: "2222.SR", label: "Saudi Aramco (2222)", metric: "TASI Core", weight: 0.95 },
        { id: "1120.SR", label: "Al Rajhi Bank (1120)", metric: "Financials", weight: 0.86 },
        { id: "1180.SR", label: "SNB (1180)", metric: "Banking", weight: 0.72 },
        { id: "2010.SR", label: "SABIC (2010)", metric: "Materials", weight: 0.64 },
        { id: "1211.SR", label: "Ma'aden (1211)", metric: "Mining", weight: 0.56 },
      ];
    }
    const maxBars = Math.max(1, ...assets.map((a) => a.bar_count || 1));
    return assets.slice(0, 6).map((a) => ({
      id: a.ticker,
      label: isAr && a.name_ar ? `${a.name_ar} (${a.ticker})` : `${a.name_en} (${a.ticker})`,
      metric: `${a.bar_count.toLocaleString()} ${isAr ? "شمعة" : "bars"}`,
      sublabel: a.exchange,
      weight: Math.max(0.25, (a.bar_count || 1) / maxBars),
    }));
  }, [assets, isAr]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="q-eyebrow">
            {isAr ? "01 // مركز البيانات واللقطات" : "01 // Market & Custom Data Hub"}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-q-obsidian">
            {isAr
              ? "بنية بيانات السوق السعودي والعالمي"
              : "TASI & Global Deterministic Data Registry"}
          </h2>
        </div>

        <button
          onClick={() => seedMutation.mutate()}
          disabled={seedMutation.isPending}
          className="q-btn-soft flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-50"
        >
          <Database className="h-3.5 w-3.5 text-q-azure" />
          {isAr ? "تهيئة أصول تاسي الافتراضية" : "Seed Default TASI & Global Assets"}
        </button>
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between rounded-inner border border-q-powder bg-q-subtle px-4 py-2.5 text-xs font-medium text-q-obsidian">
          <span>{statusMsg}</span>
          <button
            onClick={() => setStatusMsg(null)}
            className="text-q-inkSecondary hover:text-q-obsidian"
          >
            ✕
          </button>
        </div>
      )}

      {/* Hero Asymmetric Split: 8-col Orbital Cluster Map + 4-col Deep Obsidian Focal Anchor */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <OrbitalClusterMap
            title={
              isAr
                ? "عناقيد الأصول والسيولة المخزنة محلياً — الخريطة المدارية"
                : "TASI & Cached Asset Clusters — Orbital Coverage Map"
            }
            hubLabel={isAr ? "مركز بيانات قنطار" : "Quintal Data Hub"}
            hubMetric={`${assets.length} ${isAr ? "أصل" : "Assets"} · ${totalBars.toLocaleString()} ${isAr ? "شمعة" : "Bars"}`}
            nodes={orbitalNodes}
            selectedId={selectedTicker}
            onSelect={(ticker) => {
              setSelectedTicker(ticker);
              setSyncTicker(ticker);
            }}
            badges={[
              "POSTGRESQL 16",
              "SHA-256 SNAPSHOTS",
              isAr ? "دقة تداول تاسي" : "TASI PRECISION",
            ]}
          />
        </div>

        {/* Deep Obsidian Focal Anchor Card (DESIGN.md §7.2) */}
        <div className="q-obsidian-card flex flex-col justify-between p-6 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-q-powder/80">
                {isAr ? "نواة البيانات النشطة" : "Active Snapshot Integrity"}
              </span>
              <ShieldCheck className="h-4 w-4 text-q-azure" />
            </div>

            <div className="mt-4">
              <div className="font-mono text-4xl font-semibold tracking-tight text-q-powder tabular-nums">
                {selectedAsset ? selectedAsset.ticker : "2222.SR"}
              </div>
              <p className="mt-1 text-xs text-slate-300">
                {selectedAsset
                  ? isAr && selectedAsset.name_ar
                    ? selectedAsset.name_ar
                    : selectedAsset.name_en
                  : isAr
                    ? "اختر أصلاً أو قم بالمزامنة للبدء"
                    : "Select or sync a ticker to inspect"}
              </p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-q-obsidianBorder pt-4 text-xs">
              <div>
                <div className="text-slate-400">{isAr ? "الشموع المخزنة" : "Cached Bars"}</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface tabular-nums">
                  {selectedAsset ? selectedAsset.bar_count.toLocaleString() : "0"}
                </div>
              </div>
              <div>
                <div className="text-slate-400">{isAr ? "السوق / العملة" : "Exchange / CCY"}</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-q-surface">
                  {selectedAsset ? `${selectedAsset.exchange} · ${selectedAsset.currency}` : "TASI · SAR"}
                </div>
              </div>
              <div className="col-span-2 border-t border-q-obsidianBorder pt-3">
                <div className="text-slate-400">{isAr ? "النطاق الزمني" : "Date Coverage"}</div>
                <div className="mt-0.5 font-mono text-xs text-q-powder tabular-nums">
                  {selectedAsset?.first_ts && selectedAsset?.last_ts
                    ? `${selectedAsset.first_ts.slice(0, 10)} → ${selectedAsset.last_ts.slice(0, 10)}`
                    : isAr
                      ? "بانتظار المزامنة"
                      : "Pending synchronization"}
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-q-canvas px-4 py-2.5 text-xs font-semibold text-q-obsidian transition hover:bg-q-powder disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncMutation.isPending ? "animate-spin" : ""}`} />
            {syncMutation.isPending
              ? isAr
                ? "جارٍ المزامنة..."
                : "Synchronizing..."
              : isAr
                ? `مزامنة ${syncTicker} الآن`
                : `Sync ${syncTicker} to Postgres`}
          </button>
        </div>
      </div>

      {/* Sync & CSV Import Controls */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="q-card p-5">
          <h3 className="q-eyebrow mb-4 flex items-center gap-2">
            <Download className="h-3.5 w-3.5 text-q-azure" />
            {isAr ? "مزامنة عبر yfinance" : "Sync Market Data (yfinance)"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              value={syncTicker}
              onChange={(e) => setSyncTicker(e.target.value)}
              placeholder="2222.SR"
              className="q-input font-mono text-xs"
            />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="q-input font-mono text-xs"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="q-input font-mono text-xs"
            />
          </div>
          <button
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            className="q-btn-primary mt-4 flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-50"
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

        <div className="q-card p-5">
          <h3 className="q-eyebrow mb-4 flex items-center gap-2">
            <Upload className="h-3.5 w-3.5 text-q-azure" />
            {isAr ? "استيراد بيانات باحث مخصصة (CSV)" : "Import Custom Researcher Dataset (CSV)"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              value={csvTicker}
              onChange={(e) => setCsvTicker(e.target.value)}
              placeholder={isAr ? "الرمز (مثلاً SAMA_IDX)" : "Ticker (e.g. SAMA_IDX)"}
              className="q-input font-mono text-xs"
            />
            <input
              value={csvName}
              onChange={(e) => setCsvName(e.target.value)}
              placeholder={isAr ? "اسم السلسلة" : "Series Name"}
              className="q-input text-xs"
            />
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
              className="q-input text-xs file:me-2 file:rounded-md file:border-0 file:bg-q-subtle file:px-2 file:py-1 file:text-xs file:font-medium file:text-q-obsidian"
            />
          </div>
          <button
            onClick={() => csvMutation.mutate()}
            disabled={csvMutation.isPending}
            className="q-btn-obsidian mt-4 px-4 py-2 text-xs disabled:opacity-50"
          >
            {isAr ? "رفع واستيراد CSV" : "Upload & Ingest CSV"}
          </button>
        </div>
      </div>

      {/* Candlestick Inspector */}
      {candles.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className="q-eyebrow">
              {selectedTicker} — {candles.length.toLocaleString()}{" "}
              {isAr ? "شمعة مخزنة" : "Cached OHLCV Bars"}
            </span>
          </div>
          <CandlestickChart candles={candles} />
        </div>
      )}

      {/* Cached Assets Registry Table */}
      <div className="q-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-q-slate px-5 py-3.5">
          <span className="q-eyebrow">
            {isAr ? "سجل الأصول المخزنة محلياً" : "Local PostgreSQL Asset Registry"}
          </span>
          <span className="rounded-full bg-q-subtle px-2.5 py-0.5 font-mono text-[11px] font-medium text-q-azureDeep">
            {assets.length} {isAr ? "أصل" : "tracked"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-q-slate bg-q-canvas/80 text-[11px] uppercase tracking-wider text-q-inkMuted">
              <tr>
                <th className="px-5 py-3 text-start">{isAr ? "الرمز" : "Ticker"}</th>
                <th className="px-5 py-3 text-start">{isAr ? "الأصل" : "Asset"}</th>
                <th className="px-5 py-3 text-start">{isAr ? "السوق" : "Exchange"}</th>
                <th className="px-5 py-3 text-start">{isAr ? "العملة" : "Currency"}</th>
                <th className="px-5 py-3 text-end">{isAr ? "الشموع" : "Bars"}</th>
                <th className="px-5 py-3 text-end">{isAr ? "النطاق" : "Coverage"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-q-subtle">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-q-inkSecondary">
                    {isAr ? "جارٍ التحميل..." : "Loading cached registry..."}
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-q-inkSecondary">
                    {isAr
                      ? "لا توجد أصول بعد. اضغط «تهيئة أصول تاسي الافتراضية» للبدء."
                      : "No assets cached yet. Click 'Seed Default TASI & Global Assets' to start."}
                  </td>
                </tr>
              ) : (
                assets.map((a) => {
                  const isSel = selectedTicker === a.ticker;
                  return (
                    <tr
                      key={a.id}
                      onClick={() => {
                        setSelectedTicker(a.ticker);
                        setSyncTicker(a.ticker);
                      }}
                      className={`cursor-pointer transition hover:bg-q-subtle/70 ${
                        isSel ? "bg-q-subtle" : ""
                      }`}
                    >
                      <td className="px-5 py-3 font-mono font-semibold text-q-azureDeep">
                        {a.ticker}
                      </td>
                      <td className="px-5 py-3 font-medium text-q-obsidian">
                        {isAr && a.name_ar ? a.name_ar : a.name_en}
                      </td>
                      <td className="px-5 py-3">
                        <span className="rounded-full bg-q-canvas px-2.5 py-0.5 text-[11px] font-medium text-q-inkSecondary">
                          {a.exchange}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-mono text-q-inkSecondary">{a.currency}</td>
                      <td className="px-5 py-3 text-end font-mono font-medium text-q-obsidian tabular-nums">
                        {a.bar_count.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-end font-mono text-q-inkMuted tabular-nums">
                        {a.first_ts && a.last_ts
                          ? `${a.first_ts.slice(0, 10)} → ${a.last_ts.slice(0, 10)}`
                          : "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
