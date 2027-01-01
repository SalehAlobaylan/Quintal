import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Database, Download, Upload, X } from "lucide-react";
import { api } from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";

export function DataIngestDrawer() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();
  const { ingestDrawerOpen, setIngestDrawerOpen, activeTicker, setActiveTicker } = useWorkspace();

  const [ticker, setTicker] = useState(activeTicker || "2222.SR");
  const [startDate, setStartDate] = useState("2021-01-01");
  const [endDate, setEndDate] = useState("2025-12-31");

  const [csvTicker, setCsvTicker] = useState("");
  const [csvName, setCsvName] = useState("");
  const [csvFile, setCsvFile] = useState<File | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const seedMutation = useMutation({
    mutationFn: api.seedAssets,
    onSuccess: (assets) => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      setNotice(
        isAr
          ? `تمت تهيئة ${assets.length} أصل افتراضي في PostgreSQL بنجاح.`
          : `Seeded ${assets.length} default TASI & global assets into PostgreSQL.`
      );
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const syncMutation = useMutation({
    mutationFn: () =>
      api.syncCandles({
        ticker: ticker.trim(),
        start_date: startDate,
        end_date: endDate,
      }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      qc.invalidateQueries({ queryKey: ["candles", res.ticker] });
      setActiveTicker(res.ticker);
      setNotice(
        isAr
          ? `تم جلب وحفظ ${res.bars_upserted} شمعة لـ ${res.ticker}.`
          : `Synced and cached ${res.bars_upserted} OHLCV bars for ${res.ticker}.`
      );
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const csvMutation = useMutation({
    mutationFn: () => {
      if (!csvFile || !csvTicker.trim()) throw new Error("Ticker and CSV file required");
      const fd = new FormData();
      fd.append("ticker", csvTicker.trim());
      fd.append("name_en", csvName.trim() || csvTicker.trim());
      fd.append("file", csvFile);
      return api.importCsv(fd);
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["assets"] });
      setActiveTicker(res.ticker);
      setNotice(
        isAr
          ? `تم استيراد ${res.bars_imported} صف من CSV لـ ${res.ticker}.`
          : `Imported ${res.bars_imported} CSV rows for ${res.ticker}.`
      );
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  if (!ingestDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-q-obsidian/35 backdrop-blur-[2px]"
      onClick={() => setIngestDrawerOpen(false)}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col border-s border-q-slate bg-q-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-q-slate bg-q-canvas/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-q-azure text-white">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-q-obsidian">
                {isAr ? "مزامنة واستيراد البيانات" : "Sync & Ingest Market Data"}
              </h3>
              <p className="text-[11px] text-q-inkMuted">
                {isAr
                  ? "حفظ حتمي في PostgreSQL 16 مع بصمة SHA-256"
                  : "Deterministic PostgreSQL 16 caching with SHA-256"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIngestDrawerOpen(false)}
            className="rounded-full p-1.5 text-q-inkSecondary transition hover:bg-q-subtle hover:text-q-obsidian"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {notice && (
            <div className="flex items-center gap-2 rounded-inner border border-q-positive/30 bg-q-positiveBg p-3 text-xs font-medium text-q-positive">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}
          {errorMsg && (
            <div className="rounded-inner border border-q-negative/30 bg-q-negativeBg p-3 text-xs font-medium text-q-negative">
              {errorMsg}
            </div>
          )}

          {/* 1-Click Seed Default TASI Universe */}
          <div className="q-obsidian-card space-y-3 p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-q-powder/80">
              {isAr ? "تهيئة سريعة لسوق تداول" : "One-Click Tadawul Bootstrap"}
            </p>
            <p className="text-xs leading-relaxed text-slate-300">
              {isAr
                ? "تسجيل الأسهم القيادية في تاسي (أرامكو، الراجحي، سابك، stc، تاسي) داخل قاعدة البيانات المحلية."
                : "Register flagship TASI equities (2222.SR, 1120.SR, 2010.SR, 7010.SR, ^TASI.SR) in local Postgres."}
            </p>
            <button
              onClick={() => seedMutation.mutate()}
              disabled={seedMutation.isPending}
              className="w-full rounded-full bg-q-surface py-2 text-xs font-semibold text-q-obsidian transition hover:bg-q-subtle disabled:opacity-50"
            >
              {seedMutation.isPending
                ? isAr
                  ? "جارٍ التهيئة..."
                  : "Seeding..."
                : isAr
                  ? "تهيئة أصول تاسي الافتراضية"
                  : "Seed Default TASI & Global Assets"}
            </button>
          </div>

          {/* Sync via yfinance */}
          <div className="q-card space-y-3 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-q-obsidian">
              <Download className="h-3.5 w-3.5 text-q-azure" />
              {isAr ? "مزامنة شموع تاريخية (yfinance)" : "Sync Historical Candles (yfinance)"}
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-q-inkSecondary">
                {isAr ? "رمز السهم" : "Ticker Symbol"}
              </label>
              <input
                dir="ltr"
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                placeholder="2222.SR"
                className="q-input w-full font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] text-q-inkMuted">Start</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="q-input w-full font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-q-inkMuted">End</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="q-input w-full font-mono text-xs"
                />
              </div>
            </div>
            <button
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending || !ticker.trim()}
              className="q-btn-primary w-full py-2 text-xs disabled:opacity-50"
            >
              {syncMutation.isPending
                ? isAr
                  ? "جارٍ الجلب والحفظ..."
                  : "Syncing to Postgres..."
                : isAr
                  ? "جلب وحفظ في Postgres"
                  : "Fetch & Cache to Postgres"}
            </button>
          </div>

          {/* Custom CSV Import */}
          <div className="q-card space-y-3 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-q-obsidian">
              <Upload className="h-3.5 w-3.5 text-q-obsidian" />
              {isAr ? "استيراد بيانات باحث مخصصة (CSV)" : "Import Custom Researcher CSV"}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                dir="ltr"
                value={csvTicker}
                onChange={(e) => setCsvTicker(e.target.value)}
                placeholder="SAMA_IDX"
                className="q-input font-mono text-xs"
              />
              <input
                value={csvName}
                onChange={(e) => setCsvName(e.target.value)}
                placeholder={isAr ? "اسم السلسلة" : "Series Name"}
                className="q-input text-xs"
              />
            </div>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
              className="q-input w-full text-xs"
            />
            <button
              onClick={() => csvMutation.mutate()}
              disabled={csvMutation.isPending || !csvFile || !csvTicker.trim()}
              className="q-btn-obsidian w-full py-2 text-xs disabled:opacity-50"
            >
              {csvMutation.isPending
                ? isAr
                  ? "جارٍ الرفع..."
                  : "Uploading..."
                : isAr
                  ? "رفع واستيراد CSV"
                  : "Upload & Ingest CSV"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
