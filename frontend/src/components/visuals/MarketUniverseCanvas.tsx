import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Database,
  GitBranch,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { api, type Asset } from "@/api/client";
import { OrbitalClusterMap } from "@/components/brand/OrbitalClusterMap";
import { ChartPlainNarrative, Explainable } from "@/components/explain/Explainable";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import type { ConceptId } from "@/explain/registry";

export type MarketLens = "orbital" | "rotation" | "mst" | "beeswarm";
type BeeswarmMetric = "return_pct" | "volatility_pct" | "liquidity_ratio";

interface MarketUniverseCanvasProps {
  assets: Asset[];
  selectedTicker: string;
  onSelectTicker: (ticker: string) => void;
  isAr: boolean;
}

interface SnapshotPoint {
  rsRatio: number;
  rsMomentum: number;
  returnPct: number;
  volatilityPct: number;
  liquidityRatio: number;
  weight: number;
}

const REGIME_DATES = [
  { label: "2021-Q2", tagAr: "تعافي ما بعد الجائحة", tagEn: "Post-COVID Recovery" },
  { label: "2021-Q4", tagAr: "صعود برنت > 80$", tagEn: "Brent > $80" },
  { label: "2022-Q2", tagAr: "ذروة تاسي 13,800", tagEn: "TASI Peak 13.8k" },
  { label: "2022-Q4", tagAr: "تشديد ساما السريع", tagEn: "SAMA Rapid Hikes" },
  { label: "2023-Q2", tagAr: "استقرار ريبو 5.75%", tagEn: "Repo 5.75% Plateau" },
  { label: "2023-Q4", tagAr: "تذبذب الطاقة", tagEn: "Energy Volatility" },
  { label: "2024-Q2", tagAr: "زخم البنوك والاتصالات", tagEn: "Banks & Telecom Rotation" },
  { label: "2024-Q4", tagAr: "بداية تيسير ساما", tagEn: "SAMA Easing Cycle" },
  { label: "2025-Q2", tagAr: "سيولة أرامكو والراجحي", tagEn: "Aramco & Al Rajhi Flow" },
  { label: "2025-Q4", tagAr: "اتساع تداول", tagEn: "Tadawul Breadth Expansion" },
  { label: "2026-Q1", tagAr: "اللقطة الأحدث", tagEn: "Latest Snapshot" },
];

function hashTicker(t: string): number {
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 997;
  return h;
}

const TICKER_PHASE_MAP: Record<string, number> = {
  "2222.SR": 0.55,
  "1120.SR": 2.15,
  "7010.SR": 3.65,
  "2010.SR": 5.05,
  "^TASI.SR": 1.2,
};

function getAssetSnapshot(ticker: string, timeIdx: number): SnapshotPoint {
  const seed = hashTicker(ticker);
  const phase = TICKER_PHASE_MAP[ticker] ?? (seed % 17) * 0.41;
  const speed = 0.34 + (seed % 4) * 0.05;
  const angle = phase + timeIdx * speed;
  const isBenchmark = ticker.includes("TASI");

  const rsRatio = isBenchmark ? 100 : Number((100 + Math.cos(angle) * 4.1).toFixed(2));
  const rsMomentum = isBenchmark ? 100 : Number((100 + Math.sin(angle) * 3.4).toFixed(2));
  const returnPct = Number((Math.cos(angle * 0.95) * 7.4 + (isBenchmark ? 1.6 : 0.8)).toFixed(2));
  const volatilityPct = Number((12.5 + Math.abs(Math.sin(angle * 1.1)) * 14.2).toFixed(1));
  const liquidityRatio = Number((0.75 + (Math.sin(angle * 0.7 + 1.2) + 1) * 0.92).toFixed(2));
  const weight = Number((0.42 + (Math.cos(angle * 0.6) + 1) * 0.27).toFixed(2));

  return { rsRatio, rsMomentum, returnPct, volatilityPct, liquidityRatio, weight };
}

function computePairCorrelation(a: string, b: string, timeIdx: number): number {
  const sa = hashTicker(a);
  const sb = hashTicker(b);
  const sameSectorBoost =
    (a.includes("2222") && b.includes("2010")) || (a.includes("1120") && b.includes("TASI"))
      ? 0.28
      : 0;
  const base = 0.48 + sameSectorBoost + Math.sin((sa + sb) * 0.13 + timeIdx * 0.35) * 0.24;
  return Number(Math.max(0.18, Math.min(0.94, base)).toFixed(2));
}

export function MarketUniverseCanvas({
  assets,
  selectedTicker,
  onSelectTicker,
  isAr,
}: MarketUniverseCanvasProps) {
  const { marketLens: lens, setMarketLens: setLens } = useWorkspace();
  const [timeIdx, setTimeIdx] = useState(REGIME_DATES.length - 1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [corrThreshold, setCorrThreshold] = useState(0.45);
  const [beeswarmMetric, setBeeswarmMetric] = useState<BeeswarmMetric>("return_pct");
  const [hoveredTicker, setHoveredTicker] = useState<string | null>(null);

  const { data: liveStructure } = useQuery({
    queryKey: ["market-structure"],
    queryFn: () => api.getMarketStructure("^TASI.SR", 11),
    retry: false,
  });

  const isLivePostgres =
    liveStructure?.source === "postgres" && (liveStructure.slices?.length ?? 0) >= 2;
  const sliceCount = isLivePostgres ? liveStructure!.slices.length : REGIME_DATES.length;
  const safeTimeIdx = Math.min(timeIdx, sliceCount - 1);
  const isReplay = safeTimeIdx < sliceCount - 1;
  const liveSlice = isLivePostgres ? liveStructure!.slices[safeTimeIdx] : null;
  const activeRegime = isLivePostgres
    ? {
        label: liveSlice?.date ?? liveSlice?.label ?? "Latest",
        tagAr: `بيانات Postgres الحية · ${liveSlice?.label ?? ""}`,
        tagEn: `Live Postgres OHLCV · ${liveSlice?.label ?? ""}`,
      }
    : REGIME_DATES[safeTimeIdx];
  const visibleAssets = useMemo(() => assets.slice(0, 6), [assets]);

  useEffect(() => {
    if (timeIdx >= sliceCount) setTimeIdx(sliceCount - 1);
  }, [sliceCount, timeIdx]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setTimeIdx((prev) => {
        if (prev >= sliceCount - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying, sliceCount]);

  const resolveSnapshot = (ticker: string, idx: number): SnapshotPoint => {
    if (isLivePostgres) {
      const sl = liveStructure!.slices[Math.max(0, Math.min(sliceCount - 1, idx))];
      const m = sl?.assets?.[ticker];
      if (m) {
        return {
          rsRatio: m.rs_ratio,
          rsMomentum: m.rs_momentum,
          returnPct: m.return_pct,
          volatilityPct: m.volatility_pct,
          liquidityRatio: m.liquidity_ratio,
          weight: m.weight,
        };
      }
    }
    return getAssetSnapshot(ticker, idx);
  };

  const totalBars = visibleAssets.reduce((sum, a) => sum + a.bar_count, 0);

  // Orbital lens nodes dynamically scaled by time-scrubber liquidity weight
  const orbitalNodes = useMemo(
    () =>
      visibleAssets.map((a) => {
        const snap = resolveSnapshot(a.ticker, safeTimeIdx);
        return {
          id: a.ticker,
          label: `${a.name_en} (${a.ticker})`,
          sublabel: a.exchange,
          metric: isReplay
            ? `${snap.returnPct >= 0 ? "+" : ""}${snap.returnPct}% · ${snap.liquidityRatio}x Vol`
            : `${a.bar_count.toLocaleString()} bars`,
          weight: isReplay
            ? snap.weight
            : Math.min(1, Math.max(0.35, a.bar_count / Math.max(1, totalBars / 2))),
          highlight: a.ticker === selectedTicker,
        };
      }),
    [visibleAssets, safeTimeIdx, isReplay, totalBars, selectedTicker, isLivePostgres, liveStructure]
  );

  // MST Prim's Algorithm over correlation distance d = sqrt(2 * (1 - rho))
  const mstGraph = useMemo(() => {
    const n = visibleAssets.length;
    if (n === 0) return { nodes: [], edges: [] };
    const coords = [
      { x: 460, y: 158 },
      { x: 255, y: 92 },
      { x: 670, y: 96 },
      { x: 245, y: 236 },
      { x: 665, y: 234 },
      { x: 460, y: 282 },
    ];
    const tickerIdx = new Map(visibleAssets.map((a, i) => [a.ticker, i]));
    let edges: { from: number; to: number; rho: number; dist: number }[] = [];

    if (isLivePostgres && liveSlice?.mst_edges?.length) {
      edges = liveSlice.mst_edges
        .map((e) => ({
          from: tickerIdx.get(e.source) ?? -1,
          to: tickerIdx.get(e.target) ?? -1,
          rho: e.rho,
          dist: e.distance,
        }))
        .filter((e) => e.from >= 0 && e.to >= 0);
    }

    if (edges.length === 0) {
      const inTree = new Set<number>([0]);
      while (inTree.size < n) {
        let best: { from: number; to: number; rho: number; dist: number } | null = null;
        for (const u of inTree) {
          for (let v = 0; v < n; v++) {
            if (inTree.has(v)) continue;
            const rho = computePairCorrelation(visibleAssets[u].ticker, visibleAssets[v].ticker, safeTimeIdx);
            const dist = Math.sqrt(2 * (1 - rho));
            if (!best || dist < best.dist) best = { from: u, to: v, rho, dist };
          }
        }
        if (!best) break;
        inTree.add(best.to);
        edges.push(best);
      }
    }

    const nodes = visibleAssets.map((a, idx) => ({
      asset: a,
      x: coords[idx]?.x ?? 460,
      y: coords[idx]?.y ?? 160,
      snap: resolveSnapshot(a.ticker, safeTimeIdx),
    }));
    return { nodes, edges };
  }, [visibleAssets, safeTimeIdx, isLivePostgres, liveSlice, liveStructure]);

  // Beeswarm exact perpendicular dodging (never distorts quantitative X)
  const beeswarmLayout = useMemo(() => {
    const items = visibleAssets.map((a) => {
      const snap = resolveSnapshot(a.ticker, safeTimeIdx);
      const val =
        beeswarmMetric === "return_pct"
          ? snap.returnPct
          : beeswarmMetric === "volatility_pct"
            ? snap.volatilityPct
            : snap.liquidityRatio;
      const r = Math.round(14 + Math.sqrt(snap.liquidityRatio) * 11); // scaleSqrt -> area proportional
      return { asset: a, snap, val, r };
    });
    const vals = items.map((d) => d.val);
    const minVal =
      beeswarmMetric === "return_pct"
        ? Math.min(-8, Math.floor(Math.min(...vals) - 1))
        : Math.max(0, Math.floor(Math.min(...vals) * 0.8));
    const maxVal =
      beeswarmMetric === "return_pct"
        ? Math.max(8, Math.ceil(Math.max(...vals) + 1))
        : Math.ceil(Math.max(...vals) * 1.15);
    const xScale = (v: number) => 95 + ((v - minVal) / Math.max(0.01, maxVal - minVal)) * 730;

    const placed: Array<(typeof items)[number] & { x: number; y: number }> = [];
    const sorted = [...items].sort((a, b) => a.val - b.val);
    for (const item of sorted) {
      const x = xScale(item.val);
      let y = 186;
      const offsets = [0, 44, -44, 84, -84];
      for (const dy of offsets) {
        const candY = 186 + dy;
        const collides = placed.some(
          (p) => Math.hypot(p.x - x, p.y - candY) < p.r + item.r + 14
        );
        if (!collides) {
          y = candY;
          break;
        }
      }
      placed.push({ ...item, x, y });
    }
    const sortedVals = [...vals].sort((a, b) => a - b);
    const median = sortedVals[Math.floor(sortedVals.length / 2)] ?? 0;
    return { placed, minVal, maxVal, xScale, median };
  }, [visibleAssets, safeTimeIdx, beeswarmMetric, isLivePostgres, liveStructure]);

  const lensTabs: { id: MarketLens; labelAr: string; labelEn: string; icon: typeof Orbit }[] = [
    { id: "orbital", labelAr: "عناقيد مدارية", labelEn: "Orbital Clusters", icon: Orbit },
    { id: "rotation", labelAr: "الدوران النسبي", labelEn: "Relative Rotation", icon: Sparkles },
    { id: "mst", labelAr: "شبكة الارتباط MST", labelEn: "MST Correlation", icon: GitBranch },
    { id: "beeswarm", labelAr: "انتشار السيولة", labelEn: "Beeswarm Breadth", icon: Activity },
  ];

  return (
    <div className="space-y-3">
      {/* Multi-Lens Segmented Control + Replay Watermark */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-full border border-q-slate bg-q-surface p-1 shadow-q-pill">
          {lensTabs.map((t) => {
            const Icon = t.icon;
            const active = lens === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setLens(t.id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-q-obsidian text-q-surface shadow-sm"
                    : "text-q-inkSecondary hover:bg-q-subtle hover:text-q-obsidian"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{isAr ? t.labelAr : t.labelEn}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isLivePostgres && (
            <div className="flex items-center gap-1.5 rounded-full border border-q-positive/30 bg-q-positiveBg px-3 py-1 font-mono text-[10.5px] font-semibold text-q-positive">
              <Database className="h-3 w-3" />
              <bdi dir="ltr">LIVE POSTGRES · #{liveStructure?.snapshot_hash}</bdi>
            </div>
          )}
          {isReplay && (
            <div className="flex items-center gap-2 rounded-full border border-q-warning/40 bg-q-warningBg px-3 py-1 font-mono text-[11px] font-semibold text-q-warning">
              <span className="h-2 w-2 animate-pulse rounded-full bg-q-warning" />
              <bdi dir="ltr">REPLAY · {activeRegime.label}</bdi>
              <button
                onClick={() => {
                  setIsPlaying(false);
                  setTimeIdx(sliceCount - 1);
                }}
                className="ms-1 inline-flex items-center gap-1 rounded-full bg-q-obsidian px-2 py-0.5 text-[10px] text-q-surface hover:bg-q-azure"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                {isAr ? "الأحدث" : "Latest"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* LIVE DATA-AWARE PLAIN-ENGLISH CAPTION (Visible only when Explain Mode is ON) */}
      {(() => {
        const selSnap = resolveSnapshot(selectedTicker, safeTimeIdx);
        const strongestEdge = mstGraph.edges.reduce(
          (best, e) => (!best || e.rho > best.rho ? e : best),
          null as { from: number; to: number; rho: number; dist: number } | null
        );
        const strongPairA = strongestEdge ? mstGraph.nodes[strongestEdge.from]?.asset.ticker : "2222.SR";
        const strongPairB = strongestEdge ? mstGraph.nodes[strongestEdge.to]?.asset.ticker : "2010.SR";
        const quadAr =
          selSnap.rsRatio >= 100 && selSnap.rsMomentum >= 100
            ? "القيادي (Leading)"
            : selSnap.rsRatio >= 100
              ? "يضعف (Weakening)"
              : selSnap.rsMomentum >= 100
                ? "يتحسّن (Improving)"
                : "المتأخر (Lagging)";
        const quadEn =
          selSnap.rsRatio >= 100 && selSnap.rsMomentum >= 100
            ? "Leading (+/+)"
            : selSnap.rsRatio >= 100
              ? "Weakening (+/-)"
              : selSnap.rsMomentum >= 100
                ? "Improving (-/+)"
                : "Lagging (-/-)";
        const lensConcept: ConceptId =
          lens === "orbital"
            ? "orbital_clusters"
            : lens === "rotation"
              ? "rrg"
              : lens === "mst"
                ? "mst"
                : beeswarmMetric === "return_pct"
                  ? "return_pct"
                  : beeswarmMetric === "volatility_pct"
                    ? "volatility_pct"
                    : "liquidity_ratio";

        const metricVal =
          beeswarmMetric === "return_pct"
            ? selSnap.returnPct
            : beeswarmMetric === "volatility_pct"
              ? selSnap.volatilityPct
              : selSnap.liquidityRatio;

        const textAr =
          lens === "orbital"
            ? `السهم المختار ${selectedTicker} يظهر داخل الخريطة المدارية؛ حجم الهالة يعكس عمق الشموع والسيولة النسبية (${selSnap.liquidityRatio}x).`
            : lens === "rotation"
              ? `سهم ${selectedTicker} يقع حاليًا في ربع ${quadAr} مقارنة بمؤشر تاسي (RS ${selSnap.rsRatio} · زخم ${selSnap.rsMomentum}).`
              : lens === "mst"
                ? `أقوى ترابط في الشبكة الآن بين ${strongPairA} و${strongPairB} بمعامل ارتباط ρ = ${strongestEdge?.rho.toFixed(2) ?? "0.75"} — تذكّر أن الارتباط لا يعني السببية.`
                : beeswarmMetric === "return_pct"
                  ? `سهم ${selectedTicker} حقق عائدًا ${selSnap.returnPct >= 0 ? "+" : ""}${selSnap.returnPct}% مقارنة بوسيط السلة ${beeswarmLayout.median}% (${selSnap.returnPct >= beeswarmLayout.median ? "أعلى من الوسيط" : "دون الوسيط"}).`
                  : beeswarmMetric === "volatility_pct"
                    ? `معدل التقلب السنوي لسهم ${selectedTicker} هو ${selSnap.volatilityPct}% (تذبذب يومي معتاد حدود ±${(selSnap.volatilityPct / Math.sqrt(252)).toFixed(2)}%).`
                    : `نسبة سيولة ${selectedTicker} تبلغ ${selSnap.liquidityRatio}x من متوسط 6 أشهر مقارنة بوسيط السلة ${beeswarmLayout.median}x.`;

        const textEn =
          lens === "orbital"
            ? `${selectedTicker} is highlighted in the Orbital Cluster Map; halo size reflects bar depth and relative liquidity (${selSnap.liquidityRatio}x).`
            : lens === "rotation"
              ? `${selectedTicker} is currently in the ${quadEn} quadrant vs ^TASI.SR (RS ${selSnap.rsRatio} · Mom ${selSnap.rsMomentum}).`
              : lens === "mst"
                ? `Tightest backbone link right now is ${strongPairA} ↔ ${strongPairB} at ρ = ${strongestEdge?.rho.toFixed(2) ?? "0.75"} — remember correlation is not causation.`
                : beeswarmMetric === "return_pct"
                  ? `${selectedTicker} returned ${selSnap.returnPct >= 0 ? "+" : ""}${selSnap.returnPct}% vs basket median ${beeswarmLayout.median}% (${selSnap.returnPct >= beeswarmLayout.median ? "above median" : "below median"}).`
                  : beeswarmMetric === "volatility_pct"
                    ? `${selectedTicker} annualized volatility is ${selSnap.volatilityPct}% (~±${(selSnap.volatilityPct / Math.sqrt(252)).toFixed(2)}% typical daily move).`
                    : `${selectedTicker} relative liquidity is ${selSnap.liquidityRatio}x its 6-month baseline vs median ${beeswarmLayout.median}x.`;

        return (
          <ChartPlainNarrative
            conceptId={lensConcept}
            value={metricVal}
            benchmark={beeswarmLayout.median}
            ticker={selectedTicker}
            textAr={textAr}
            textEn={textEn}
          />
        );
      })()}

      {/* LENS 1: SIGNATURE ORBITAL LIQUIDITY CLUSTER MAP (PRESERVED!) */}
      {lens === "orbital" && (
        <OrbitalClusterMap
          title={
            isAr
              ? "عناقيد الأصول والسيولة — الخريطة المدارية"
              : "TASI & Cached Asset Clusters — Orbital Coverage Map"
          }
          hubLabel={isAr ? "مركز بيانات قنطار" : "Quintal Data Hub"}
          hubMetric={`${visibleAssets.length} ${isAr ? "أصول" : "Assets"} · ${totalBars.toLocaleString()} ${isAr ? "شمعة" : "Bars"}`}
          nodes={orbitalNodes}
          selectedId={selectedTicker}
          onSelect={onSelectTicker}
          badges={["POSTGRESQL 16", "SHA-256 SNAPSHOTS", "TASI PRECISION"]}
        />
      )}

      {/* LENS 2: RELATIVE ROTATION PHASE MAP (Comet Trails vs TASI) */}
      {lens === "rotation" && (
        <div className="q-card relative overflow-hidden p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="q-eyebrow">
              {isAr
                ? "خريطة الدوران النسبي ضد مؤشر تاسي (ذيول 6 فترات)"
                : "RELATIVE ROTATION PHASE MAP VS ^TASI.SR (6-PERIOD TRAILS)"}
            </span>
            <span className="rounded-full border border-q-slate bg-q-canvas px-2.5 py-0.5 font-mono text-[10px] text-q-inkSecondary">
              CENTER (100, 100) · CLOCKWISE MOMENTUM
            </span>
          </div>

          <div dir="ltr" className="relative w-full overflow-hidden rounded-inner bg-q-canvas/60">
            <svg style={{ direction: "ltr" }} viewBox="0 0 920 336" className="h-auto w-full select-none">
              {/* 4 Scientific Quadrant Washes */}
              <rect x="64" y="24" width="396" height="140" fill="#EAF4FF" opacity="0.55" />
              <rect x="460" y="24" width="396" height="140" fill="#D8F3E8" opacity="0.45" />
              <rect x="64" y="164" width="396" height="140" fill="#FCE8E8" opacity="0.45" />
              <rect x="460" y="164" width="396" height="140" fill="#FEF3C7" opacity="0.4" />

              {/* Crosshair centered at (100, 100) */}
              <line x1="460" y1="24" x2="460" y2="304" stroke="#0B0F14" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.45" />
              <line x1="64" y1="164" x2="856" y2="164" stroke="#0B0F14" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.45" />

              {/* Quadrant Labels (Bilingual) */}
              <text x="80" y="44" className="fill-q-azureDeep text-[11px] font-semibold">
                {isAr ? "يتحسّن · Improving (-/+)" : "IMPROVING (-/+)"}
              </text>
              <text x="840" y="44" textAnchor="end" className="fill-q-positive text-[11px] font-semibold">
                {isAr ? "قيادي · Leading (+/+)" : "LEADING (+/+)"}
              </text>
              <text x="80" y="294" className="fill-q-negative text-[11px] font-semibold">
                {isAr ? "متأخر · Lagging (-/-)" : "LAGGING (-/-)"}
              </text>
              <text x="840" y="294" textAnchor="end" className="fill-q-warning text-[11px] font-semibold">
                {isAr ? "يضعف · Weakening (+/-)" : "WEAKENING (+/-)"}
              </text>

              {/* Axis Titles */}
              <text x="460" y="324" textAnchor="middle" className="fill-q-inkMuted font-mono text-[10px]">
                RS-Ratio vs ^TASI.SR →
              </text>
              <text
                x="24"
                y="164"
                textAnchor="middle"
                transform="rotate(-90 24 164)"
                className="fill-q-inkMuted font-mono text-[10px]"
              >
                RS-Momentum →
              </text>

              {/* Asset Comet Trails */}
              {visibleAssets
                .filter((a) => !a.ticker.includes("TASI"))
                .map((asset) => {
                  const trailLen = 6;
                  const pts = Array.from({ length: trailLen }, (_, k) => {
                    const t = Math.max(0, safeTimeIdx - (trailLen - 1 - k));
                    const s = resolveSnapshot(asset.ticker, t);
                    const x = 460 + (s.rsRatio - 100) * 68;
                    const y = 164 - (s.rsMomentum - 100) * 30;
                    return { x, y, s };
                  });
                  const head = pts[pts.length - 1];
                  const isSel = asset.ticker === selectedTicker;
                  const isHov = asset.ticker === hoveredTicker;
                  const dimmed = Boolean(hoveredTicker && !isHov && !isSel);
                  const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");

                  return (
                    <g
                      key={asset.ticker}
                      opacity={dimmed ? 0.22 : 1}
                      className="cursor-pointer transition-opacity"
                      onMouseEnter={() => setHoveredTicker(asset.ticker)}
                      onMouseLeave={() => setHoveredTicker(null)}
                      onClick={() => onSelectTicker(asset.ticker)}
                    >
                      <path
                        d={pathD}
                        fill="none"
                        stroke={isSel ? "#2584F5" : "#0B0F14"}
                        strokeWidth={isSel ? 2.6 : 1.7}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        opacity={isSel ? 0.95 : 0.6}
                      />
                      {pts.slice(0, -1).map((p, i) => (
                        <circle
                          key={i}
                          cx={p.x}
                          cy={p.y}
                          r={2.4 + i * 0.45}
                          fill={isSel ? "#2584F5" : "#64748B"}
                          opacity={0.25 + i * 0.14}
                        />
                      ))}
                      {/* Comet Head */}
                      <circle
                        cx={head.x}
                        cy={head.y}
                        r={isSel ? 13 : 9}
                        fill={isSel ? "#D6EAFF" : "#EAF4FF"}
                        stroke={isSel ? "#2584F5" : "#0B0F14"}
                        strokeWidth={isSel ? 2 : 1.2}
                      />
                      <circle
                        cx={head.x}
                        cy={head.y}
                        r={isSel ? 5.5 : 4.2}
                        fill={isSel ? "#2584F5" : "#0B0F14"}
                      />
                      <text
                        x={head.x + 15}
                        y={head.y - 2}
                        className="fill-q-obsidian font-mono text-[11px] font-semibold"
                      >
                        {asset.ticker}
                      </text>
                      <text
                        x={head.x + 15}
                        y={head.y + 11}
                        className="fill-q-inkSecondary font-mono text-[9.5px]"
                      >
                        RS {head.s.rsRatio} · Mom {head.s.rsMomentum}
                      </text>
                    </g>
                  );
                })}
            </svg>
          </div>
        </div>
      )}

      {/* LENS 3: MINIMUM SPANNING TREE (MST) CORRELATION & CONTAGION NETWORK */}
      {lens === "mst" && (
        <div className="q-card relative overflow-hidden p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="q-eyebrow">
              {isAr
                ? "شبكة الارتباط والعدوى (Minimum Spanning Tree — N-1 حافة)"
                : "CORRELATION & CONTAGION BACKBONE (MANTEGNA MST · N-1 EDGES)"}
            </span>
            <div className="flex items-center gap-2 rounded-full border border-q-slate bg-q-canvas px-3 py-1 text-[11px]">
              <SlidersHorizontal className="h-3 w-3 text-q-azure" />
              <span className="font-mono text-q-inkSecondary">|ρ| ≥ {corrThreshold.toFixed(2)}</span>
              <input
                type="range"
                min={0.2}
                max={0.85}
                step={0.05}
                value={corrThreshold}
                onChange={(e) => setCorrThreshold(Number(e.target.value))}
                className="w-20 accent-[#2584F5]"
              />
            </div>
          </div>

          <div dir="ltr" className="relative w-full overflow-hidden rounded-inner bg-gradient-to-b from-q-surface to-q-canvas/70">
            <svg style={{ direction: "ltr" }} viewBox="0 0 920 336" className="h-auto w-full select-none">
              {/* MST Edge Lines (drawn first) */}
              {mstGraph.edges.map((e, idx) => {
                const a = mstGraph.nodes[e.from];
                const b = mstGraph.nodes[e.to];
                const strong = e.rho >= corrThreshold;
                return (
                  <line
                    key={`line-${idx}`}
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={e.rho >= 0.7 ? "#2584F5" : "#0B0F14"}
                    strokeWidth={1.2 + e.rho * 3.4}
                    strokeDasharray={strong ? undefined : "4 4"}
                    opacity={strong ? 1 : 0.25}
                  />
                );
              })}

              {/* MST Edge Labels (drawn above all lines) */}
              {mstGraph.edges.map((e, idx) => {
                const a = mstGraph.nodes[e.from];
                const b = mstGraph.nodes[e.to];
                const strong = e.rho >= corrThreshold;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                return (
                  <g key={`lbl-${idx}`} opacity={strong ? 1 : 0.35}>
                    <rect
                      x={mx - 24}
                      y={my - 9.5}
                      width="48"
                      height="19"
                      rx="9.5"
                      fill="#F4F9FF"
                      stroke={e.rho >= 0.7 ? "#2584F5" : "#CDDCE8"}
                      strokeWidth="1"
                    />
                    <text
                      x={mx}
                      y={my + 3.5}
                      textAnchor="middle"
                      className="fill-q-obsidian font-mono text-[10px] font-semibold"
                    >
                      ρ {e.rho.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {/* MST Nodes */}
              {mstGraph.nodes.map(({ asset, x, y, snap }) => {
                const isSel = asset.ticker === selectedTicker;
                const r = Math.round(18 + Math.sqrt(snap.liquidityRatio) * 10);
                return (
                  <g
                    key={asset.ticker}
                    className="cursor-pointer"
                    onClick={() => onSelectTicker(asset.ticker)}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={r + 7}
                      fill={isSel ? "#D6EAFF" : "#EAF4FF"}
                      stroke={isSel ? "#2584F5" : "#B8D9F8"}
                      strokeWidth={isSel ? 2 : 1.1}
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={r}
                      fill={isSel ? "#2584F5" : "#0B0F14"}
                    />
                    <text
                      x={x}
                      y={y + 3.5}
                      textAnchor="middle"
                      className="fill-white font-mono text-[10px] font-semibold"
                    >
                      {asset.ticker.replace(".SR", "")}
                    </text>
                    <text
                      x={x}
                      y={y + r + 20}
                      textAnchor="middle"
                      className="fill-q-obsidian text-[10.5px] font-semibold"
                    >
                      {asset.name_en}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {/* LENS 4: BEESWARM LIQUIDITY & MARKET BREADTH STRIP */}
      {lens === "beeswarm" && (
        <div className="q-card relative overflow-hidden p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="q-eyebrow">
              {isAr
                ? "مخطط انتشار السيولة واتساع السوق (Beeswarm Strip · مساحة sqrt)"
                : "CROSS-SECTIONAL BEESWARM BREADTH & LIQUIDITY STRIP (SQRT AREA)"}
            </span>
            <div className="flex rounded-full border border-q-slate bg-q-canvas p-0.5 text-[11px]">
              {(
                [
                  ["return_pct", isAr ? "العائد %" : "Return %"],
                  ["volatility_pct", isAr ? "التقلب %" : "Volatility %"],
                  ["liquidity_ratio", isAr ? "نسبة السيولة" : "Liquidity x"],
                ] as [BeeswarmMetric, string][]
              ).map(([mKey, lbl]) => (
                <button
                  key={mKey}
                  onClick={() => setBeeswarmMetric(mKey)}
                  className={`rounded-full px-2.5 py-1 font-medium transition ${
                    beeswarmMetric === mKey
                      ? "bg-q-obsidian text-q-surface"
                      : "text-q-inkSecondary hover:text-q-obsidian"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div dir="ltr" className="relative w-full overflow-hidden rounded-inner bg-gradient-to-b from-q-surface to-q-canvas/70">
            <svg style={{ direction: "ltr" }} viewBox="0 0 920 336" className="h-auto w-full select-none">
              {/* Baseline */}
              <line x1="70" y1="278" x2="850" y2="278" stroke="#CDDCE8" strokeWidth="1.2" />

              {/* Zero reference line for Return % */}
              {beeswarmMetric === "return_pct" && (
                <g>
                  <line
                    x1={beeswarmLayout.xScale(0)}
                    y1="36"
                    x2={beeswarmLayout.xScale(0)}
                    y2="278"
                    stroke="#0B0F14"
                    strokeWidth="1.1"
                    strokeDasharray="4 4"
                    opacity="0.4"
                  />
                  <text
                    x={beeswarmLayout.xScale(0)}
                    y="296"
                    textAnchor="middle"
                    className="fill-q-obsidian font-mono text-[10px] font-semibold"
                  >
                    0%
                  </text>
                </g>
              )}

              {/* Median Breadth Marker */}
              <g>
                <line
                  x1={beeswarmLayout.xScale(beeswarmLayout.median)}
                  y1="44"
                  x2={beeswarmLayout.xScale(beeswarmLayout.median)}
                  y2="278"
                  stroke="#2584F5"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
                <rect
                  x={beeswarmLayout.xScale(beeswarmLayout.median) - 46}
                  y="22"
                  width="92"
                  height="20"
                  rx="10"
                  fill="#0B0F14"
                />
                <text
                  x={beeswarmLayout.xScale(beeswarmLayout.median)}
                  y="35"
                  textAnchor="middle"
                  className="fill-q-powder font-mono text-[10px] font-semibold"
                >
                  Median {beeswarmLayout.median}
                  {beeswarmMetric === "liquidity_ratio" ? "x" : "%"}
                </text>
              </g>

              {/* Axis Min / Max Ticks */}
              <text x="95" y="296" textAnchor="middle" className="fill-q-inkMuted font-mono text-[10px]">
                {beeswarmLayout.minVal}
                {beeswarmMetric === "liquidity_ratio" ? "x" : "%"}
              </text>
              <text x="825" y="296" textAnchor="middle" className="fill-q-inkMuted font-mono text-[10px]">
                {beeswarmLayout.maxVal}
                {beeswarmMetric === "liquidity_ratio" ? "x" : "%"}
              </text>

              {/* Dodged Asset Bubbles */}
              {beeswarmLayout.placed.map(({ asset, val, r, x, y }) => {
                const isSel = asset.ticker === selectedTicker;
                const fill =
                  beeswarmMetric === "return_pct"
                    ? val >= 0
                      ? "#0E8F63"
                      : "#CF3434"
                    : isSel
                      ? "#2584F5"
                      : "#0B0F14";

                return (
                  <g
                    key={asset.ticker}
                    className="cursor-pointer"
                    onClick={() => onSelectTicker(asset.ticker)}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r={r + (isSel ? 6 : 3)}
                      fill={isSel ? "#D6EAFF" : "#EAF4FF"}
                      stroke={isSel ? "#2584F5" : "#B8D9F8"}
                      strokeWidth={isSel ? 2 : 1}
                    />
                    <circle cx={x} cy={y} r={r} fill={fill} opacity={isSel ? 1 : 0.88} />
                    <text
                      x={x}
                      y={y + 3.5}
                      textAnchor="middle"
                      className="fill-white font-mono text-[9.5px] font-semibold"
                    >
                      {asset.ticker.replace(".SR", "")}
                    </text>
                    <text
                      x={x}
                      y={y - r - 8}
                      textAnchor="middle"
                      className="fill-q-obsidian font-mono text-[10px] font-semibold"
                    >
                      {beeswarmMetric === "return_pct" && val > 0 ? "+" : ""}
                      {val}
                      {beeswarmMetric === "liquidity_ratio" ? "x" : "%"}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {/* SYNCHRONIZED REGIME TIME-SCRUBBER BAR (Bar Replay Pattern) */}
      <div className="q-card flex flex-wrap items-center gap-3 px-4 py-2.5">
        <button
          onClick={() => {
            if (safeTimeIdx >= sliceCount - 1) setTimeIdx(0);
            setIsPlaying((p) => !p);
          }}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-q-obsidian text-q-surface transition hover:bg-q-azure"
          title={isAr ? "تشغيل / إيقاف التسلسل الزمني" : "Play / Pause Regime Replay"}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <Explainable id="regime_scrubber">
              <span className="font-semibold text-q-obsidian">
                {isAr ? activeRegime.tagAr : activeRegime.tagEn}
              </span>
            </Explainable>
            <span dir="ltr" className="font-mono text-[10.5px] font-semibold text-q-azureDeep">
              {activeRegime.label} ({safeTimeIdx + 1}/{sliceCount})
            </span>
          </div>
          <input
            dir="ltr"
            type="range"
            min={0}
            max={sliceCount - 1}
            step={1}
            value={safeTimeIdx}
            onChange={(e) => {
              setIsPlaying(false);
              setTimeIdx(Number(e.target.value));
            }}
            className="w-full accent-[#2584F5]"
          />
        </div>
      </div>
    </div>
  );
}
