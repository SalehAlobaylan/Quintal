import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  FileSearch,
  Layers,
  Loader2,
  Network,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import type {
  DocCategory,
  DocCitation,
  EntityIntelligenceResponse,
  EntityMonitorCategory,
  EntityVectorMapResponse,
  EntityVectorNode,
} from "@/api/policyDocs";

interface EntityIntelligenceViewProps {
  vectorMap: EntityVectorMapResponse | undefined;
  vectorMapLoading: boolean;
  selectedCode: string | null;
  entityIntel: EntityIntelligenceResponse | undefined;
  entityIntelLoading: boolean;
  visibleCodes: Set<string>;
  isAr: boolean;
  pdfPreviewOpen: boolean;
  onSelectEntity: (code: string | null) => void;
  onJumpCitation: (cit: DocCitation) => void;
  onScopedSearch: (query: string, docSlugs: string[]) => void;
  onOpenTicker: (ticker: string) => void;
  onOpenMacroSimulator: (intel: EntityIntelligenceResponse) => void;
  onPinSynthesis: (intel: EntityIntelligenceResponse) => void;
  pinPending?: boolean;
  pinSuccess?: boolean;
}

const BUCKET_COLORS: Record<
  Exclude<EntityMonitorCategory, "all">,
  { fill: string; stroke: string; pill: string; ar: string; en: string }
> = {
  vrp: {
    fill: "#2584F5",
    stroke: "#1B6AD1",
    pill: "bg-q-subtle text-q-azureDeep",
    ar: "برامج الرؤية",
    en: "VRPs",
  },
  national_strategy: {
    fill: "#6366F1",
    stroke: "#4338CA",
    pill: "bg-indigo-50 text-indigo-700",
    ar: "الاستراتيجيات",
    en: "Strategies",
  },
  authority: {
    fill: "#0B0F14",
    stroke: "#334155",
    pill: "bg-q-obsidian text-q-powder",
    ar: "الهيئات",
    en: "Authorities",
  },
  development_fund: {
    fill: "#10B981",
    stroke: "#047857",
    pill: "bg-emerald-500/15 text-emerald-700",
    ar: "الصناديق",
    en: "Dev Funds",
  },
  intl_monitor: {
    fill: "#0284C7",
    stroke: "#0369A1",
    pill: "bg-sky-500/15 text-sky-800",
    ar: "الدولي",
    en: "Intl Monitors",
  },
};

const CAT_COLORS: Record<DocCategory, { bar: string; ar: string; en: string }> = {
  vision_core: { bar: "bg-q-azure", ar: "الرؤية", en: "Vision Core" },
  vrp_reports: { bar: "bg-indigo-500", ar: "البرامج", en: "VRPs" },
  fiscal_monetary: { bar: "bg-q-obsidian", ar: "المالية والنقدية", en: "Fiscal/Mon" },
  gastat_real_data: { bar: "bg-emerald-500", ar: "الإحصاء", en: "GASTAT/MEP" },
  markets_intl: { bar: "bg-sky-500", ar: "الأسواق والدولي", en: "Markets/IMF" },
};

const DOC_CATEGORIES: DocCategory[] = [
  "vision_core",
  "vrp_reports",
  "fiscal_monetary",
  "gastat_real_data",
  "markets_intl",
];

const SVG_W = 880;
const SVG_H = 290;
const PAD_X = 56;
const PAD_Y = 30;

function toSvgX(x: number): number {
  return PAD_X + ((x + 0.9) / 1.8) * (SVG_W - PAD_X * 2);
}

function toSvgY(y: number): number {
  return PAD_Y + ((0.9 - y) / 1.8) * (SVG_H - PAD_Y * 2);
}

export function EntityIntelligenceView({
  vectorMap,
  vectorMapLoading,
  selectedCode,
  entityIntel,
  entityIntelLoading,
  visibleCodes,
  isAr,
  pdfPreviewOpen,
  onSelectEntity,
  onJumpCitation,
  onScopedSearch,
  onOpenTicker,
  onOpenMacroSimulator,
  onPinSynthesis,
  pinPending,
  pinSuccess,
}: EntityIntelligenceViewProps) {
  const [mapExpanded, setMapExpanded] = useState<boolean>(true);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);

  const nodes = vectorMap?.nodes ?? [];
  const nodeByCode = useMemo(() => {
    const map = new Map<string, EntityVectorNode>();
    for (const n of nodes) map.set(n.code, n);
    return map;
  }, [nodes]);

  const activeFocusCode = hoveredCode ?? selectedCode;
  const activeFocusNode = activeFocusCode ? nodeByCode.get(activeFocusCode) ?? null : null;
  const activeNeighborSet = useMemo(() => {
    const set = new Set<string>();
    if (activeFocusNode) {
      for (const nb of activeFocusNode.top_neighbors) set.add(nb.code);
    }
    return set;
  }, [activeFocusNode]);

  // Greedy non-overlapping idle label culling so dense clusters stay crisp
  const idleLabelCodes = useMemo(() => {
    const placed = new Set<string>();
    const boxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const visibleNodes = nodes.filter((n) => visibleCodes.has(n.code));
    const circles = visibleNodes.map((n) => ({
      code: n.code,
      cx: toSvgX(n.x),
      cy: toSvgY(n.y),
      r: 5.5 + Math.min(5.5, Math.log1p(n.mention_pages) * 1.15),
    }));
    const candidates = [...visibleNodes]
      .filter((n) => n.mention_pages >= 20)
      .sort((a, b) => b.mention_pages - a.mention_pages);

    for (const n of candidates) {
      const cx = toSvgX(n.x);
      const cy = toSvgY(n.y);
      const r = 5.5 + Math.min(5.5, Math.log1p(n.mention_pages) * 1.15);
      const w = Math.max(28, n.code.length * 6.4 + 10);
      const box = {
        x1: cx - w / 2,
        x2: cx + w / 2,
        y1: cy - r - 16,
        y2: cy - r - 2,
      };
      const hitsBox = boxes.some((b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2));
      if (hitsBox) continue;
      const hitsCircle = circles.some(
        (c) =>
          c.code !== n.code &&
          c.cx + c.r + 2 > box.x1 &&
          c.cx - c.r - 2 < box.x2 &&
          c.cy + c.r + 2 > box.y1 &&
          c.cy - c.r - 2 < box.y2
      );
      if (hitsCircle) continue;
      boxes.push(box);
      placed.add(n.code);
    }
    return placed;
  }, [nodes, visibleCodes]);

  const totalCatMentions = useMemo(() => {
    if (!entityIntel) return 0;
    return DOC_CATEGORIES.reduce(
      (sum, c) => sum + (entityIntel.corpus_footprint.category_distribution[c] ?? 0),
      0
    );
  }, [entityIntel]);

  return (
    <div className="space-y-3">
      {/* 1. INTERACTIVE 2D SVD VECTOR CONSTELLATION MAP */}
      <div className="overflow-hidden rounded-2xl border border-q-slate bg-q-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-q-slate/80 bg-q-canvas/75 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-q-subtle text-q-azure">
              <Network className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-semibold text-q-obsidian">
                  {isAr
                    ? "خريطة التمثيل المتجهي التفاعلي للجهات والبرامج (TF-IDF + SVD)"
                    : "Interactive 48-Entity Semantic Vector Constellation (TF-IDF + SVD)"}
                </h3>
                {vectorMap?.stats && (
                  <span className="rounded-full bg-q-subtle px-2 py-0.5 font-mono text-[9.5px] font-semibold text-q-azureDeep tabular-nums">
                    <bdi dir="ltr">
                      {vectorMap.stats.total_entities} nodes · {vectorMap.stats.vocab_size} dims ·{" "}
                      {vectorMap.stats.total_pages.toLocaleString()}p
                    </bdi>
                  </span>
                )}
              </div>
              <p className="text-[10.5px] text-q-inkSecondary">
                {isAr
                  ? "كل عقدة مُمثَّلة متجهياً من نصوص الـ 30 وثيقة الفعلية — اضغط أي عقدة أو بطاقة لتحليل روابطها، أدلتها، ومحاكي الاقتصاد الكلي."
                  : "Every entity is vectorized directly from the 30-PDF corpus — click any node or card to analyze its semantic neighbors, evidence & macro bridge."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Compact Legend */}
            <div className="hidden flex-wrap items-center gap-2 text-[10px] text-q-inkSecondary xl:flex">
              {(Object.keys(BUCKET_COLORS) as Array<Exclude<EntityMonitorCategory, "all">>).map(
                (b) => (
                  <span key={b} className="flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: BUCKET_COLORS[b].fill }}
                    />
                    <span>{isAr ? BUCKET_COLORS[b].ar : BUCKET_COLORS[b].en}</span>
                  </span>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => setMapExpanded((v) => !v)}
              className="flex items-center gap-1 rounded-lg border border-q-slate bg-q-surface px-2.5 py-1 text-[10.5px] font-semibold text-q-obsidian transition hover:border-q-azure hover:text-q-azureDeep"
            >
              {mapExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              <span>{mapExpanded ? (isAr ? "طي الخريطة" : "Hide Map") : isAr ? "عرض الخريطة" : "Show Map"}</span>
            </button>
          </div>
        </div>

        {mapExpanded && (
          <div className="relative bg-gradient-to-b from-q-canvas/55 to-q-surface px-2 py-2">
            {vectorMapLoading ? (
              <div className="flex h-[240px] items-center justify-center gap-2 text-xs text-q-inkSecondary">
                <Loader2 className="h-4 w-4 animate-spin text-q-azure" />
                <span>
                  {isAr ? "جاري بناء الفضاء المتجهي عبر 1,773 صفحة..." : "Computing 48-entity TF-IDF/SVD vector space..."}
                </span>
              </div>
            ) : (
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                className="h-[250px] w-full select-none sm:h-[285px]"
                role="img"
                aria-label={isAr ? "خريطة التمثيل المتجهي للجهات" : "Entity Vector Constellation"}
              >
                {/* Scientific Coordinate Grid */}
                <defs>
                  <radialGradient id="q-focus-halo" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#2584F5" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#2584F5" stopOpacity="0" />
                  </radialGradient>
                </defs>
                {[0.25, 0.5, 0.75].map((frac) => (
                  <g key={frac}>
                    <line
                      x1={PAD_X}
                      y1={PAD_Y + frac * (SVG_H - PAD_Y * 2)}
                      x2={SVG_W - PAD_X}
                      y2={PAD_Y + frac * (SVG_H - PAD_Y * 2)}
                      stroke="#D6E6F7"
                      strokeDasharray="3 4"
                      strokeWidth="1"
                    />
                    <line
                      x1={PAD_X + frac * (SVG_W - PAD_X * 2)}
                      y1={PAD_Y}
                      x2={PAD_X + frac * (SVG_W - PAD_X * 2)}
                      y2={SVG_H - PAD_Y}
                      stroke="#D6E6F7"
                      strokeDasharray="3 4"
                      strokeWidth="1"
                    />
                  </g>
                ))}

                {/* Semantic Cosine-Similarity Edges for Focused / Selected Node */}
                {activeFocusNode &&
                  activeFocusNode.top_neighbors.map((nb, i) => {
                    const target = nodeByCode.get(nb.code);
                    if (!target) return null;
                    const x1 = toSvgX(activeFocusNode.x);
                    const y1 = toSvgY(activeFocusNode.y);
                    const x2 = toSvgX(target.x);
                    const y2 = toSvgY(target.y);
                    const mx = (x1 + x2) / 2;
                    const my = (y1 + y2) / 2;
                    const strokeW = Math.max(1.2, nb.similarity * 3.4);
                    return (
                      <g key={`${activeFocusNode.code}-${nb.code}`}>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={i === 0 ? "#2584F5" : "#60A5FA"}
                          strokeOpacity={Math.max(0.35, nb.similarity)}
                          strokeWidth={strokeW}
                          strokeDasharray={i >= 3 ? "4 3" : undefined}
                        />
                        {i < 3 && (
                          <g transform={`translate(${mx}, ${my})`}>
                            <rect
                              x="-17"
                              y="-8"
                              width="34"
                              height="15"
                              rx="7"
                              fill="#FFFFFF"
                              stroke="#93C5FD"
                              strokeWidth="0.9"
                            />
                            <text
                              textAnchor="middle"
                              y="3"
                              fill="#1B6AD1"
                              fontSize="8.5"
                              fontWeight="700"
                              fontFamily="monospace"
                              direction="ltr"
                              unicodeBidi="isolate"
                            >
                              {Math.round(nb.similarity * 100)}%
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}

                {/* 48 Vectorized Entity Node Circles */}
                {nodes.map((node) => {
                  const cx = toSvgX(node.x);
                  const cy = toSvgY(node.y);
                  const isSelected = selectedCode === node.code;
                  const isHovered = hoveredCode === node.code;
                  const isNeighbor = activeNeighborSet.has(node.code);
                  const isVisible = visibleCodes.has(node.code);
                  const palette = BUCKET_COLORS[node.bucket] ?? BUCKET_COLORS.vrp;

                  const baseR = 5.5 + Math.min(5.5, Math.log1p(node.mention_pages) * 1.15);
                  const r = isSelected ? baseR + 3 : isHovered ? baseR + 2 : baseR;
                  const opacity = !isVisible
                    ? 0.2
                    : activeFocusNode && !isSelected && !isHovered && !isNeighbor
                      ? 0.45
                      : 0.96;

                  return (
                    <g
                      key={node.code}
                      className="cursor-pointer transition-opacity"
                      style={{ opacity }}
                      onMouseEnter={() => setHoveredCode(node.code)}
                      onMouseLeave={() => setHoveredCode(null)}
                      onClick={() => onSelectEntity(isSelected ? null : node.code)}
                    >
                      {(isSelected || isHovered) && (
                        <circle cx={cx} cy={cy} r={r + 12} fill="url(#q-focus-halo)" />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={r}
                        fill={palette.fill}
                        stroke={isSelected ? "#0B0F14" : "#FFFFFF"}
                        strokeWidth={isSelected ? 2.4 : 1.5}
                      />
                    </g>
                  );
                })}

                {/* Top-Layer Haloed LTR Labels (Never Occluded by Circles, Zero BiDi Flip) */}
                {nodes.map((node) => {
                  const isSelected = selectedCode === node.code;
                  const isHovered = hoveredCode === node.code;
                  const isNeighbor = activeNeighborSet.has(node.code);
                  const showLabel =
                    isSelected ||
                    isHovered ||
                    isNeighbor ||
                    (!activeFocusNode && idleLabelCodes.has(node.code));
                  if (!showLabel) return null;

                  const cx = toSvgX(node.x);
                  const cy = toSvgY(node.y);
                  const baseR = 5.5 + Math.min(5.5, Math.log1p(node.mention_pages) * 1.15);
                  const r = isSelected ? baseR + 3 : isHovered ? baseR + 2 : baseR;

                  return (
                    <text
                      key={`lbl-${node.code}`}
                      x={cx}
                      y={cy - r - 5}
                      textAnchor="middle"
                      fontSize={isSelected || isHovered ? "10" : "8.5"}
                      fontWeight={isSelected || isHovered ? "700" : "600"}
                      fill={isSelected ? "#0B0F14" : "#1E293B"}
                      fontFamily="monospace"
                      direction="ltr"
                      unicodeBidi="isolate"
                      paintOrder="stroke"
                      stroke="#FFFFFF"
                      strokeWidth={3.5}
                      strokeLinejoin="round"
                      className="pointer-events-none"
                    >
                      {node.code}
                    </text>
                  );
                })}
              </svg>
            )}

            {/* Hover Status Bar */}
            {activeFocusNode && (
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-q-slate/70 bg-q-canvas/85 px-3 py-1.5 text-[10.5px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      BUCKET_COLORS[activeFocusNode.bucket]?.pill ?? "bg-q-subtle text-q-azureDeep"
                    }`}
                  >
                    <bdi dir="ltr">{activeFocusNode.code}</bdi>
                  </span>
                  <span className="font-semibold text-q-obsidian">
                    {isAr ? activeFocusNode.name_ar : activeFocusNode.name_en}
                  </span>
                  <span className="font-mono text-[10px] text-q-inkMuted tabular-nums">
                    <bdi dir="ltr">
                      ({activeFocusNode.x.toFixed(2)}, {activeFocusNode.y.toFixed(2)}) ·{" "}
                      {activeFocusNode.mention_pages}p / {activeFocusNode.doc_count} PDFs
                    </bdi>
                  </span>
                </div>
                <span className="text-[10px] font-medium text-q-azure">
                  {selectedCode === activeFocusNode.code
                    ? isAr
                      ? "مُختار للتحليل التفصيلي أدناه"
                      : "Active in Intelligence Panel below"
                    : isAr
                      ? "اضغط لفتح التحليل التفاعلي"
                      : "Click to open Intelligence Panel"}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. INLINE ENTITY INTELLIGENCE SYNTHESIS PANEL (No Desktop Right-Side Drawer!) */}
      {selectedCode && (
        <div className="overflow-hidden rounded-2xl border-2 border-q-azure/60 bg-q-surface shadow-sm">
          {entityIntelLoading || !entityIntel ? (
            <div className="flex items-center justify-center gap-2 p-8 text-xs text-q-inkSecondary">
              <Loader2 className="h-4 w-4 animate-spin text-q-azure" />
              <span>
                {isAr
                  ? `جاري تحليل الترابط المتجهي وأدلة الوثائق لـ ${selectedCode}...`
                  : `Synthesizing vectorized dossier & corpus evidence for ${selectedCode}...`}
              </span>
            </div>
          ) : (
            <div className="space-y-3.5 p-4">
              {/* Dossier Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-q-slate/80 pb-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                        BUCKET_COLORS[entityIntel.entity.bucket]?.pill ??
                        "bg-q-subtle text-q-azureDeep"
                      }`}
                    >
                      <bdi dir="ltr">{entityIntel.entity.code}</bdi>
                    </span>
                    <span className="rounded-full border border-q-powder bg-q-subtle px-2 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep tabular-nums">
                      <bdi dir="ltr">
                        SVD ({entityIntel.entity.x.toFixed(2)}, {entityIntel.entity.y.toFixed(2)})
                      </bdi>
                    </span>
                    <span className="rounded-full border border-q-slate bg-q-canvas px-2 py-0.5 font-mono text-[10px] text-q-inkSecondary tabular-nums">
                      <bdi dir="ltr">
                        {entityIntel.corpus_footprint.mention_pages}p ·{" "}
                        {entityIntel.corpus_footprint.doc_count}/
                        {entityIntel.corpus_footprint.total_corpus_docs} PDFs
                      </bdi>
                    </span>
                    {entityIntel.kpi_avg_progress !== null && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 tabular-nums">
                        {isAr ? "متوسط إنجاز مؤشراته:" : "Linked KPI Avg:"}{" "}
                        <bdi dir="ltr">{entityIntel.kpi_avg_progress}%</bdi>
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-q-obsidian">
                    {isAr ? entityIntel.entity.name_ar : entityIntel.entity.name_en}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-q-inkSecondary">
                    {isAr ? entityIntel.entity.role_ar : entityIntel.entity.role_en}
                  </p>
                  {(entityIntel.entity.metrics_ar || entityIntel.entity.metrics_en) && (
                    <div className="mt-2 inline-block rounded-lg border border-q-powder/70 bg-q-subtle/60 px-2.5 py-1 text-[11px] font-semibold text-q-obsidian tabular-nums">
                      {isAr ? entityIntel.entity.metrics_ar : entityIntel.entity.metrics_en}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onSelectEntity(null)}
                  className="rounded-lg border border-q-slate bg-q-canvas p-1.5 text-q-inkMuted transition hover:border-q-azure hover:text-q-obsidian"
                  title={isAr ? "إغلاق التحليل التفصيلي" : "Close intelligence panel"}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Cross-Quintal Integrated Action Strip */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-q-powder/80 bg-q-canvas/85 p-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const topSlugs = entityIntel.corpus_footprint.top_documents
                      .map((d) => d.slug)
                      .slice(0, 6);
                    const q = entityIntel.suggested_queries[0];
                    onScopedSearch(
                      isAr ? q?.query_ar ?? entityIntel.entity.name_ar : q?.query_en ?? entityIntel.entity.name_en,
                      topSlugs.length > 0 ? topSlugs : entityIntel.entity.doc_slugs
                    );
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-q-azure px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-q-azureDeep"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>
                    {isAr
                      ? `بحث هجين مُركّز في وثائقه (${Math.max(1, entityIntel.corpus_footprint.top_documents.length)})`
                      : `Scoped RRF Search (${Math.max(1, entityIntel.corpus_footprint.top_documents.length)} PDFs)`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenMacroSimulator(entityIntel)}
                  className="flex items-center gap-1.5 rounded-lg border border-q-azure/60 bg-q-surface px-3 py-1.5 text-[11px] font-semibold text-q-azureDeep transition hover:bg-q-subtle"
                  title={isAr ? entityIntel.macro_bridge.rationale_ar : entityIntel.macro_bridge.rationale_en}
                >
                  <Cpu className="h-3.5 w-3.5 text-q-azure" />
                  <span>
                    {isAr ? entityIntel.macro_bridge.label_ar : entityIntel.macro_bridge.label_en}
                  </span>
                  <ArrowUpRight className="h-3 w-3" />
                </button>

                <button
                  type="button"
                  disabled={pinPending}
                  onClick={() => onPinSynthesis(entityIntel)}
                  className="flex items-center gap-1.5 rounded-lg border border-q-slate bg-q-surface px-3 py-1.5 text-[11px] font-semibold text-q-obsidian transition hover:border-q-azure hover:text-q-azureDeep disabled:opacity-50"
                >
                  {pinSuccess ? (
                    <Check className="h-3.5 w-3.5 text-q-positive" />
                  ) : (
                    <BookmarkPlus className="h-3.5 w-3.5 text-q-azure" />
                  )}
                  <span>
                    {pinSuccess
                      ? isAr
                        ? "تم الحفظ في طابور المراجعة"
                        : "Pinned to Review Queue"
                      : isAr
                        ? "تثبيت الملخص في المراجعة"
                        : "Pin Synthesis to Queue"}
                  </span>
                </button>

                {/* TASI Studio Ticker Jumps */}
                <div className="ms-auto flex flex-wrap items-center gap-1">
                  {entityIntel.entity.tasi_tickers.map((tk) => (
                    <button
                      key={tk}
                      type="button"
                      onClick={() => onOpenTicker(tk)}
                      className="flex items-center gap-1 rounded-full border border-q-slate bg-q-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep transition hover:border-q-azure hover:bg-q-azure hover:text-white"
                      title={isAr ? `فتح ${tk} في الاستوديو البحثي` : `Open ${tk} in Research Studio`}
                    >
                      <bdi dir="ltr">{tk}</bdi>
                      <ArrowUpRight className="h-2.5 w-2.5" />
                    </button>
                  ))}
                </div>
              </div>

              {/* 3-Column Analytical Synthesis Grid */}
              <div
                className={`grid gap-3 ${
                  pdfPreviewOpen ? "grid-cols-1" : "grid-cols-1 xl:grid-cols-3"
                }`}
              >
                {/* COLUMN A: SEMANTIC VECTOR NEIGHBORS (GRAPH WALK) */}
                <div className="space-y-2 rounded-xl border border-q-slate bg-q-canvas/65 p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-q-obsidian">
                      <Network className="h-3.5 w-3.5 text-q-azure" />
                      {isAr ? "أقرب الجهات متجهياً (التشابه الدلالي)" : "Nearest Vector Neighbors (Cosine)"}
                    </span>
                    <span className="font-mono text-[9.5px] text-q-inkMuted">
                      {isAr ? "اضغط للتنقل" : "Click to walk"}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {entityIntel.vector_neighbors.map((nb) => {
                      const pct = Math.round(nb.similarity * 100);
                      return (
                        <button
                          key={nb.code}
                          type="button"
                          onClick={() => onSelectEntity(nb.code)}
                          className="w-full rounded-lg border border-q-slate/80 bg-q-surface p-2 text-start transition hover:border-q-azure hover:bg-q-subtle/60"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 truncate">
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
                                  BUCKET_COLORS[nb.bucket]?.pill ?? "bg-q-subtle text-q-azureDeep"
                                }`}
                              >
                                <bdi dir="ltr">{nb.code}</bdi>
                              </span>
                              <span className="truncate text-[11px] font-semibold text-q-obsidian">
                                {isAr ? nb.name_ar : nb.name_en}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-[10.5px] font-bold text-q-azureDeep tabular-nums">
                              <bdi dir="ltr">{pct}%</bdi>
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-q-slate/45">
                            <div
                              className="h-full rounded-full bg-q-azure"
                              style={{ width: `${Math.max(8, pct)}%` }}
                            />
                          </div>
                          {(nb.shared_tickers.length > 0 || nb.shared_docs.length > 0) && (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[9px] text-q-inkMuted">
                              {nb.shared_tickers.length > 0 && (
                                <bdi dir="ltr">TASI: {nb.shared_tickers.join(", ")}</bdi>
                              )}
                              {nb.shared_docs.length > 0 && (
                                <span>
                                  · <bdi dir="ltr">{nb.shared_docs.length}</bdi>{" "}
                                  {isAr ? "وثائق مشتركة" : "shared PDFs"}
                                </span>
                              )}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* COLUMN B: CORPUS FOOTPRINT & RANKED EVIDENCE EXCERPTS */}
                <div className="space-y-2.5 rounded-xl border border-q-slate bg-q-canvas/65 p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-q-obsidian">
                      <Layers className="h-3.5 w-3.5 text-q-azure" />
                      {isAr ? "بصمة الوثائق وأقوى الشواهد النصية" : "Corpus Footprint & Top Evidence"}
                    </span>
                    <span className="font-mono text-[9.5px] text-q-inkMuted tabular-nums">
                      <bdi dir="ltr">{entityIntel.evidence_hits.length} hits</bdi>
                    </span>
                  </div>

                  {/* 5-Category Corpus Distribution Bar */}
                  {totalCatMentions > 0 && (
                    <div className="space-y-1.5 rounded-lg border border-q-slate/70 bg-q-surface p-2">
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-q-slate/40">
                        {DOC_CATEGORIES.map((cat) => {
                          const cnt = entityIntel.corpus_footprint.category_distribution[cat] ?? 0;
                          if (cnt <= 0) return null;
                          return (
                            <div
                              key={cat}
                              style={{ width: `${(cnt / totalCatMentions) * 100}%` }}
                              className={`${CAT_COLORS[cat].bar} h-full`}
                              title={`${isAr ? CAT_COLORS[cat].ar : CAT_COLORS[cat].en}: ${cnt}p`}
                            />
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap gap-1.5 text-[9.5px] text-q-inkSecondary tabular-nums">
                        {DOC_CATEGORIES.map((cat) => {
                          const cnt = entityIntel.corpus_footprint.category_distribution[cat] ?? 0;
                          if (cnt <= 0) return null;
                          return (
                            <span key={cat} className="flex items-center gap-1">
                              <span className={`h-1.5 w-1.5 rounded-full ${CAT_COLORS[cat].bar}`} />
                              <span>{isAr ? CAT_COLORS[cat].ar : CAT_COLORS[cat].en}</span>
                              <bdi dir="ltr" className="font-mono font-semibold text-q-obsidian">
                                {cnt}
                              </bdi>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Ranked Evidence Passages (1-click verify in Side PDF Preview) */}
                  <div className="space-y-1.5">
                    {entityIntel.evidence_hits.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-q-slate p-3 text-[11px] text-q-inkMuted">
                        {isAr
                          ? "لا توجد شواهد نصية مباشرة بعد — استخدم زر إسقاط PDF محلي لإضافة تقارير هذه الجهة وفهرستها متجهياً فوراً."
                          : "No direct passages yet — drop a local PDF for this entity to index and vectorize it immediately."}
                      </p>
                    ) : (
                      entityIntel.evidence_hits.slice(0, 4).map((hit, idx) => (
                        <button
                          key={`${hit.doc_slug}-${hit.page_number}-${idx}`}
                          type="button"
                          onClick={() =>
                            onJumpCitation({
                              id: `ent-${entityIntel.entity.code}-${hit.doc_slug}-${hit.page_number}`,
                              doc_slug: hit.doc_slug,
                              page: hit.page_number,
                              rects: hit.bbox_norm,
                              exact_quote: hit.snippet,
                              kind: "search",
                              vintage: hit.fiscal_year_label,
                            })
                          }
                          className="group w-full rounded-lg border border-q-slate/80 bg-q-surface p-2 text-start transition hover:border-q-azure hover:bg-q-subtle/50"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-[10.5px] font-semibold text-q-obsidian group-hover:text-q-azureDeep">
                              {isAr ? hit.doc_title_ar : hit.doc_title_en}
                            </span>
                            <span className="shrink-0 rounded bg-q-subtle px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-q-azureDeep tabular-nums">
                              <bdi dir="ltr">p.{hit.page_number}</bdi>
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-[10.5px] leading-relaxed text-q-inkSecondary">
                            {hit.snippet}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                {/* COLUMN C: LINKED KPIS, MACRO RATIONALE & TAILORED QUERIES */}
                <div className="space-y-2.5 rounded-xl border border-q-slate bg-q-canvas/65 p-3">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-q-obsidian">
                      <TrendingUp className="h-3.5 w-3.5 text-q-azure" />
                      {isAr ? "المؤشرات المرتبطة وجسر المحاكاة" : "Connected KPIs & Macro Bridge"}
                    </span>
                    <span className="font-mono text-[9.5px] text-q-inkMuted tabular-nums">
                      <bdi dir="ltr">{entityIntel.linked_kpis.length} KPIs</bdi>
                    </span>
                  </div>

                  {/* Linked KPIs */}
                  {entityIntel.linked_kpis.length > 0 ? (
                    <div className="space-y-1.5">
                      {entityIntel.linked_kpis.slice(0, 4).map((kpi) => {
                        const firstCit = kpi.citations[0];
                        return (
                          <div
                            key={kpi.code}
                            className="rounded-lg border border-q-slate/80 bg-q-surface p-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-[10.5px] font-semibold text-q-obsidian">
                                {isAr ? kpi.name_ar : kpi.name_en}
                              </span>
                              <span className="shrink-0 font-mono text-[10px] font-bold text-q-azureDeep tabular-nums">
                                <bdi dir="ltr">
                                  {kpi.latest_actual} {kpi.unit}
                                </bdi>
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-q-slate/45">
                                <div
                                  className={`h-full rounded-full ${
                                    kpi.pace_status === "surpassed"
                                      ? "bg-emerald-500"
                                      : kpi.pace_status === "behind_pace"
                                        ? "bg-amber-500"
                                        : "bg-q-azure"
                                  }`}
                                  style={{ width: `${Math.min(100, Math.max(6, kpi.progress_pct))}%` }}
                                />
                              </div>
                              <span className="font-mono text-[9.5px] text-q-inkMuted tabular-nums">
                                <bdi dir="ltr">{kpi.progress_pct}%</bdi>
                              </span>
                              {firstCit && (
                                <button
                                  type="button"
                                  onClick={() => onJumpCitation(firstCit)}
                                  className="text-[9.5px] font-semibold text-q-azure hover:underline"
                                  title={isAr ? "توثيق الصفحة" : "Verify page"}
                                >
                                  <FileSearch className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-q-slate/70 bg-q-surface p-2.5 text-[10.5px] text-q-inkSecondary">
                      <span className="flex items-center gap-1.5 font-semibold text-q-obsidian">
                        <Activity className="h-3.5 w-3.5 text-q-azure" />
                        {isAr ? entityIntel.macro_bridge.label_ar : entityIntel.macro_bridge.label_en}
                      </span>
                      <p className="mt-1 leading-relaxed">
                        {isAr
                          ? entityIntel.macro_bridge.rationale_ar
                          : entityIntel.macro_bridge.rationale_en}
                      </p>
                    </div>
                  )}

                  {/* Tailored Bilingual 1-Click Queries */}
                  <div className="space-y-1.5 border-t border-q-slate/70 pt-2">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-q-inkSecondary">
                      <Sparkles className="h-3 w-3 text-q-azure" />
                      {isAr ? "استعلامات بحثية مقترحة عبر الوثائق:" : "Tailored Cross-Corpus Queries:"}
                    </span>
                    <div className="flex flex-col gap-1">
                      {entityIntel.suggested_queries.map((sq, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            onScopedSearch(
                              isAr ? sq.query_ar : sq.query_en,
                              entityIntel.corpus_footprint.top_documents.map((d) => d.slug)
                            )
                          }
                          className="flex items-center justify-between gap-2 rounded-lg border border-q-slate/80 bg-q-surface px-2.5 py-1.5 text-start text-[10.5px] font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle/60 hover:text-q-azureDeep"
                        >
                          <span className="truncate">{isAr ? sq.label_ar : sq.label_en}</span>
                          <Search className="h-3 w-3 shrink-0 text-q-azure" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
