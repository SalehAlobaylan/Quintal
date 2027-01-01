import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Database,
  Download,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { api } from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { AnchoredSurface } from "@/components/ui/AnchoredSurface";

type IngestTab = "sync" | "seed" | "csv";

export function DataIngestDrawer() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();
  const {
    ingestDrawerOpen,
    ingestAnchorRect,
    setIngestDrawerOpen,
    activeTicker,
    setActiveTicker,
  } = useWorkspace();

  const [tab, setTab] = useState<IngestTab>("sync");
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

  const quickTickers = ["2222.SR", "1120.SR", "7010.SR", "2010.SR", "^TASI.SR"];

  return (
    <AnchoredSurface
      open={ingestDrawerOpen}
      onClose={() => setIngestDrawerOpen(false)}
      anchorRect={ingestAnchorRect}
      width={500}
      maxHeight={560}
      ariaLabel={isAr ? "مزامنة واستيراد البيانات" : "Sync & Ingest Market Data"}
    >
      {/* Compact Header */}
      <div className="flex items-center justify-between border-b border-q-slate bg-q-canvas/90 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-2xl bg-q-azure text-white shadow-sm">
            <Database className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-q-obsidian">
              {isAr ? "مزامنة واستيراد البيانات" : "Sync & Ingest Data"}
            </h3>
            <p className="font-mono text-[10px] text-q-inkMuted">
              PostgreSQL 16 · SHA-256 Deterministic Cache
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIngestDrawerOpen(false)}
          className="rounded-full border border-q-slate bg-q-surface p-1.5 text-q-inkSecondary transition hover:border-q-obsidian hover:text-q-obsidian"
          aria-label="Close data sync popover"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 3-Mode Segmented Switcher */}
      <div className="border-b border-q-slate/80 bg-q-surface px-4 py-2.5">
        <div className="grid grid-cols-3 gap-1 rounded-full border border-q-slate bg-q-canvas p-0.5 text-[11.5px]">
          {(
            [
              ["sync", Download, isAr ? "مزامنة سهم" : "Sync Ticker"],
              ["seed", Sparkles, isAr ? "تهيئة تاسي" : "Seed TASI"],
              ["csv", Upload, isAr ? "رفع CSV" : "Import CSV"],
            ] as const
          ).map(([id, Icon, label]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 font-medium transition ${
                  active
                    ? "bg-q-obsidian text-q-surface shadow-sm"
                    : "text-q-inkSecondary hover:text-q-obsidian"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {notice && (
          <div className="flex items-center gap-2 rounded-2xl border border-q-positive/30 bg-q-positiveBg p-3 text-xs font-medium text-q-positive">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {errorMsg && (
          <div className="rounded-2xl border border-q-negative/30 bg-q-negativeBg p-3 text-xs font-medium text-q-negative">
            {errorMsg}
          </div>
        )}

        {tab === "sync" && (
          <div className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-[11px] font-semibold text-q-inkSecondary">
                {isAr ? "رمز السهم أو المؤشر" : "Ticker or Index Symbol"}
              </label>
              <input
                dir="ltr"
                value={ticker}
                onChange={(e) => setTicker(e.target.value)}
                placeholder="2222.SR"
                className="q-input w-full font-mono text-xs"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {quickTickers.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTicker(t)}
                    className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] transition ${
                      ticker === t
                        ? "border-q-obsidian bg-q-obsidian text-q-surface"
                        : "border-q-slate bg-q-canvas text-q-inkSecondary hover:border-q-azure"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[10.5px] font-medium text-q-inkMuted">
                  {isAr ? "من تاريخ" : "Start Date"}
                </label>
                <input
                  dir="ltr"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="q-input w-full font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] font-medium text-q-inkMuted">
                  {isAr ? "إلى تاريخ" : "End Date"}
                </label>
                <input
                  dir="ltr"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="q-input w-full font-mono text-xs"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending || !ticker.trim()}
              className="q-btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-xs disabled:opacity-50"
            >
              {syncMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>
                {syncMutation.isPending
                  ? isAr
                    ? "جارٍ الجلب والحفظ..."
                    : "Syncing to Postgres..."
                  : isAr
                    ? "جلب وحفظ الشموع في Postgres"
                    : "Fetch & Cache Candles to Postgres"}
              </span>
            </button>
          </div>
        )}

        {tab === "seed" && (
          <div className="q-obsidian-card space-y-3.5 p-4">
            <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-wider text-q-powder">
              <Sparkles className="h-3.5 w-3.5 text-q-azure" />
              {isAr ? "تهيئة سريعة لسوق تداول" : "One-Click Tadawul Bootstrap"}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {isAr
                ? "تسجيل الأسهم القيادية في تاسي (أرامكو، الراجحي، سابك، stc، مؤشر تاسي) دفعة واحدة داخل قاعدة البيانات المحلية."
                : "Register flagship TASI equities (2222.SR, 1120.SR, 2010.SR, 7010.SR, ^TASI.SR) in local PostgreSQL 16."}
            </p>
            <button
              type="button"
              onClick={() => seedMutation.mutate()}
              disabled={seedMutation.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-q-surface py-2.5 text-xs font-bold text-q-obsidian transition hover:bg-q-subtle disabled:opacity-50"
            >
              {seedMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>
                {seedMutation.isPending
                  ? isAr
                    ? "جارٍ التهيئة..."
                    : "Seeding..."
                  : isAr
                    ? "تهيئة أصول تاسي الافتراضية الآن"
                    : "Seed Default TASI Assets Now"}
              </span>
            </button>
          </div>
        )}

        {tab === "csv" && (
          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[10.5px] text-q-inkMuted">
                  {isAr ? "رمز السلسلة" : "Series Code"}
                </label>
                <input
                  dir="ltr"
                  value={csvTicker}
                  onChange={(e) => setCsvTicker(e.target.value)}
                  placeholder="SAMA_IDX"
                  className="q-input w-full font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] text-q-inkMuted">
                  {isAr ? "الاسم الوصفي" : "Display Name"}
                </label>
                <input
                  value={csvName}
                  onChange={(e) => setCsvName(e.target.value)}
                  placeholder={isAr ? "مؤشر ساما" : "SAMA Index"}
                  className="q-input w-full text-xs"
                />
              </div>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-q-azure/50 bg-q-subtle/35 p-5 text-center transition hover:bg-q-subtle/60">
              <Upload className="h-5 w-5 text-q-azure" />
              <span className="text-xs font-semibold text-q-obsidian">
                {csvFile
                  ? csvFile.name
                  : isAr
                    ? "اضغط لاختيار ملف CSV (تاريخ + إغلاق/قيم)"
                    : "Click to choose a CSV file"}
              </span>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <button
              type="button"
              onClick={() => csvMutation.mutate()}
              disabled={csvMutation.isPending || !csvFile || !csvTicker.trim()}
              className="q-btn-obsidian flex w-full items-center justify-center gap-2 py-2.5 text-xs disabled:opacity-45"
            >
              {csvMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>
                {csvMutation.isPending
                  ? isAr
                    ? "جارٍ الرفع..."
                    : "Uploading..."
                  : isAr
                    ? "رفع واستيراد CSV إلى Postgres"
                    : "Upload & Ingest CSV"}
              </span>
            </button>
          </div>
        )}
      </div>
    </AnchoredSurface>
  );
}
