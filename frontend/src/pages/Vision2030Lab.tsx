import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Group, Panel, Separator } from "react-resizable-panels";
import {
  ArrowUpRight,
  BookMarked,
  BookOpenCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  FileSearch,
  FileText,
  FileUp,
  Filter,
  Flag,
  FolderTree,
  Keyboard,
  Landmark,
  Layers,
  ListTree,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  type DocCategory,
  type DocCitation,
  type EntityIntelligenceResponse,
  type EntityMonitorCategory,
  type PolicySearchHit,
  type VisionKpi,
  policyDocsApi,
} from "@/api/policyDocs";
import { EntityIntelligenceView } from "@/components/policy/EntityIntelligenceView";
import { KpiBulletCard } from "@/components/policy/KpiBulletCard";
import { PdfCanvasViewer } from "@/components/policy/PdfCanvasViewer";
import { ThrivingEconomyMatrix } from "@/components/policy/ThrivingEconomyMatrix";
import {
  type AnchorRect,
  AnchoredSurface,
  captureAnchorRect,
} from "@/components/ui/AnchoredSurface";
import { useLanguage } from "@/contexts/LanguageContext";
import { type EconLabTab, useWorkspace } from "@/contexts/WorkspaceContext";

const MACRO_ENGINE_TO_TAB: Record<string, EconLabTab> = {
  debt_dsa: "dsa",
  oil_sovereign: "oil_dsa",
  solow: "solow",
  fx_peg: "mundell",
  taylor_nk: "nk",
  io_sectors: "leontief",
};

type ViewMode = "workbench" | "matrix";
type LeftTab = "sources" | "outline" | "taxonomy";
type CenterTab = "kpis" | "search" | "vrps" | "notes";
type LangFilter = "all" | "ar" | "en";
type CategoryFilter = "all" | DocCategory;

const RECENT_SEARCHES_KEY = "quintal_v2030_recent_searches";

const RESEARCH_PROMPTS: Array<{
  id: string;
  tag_ar: string;
  tag_en: string;
  title_ar: string;
  title_en: string;
  desc_ar: string;
  desc_en: string;
  query_ar: string;
  query_en: string;
}> = [
  {
    id: "budget-2027",
    tag_ar: "المالية 2027",
    tag_en: "FY2027 FISCAL",
    title_ar: "بيان الميزانية العامة والعجز المالي",
    title_en: "FY2027 Budget Statement & Fiscal Deficit",
    desc_ar: "الإيرادات، النفقات، العجز 3.6% والاحتياطيات الحكومية",
    desc_en: "Revenues, spending, 3.6% GDP deficit & fiscal reserves",
    query_ar: "الميزانية العامة 2027",
    query_en: "FY2027 Budget Deficit",
  },
  {
    id: "debt-ndmc",
    tag_ar: "الدين العام",
    tag_en: "PUBLIC DEBT",
    title_ar: "خطة الاقتراض السنوية والتمويل (NDMC)",
    title_en: "Annual Borrowing Plan & Debt Profile (NDMC)",
    desc_ar: "هيكل الدين المحلي والدولي واحتياجات التمويل 253 مليار",
    desc_en: "Domestic vs external debt mix & SAR 253B financing needs",
    query_ar: "الدين العام",
    query_en: "Annual Borrowing Plan",
  },
  {
    id: "imf-art4",
    tag_ar: "صندوق النقد",
    tag_en: "IMF ARTICLE IV",
    title_ar: "تقييم صندوق النقد الدولي 2026 والإصلاحات",
    title_en: "IMF 2026 Article IV & Structural Reforms",
    desc_ar: "توقعات النمو غير النفطي ومخاطر التوازن المالي",
    desc_en: "Non-oil GDP projections, fiscal anchor & reform impact",
    query_ar: "صندوق النقد",
    query_en: "Article IV non-oil",
  },
  {
    id: "private-labor",
    tag_ar: "سوق العمل",
    tag_en: "PRIVATE & LABOR",
    title_ar: "مساهمة القطاع الخاص ومعدل البطالة",
    title_en: "Private Sector GDP Share & Saudi Unemployment",
    desc_ar: "مقارنة مستهدفات 2030 بأرقام 2025–2026 الفعلية",
    desc_en: "Benchmarking 2030 targets against 2025–2026 actuals",
    query_ar: "القطاع الخاص",
    query_en: "Private Sector Contribution",
  },
  {
    id: "pif-giga",
    tag_ar: "الاستثمارات",
    tag_en: "PIF & GIGA",
    title_ar: "صندوق الاستثمارات العامة والأصول المدارة",
    title_en: "Public Investment Fund & AUM Trajectory",
    desc_ar: "الإنفاق المحلي، القطاعات الاستراتيجية، وتوطين الصناعات",
    desc_en: "Domestic deployment, strategic sectors & localization",
    query_ar: "صندوق الاستثمارات العامة",
    query_en: "Public Investment Fund",
  },
  {
    id: "exports-fdi",
    tag_ar: "التجارة والاستثمار",
    tag_en: "EXPORTS & FDI",
    title_ar: "الصادرات غير النفطية والاستثمار الأجنبي المباشر",
    title_en: "Non-Oil Exports & Foreign Direct Investment",
    desc_ar: "الميزان التجاري، دليل المستثمر 2026، والتنافسية الصناعية",
    desc_en: "Trade surplus, MISA Investor Guide 2026 & NIDLP",
    query_ar: "الصادرات غير النفطية",
    query_en: "Non-oil exports",
  },
];

const DOC_CATEGORIES: DocCategory[] = [
  "vision_core",
  "vrp_reports",
  "fiscal_monetary",
  "gastat_real_data",
  "markets_intl",
];

const CATEGORY_LABELS: Record<CategoryFilter, { ar: string; en: string }> = {
  all: { ar: "كل المصادر", en: "All Sources" },
  vision_core: { ar: "الرؤية والتقارير", en: "Vision Core" },
  vrp_reports: { ar: "برامج الرؤية", en: "VRP Reports" },
  fiscal_monetary: { ar: "المالية والنقدية", en: "Fiscal & Monetary" },
  gastat_real_data: { ar: "الإحصاء والاقتصاد", en: "GASTAT & MEP" },
  markets_intl: { ar: "الأسواق والدولي", en: "Markets & IMF/WB" },
};

const LANGUAGE_PAIRS: Record<string, string> = {
  "vision2030-founding-ar": "vision2030-founding-en",
  "vision2030-founding-en": "vision2030-founding-ar",
  "vision2030-ar-2025-ar": "vision2030-ar-2025-en",
  "vision2030-ar-2025-en": "vision2030-ar-2025-ar",
  "fsdp-ar-2025-ar": "fsdp-ar-2025-en",
  "fsdp-ar-2025-en": "fsdp-ar-2025-ar",
  "pif-ar-2025-ar": "pif-ar-2025-en",
  "pif-ar-2025-en": "pif-ar-2025-ar",
  "ntp-ar-2025-ar": "ntp-ar-2025-en",
  "ntp-ar-2025-en": "ntp-ar-2025-ar",
  "mof-budget-2027-ar": "mof-budget-2027-en",
  "mof-budget-2027-en": "mof-budget-2027-ar",
  "mof-q3-2026-ar": "mof-q3-2026-en",
  "mof-q3-2026-en": "mof-q3-2026-ar",
  "ndmc-abp-2027-ar": "ndmc-abp-2027-en",
  "ndmc-abp-2027-en": "ndmc-abp-2027-ar",
  "mep-q1-2026-ar": "mep-q1-2026-en",
  "mep-q1-2026-en": "mep-q1-2026-ar",
};

const VINTAGE_PAIRS: Record<string, string> = {
  "vision2030-founding-ar": "vision2030-ar-2025-ar",
  "vision2030-ar-2025-ar": "vision2030-founding-ar",
  "vision2030-founding-en": "vision2030-ar-2025-en",
  "vision2030-ar-2025-en": "vision2030-founding-en",
};

function highlightSnippet(snippet: string, query: string) {
  const tokens = query
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 5);
  if (tokens.length === 0) return snippet;
  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = snippet.split(re);
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="rounded bg-q-powder/75 px-0.5 font-semibold text-q-obsidian">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function Vision2030Lab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();
  const { openInStudio, openInMacroSimulator, setMcpDrawerOpen, setActiveMode } = useWorkspace();

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>("workbench");
  const [activeDocSlug, setActiveDocSlug] = useState<string>("mof-budget-2027-ar");
  const [pageNumber, setPageNumber] = useState<number>(6);
  const [lastPageByDoc, setLastPageByDoc] = useState<Record<string, number>>({
    "vision2030-founding-ar": 38,
    "vision2030-founding-en": 38,
    "vision2030-ar-2025-ar": 22,
    "vision2030-ar-2025-en": 22,
    "mof-budget-2027-en": 6,
    "mof-budget-2027-ar": 6,
    "imf-art4-2026-en": 4,
  });
  const [activeCitation, setActiveCitation] = useState<DocCitation | null>(null);
  const [selectedKpiCode, setSelectedKpiCode] = useState<string | null>("V2030_PRIV_SECTOR_GDP");
  const [activeHitIndex, setActiveHitIndex] = useState<number>(-1);
  const [fitWidthTrigger, setFitWidthTrigger] = useState<number>(0);

  // Results-First Layout: Source Library on Start, Results in Center, Collapsible PDF Preview on End (collapsed by default)
  const [leftOpen, setLeftOpen] = useState<boolean>(true);
  const [pdfPreviewOpen, setPdfPreviewOpen] = useState<boolean>(false);
  const [leftTab, setLeftTab] = useState<LeftTab>("sources");
  const [centerTab, setCenterTab] = useState<CenterTab>("kpis");

  // Scalable 30+ PDF Library filtering & accordions
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [scopedSlugs, setScopedSlugs] = useState<string[]>([]);
  const [hasInitializedScope, setHasInitializedScope] = useState<boolean>(false);
  const [sourceQuery, setSourceQuery] = useState<string>("");
  const [sourceLangFilter, setSourceLangFilter] = useState<LangFilter>("all");
  const [openCategories, setOpenCategories] = useState<Record<DocCategory, boolean>>({
    vision_core: true,
    vrp_reports: false,
    fiscal_monetary: true,
    gastat_real_data: true,
    markets_intl: false,
  });

  // Local PDF Drop-In Upload state (for WAF-protected GASTAT / Tadawul / Monsha'at PDFs)
  const [uploadCategory, setUploadCategory] = useState<DocCategory>("gastat_real_data");
  const [uploadLang, setUploadLang] = useState<"ar" | "en">("ar");
  const [dragOverUpload, setDragOverUpload] = useState<boolean>(false);
  const [uploadFeedback, setUploadFeedback] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  // Search, Recent Queries & KPI filters
  const [searchInput, setSearchInput] = useState<string>("");
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
    } catch {
      return [];
    }
  });
  const [activeVrpFilter, setActiveVrpFilter] = useState<string>("");
  const [activePaceFilter, setActivePaceFilter] = useState<string>("");
  const [entityCategory, setEntityCategory] = useState<EntityMonitorCategory>("all");
  const [entitySearch, setEntitySearch] = useState<string>("");
  const [selectedEntityCode, setSelectedEntityCode] = useState<string | null>(null);
  const [pinnedEntityCode, setPinnedEntityCode] = useState<string | null>(null);

  // Review Queue Composer state
  const [noteTitle, setNoteTitle] = useState<string>("");
  const [noteBody, setNoteBody] = useState<string>("");
  const [noteQuote, setNoteQuote] = useState<string>("");
  const [noteType, setNoteType] = useState<"note" | "highlight" | "bookmark" | "flag_error">("note");
  const [copiedQueueMd, setCopiedQueueMd] = useState<boolean>(false);

  // Origin-Aware Shortcuts Popover (DESIGN.md §7.7)
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [shortcutsAnchor, setShortcutsAnchor] = useState<AnchorRect | null>(null);

  const { data: docsData } = useQuery({
    queryKey: ["policy-docs"],
    queryFn: policyDocsApi.listDocuments,
  });

  const { data: taxonomy } = useQuery({
    queryKey: ["vision-taxonomy"],
    queryFn: policyDocsApi.getTaxonomy,
  });

  const { data: allKpisData } = useQuery({
    queryKey: ["vision-kpis", "", ""],
    queryFn: () => policyDocsApi.getKpis(),
  });

  const { data: kpisData } = useQuery({
    queryKey: ["vision-kpis", activeVrpFilter, activePaceFilter],
    queryFn: () =>
      policyDocsApi.getKpis({
        vrp: activeVrpFilter || undefined,
        pace_status: activePaceFilter || undefined,
      }),
  });

  const { data: pageDetail } = useQuery({
    queryKey: ["policy-page", activeDocSlug, pageNumber],
    queryFn: () => policyDocsApi.getPage(activeDocSlug, pageNumber),
    enabled: Boolean(activeDocSlug) && pdfPreviewOpen,
  });

  const { data: annotationsData } = useQuery({
    queryKey: ["policy-annotations"],
    queryFn: () => policyDocsApi.listAnnotations(),
  });

  const { data: vectorMapData, isLoading: vectorMapLoading } = useQuery({
    queryKey: ["vision-vector-map"],
    queryFn: policyDocsApi.getVectorMap,
    enabled: centerTab === "vrps",
  });

  const { data: entityIntelData, isLoading: entityIntelLoading } = useQuery({
    queryKey: ["vision-entity-intel", selectedEntityCode],
    queryFn: () => policyDocsApi.getEntityIntelligence(selectedEntityCode!),
    enabled: centerTab === "vrps" && Boolean(selectedEntityCode),
  });

  const searchMutation = useMutation({
    mutationFn: (arg: string | { query: string; docSlugs?: string[] }) => {
      const q = typeof arg === "string" ? arg : arg.query;
      const slugs = typeof arg === "string" ? scopedSlugs : (arg.docSlugs ?? scopedSlugs);
      return policyDocsApi.search({
        query: q,
        doc_slugs: slugs.length > 0 ? slugs : undefined,
        limit: 25,
      });
    },
    onSuccess: (res) => {
      setCenterTab("search");
      setViewMode("workbench");
      if (res.hits.length > 0) {
        setActiveHitIndex(0);
      } else {
        setActiveHitIndex(-1);
      }
    },
  });

  const pinSynthesisMutation = useMutation({
    mutationFn: (intel: EntityIntelligenceResponse) => {
      const firstHit = intel.evidence_hits[0];
      const topNeighbors = intel.vector_neighbors
        .slice(0, 3)
        .map((n) => `${n.code} (${Math.round(n.similarity * 100)}%)`)
        .join(", ");
      const bodyText = isAr
        ? `ملخص متجهي لـ ${intel.entity.name_ar} (${intel.entity.code}): ورد في ${intel.corpus_footprint.mention_pages} صفحة عبر ${intel.corpus_footprint.doc_count} وثيقة. أقرب الجهات دلالياً: ${topNeighbors}. المؤشرات الرئيسية: ${intel.entity.metrics_ar || intel.entity.role_ar}`
        : `Vectorized synthesis for ${intel.entity.name_en} (${intel.entity.code}): ${intel.corpus_footprint.mention_pages} pages across ${intel.corpus_footprint.doc_count} PDFs. Nearest semantic neighbors: ${topNeighbors}. Key metrics: ${intel.entity.metrics_en || intel.entity.role_en}`;
      return policyDocsApi.createAnnotation({
        document_slug: firstHit?.doc_slug ?? intel.entity.doc_slugs[0] ?? activeDocSlug,
        page_number: firstHit?.page_number ?? 1,
        annotation_type: "note",
        title: isAr
          ? `تحليل متجهي: ${intel.entity.name_ar} (${intel.entity.code})`
          : `Vectorized Brief: ${intel.entity.name_en} (${intel.entity.code})`,
        body: bodyText,
        quote: firstHit?.snippet || intel.entity.metrics_en || intel.entity.metrics_ar,
        kpi_code: intel.linked_kpis[0]?.code ?? null,
        tags: [intel.entity.code, intel.macro_bridge.engine_id, "vector-synthesis"],
        review_status: "to_review",
      });
    },
    onSuccess: (_res, intel) => {
      qc.invalidateQueries({ queryKey: ["policy-annotations"] });
      setPinnedEntityCode(intel.entity.code);
      window.setTimeout(() => setPinnedEntityCode(null), 3200);
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("category", uploadCategory);
      fd.append("language", uploadLang);
      fd.append("publisher", "Local Drop-In");
      return policyDocsApi.uploadDocument(fd);
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ["policy-docs"] });
      const newDoc = res.document;
      setScopedSlugs((prev) => (prev.includes(newDoc.slug) ? prev : [...prev, newDoc.slug]));
      setActiveDocSlug(newDoc.slug);
      setPageNumber(1);
      setPdfPreviewOpen(true);
      setUploadFeedback({
        kind: "ok",
        msg: isAr
          ? `تمت إضافة «${newDoc.title_ar}» (${newDoc.page_count} صفحة)`
          : `Ingested "${newDoc.title_en}" (${newDoc.page_count}p)`,
      });
      window.setTimeout(() => setUploadFeedback(null), 4500);
    },
    onError: (err: Error) => {
      setUploadFeedback({ kind: "err", msg: err.message });
      window.setTimeout(() => setUploadFeedback(null), 5000);
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: (override?: {
      type?: "note" | "highlight" | "bookmark" | "flag_error";
      title?: string;
      body?: string;
      quote?: string;
    }) =>
      policyDocsApi.createAnnotation({
        document_slug: activeDocSlug,
        page_number: pageNumber,
        annotation_type: override?.type ?? noteType,
        title:
          override?.title ??
          (noteTitle.trim() || (isAr ? `ملاحظة صفحة ${pageNumber}` : `Note p.${pageNumber}`)),
        body: override?.body ?? noteBody.trim(),
        quote: override?.quote ?? (noteQuote.trim() || undefined),
        kpi_code: selectedKpiCode,
        tags: [activeDocSlug],
        review_status: "to_review",
      }),
    onSuccess: () => {
      setNoteTitle("");
      setNoteBody("");
      setNoteQuote("");
      qc.invalidateQueries({ queryKey: ["policy-annotations"] });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "to_review" | "verified" | "flagged" }) =>
      policyDocsApi.updateAnnotationStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["policy-annotations"] }),
  });

  const deleteNoteMutation = useMutation({
    mutationFn: (id: string) => policyDocsApi.deleteAnnotation(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["policy-annotations"] }),
  });

  const documents = docsData?.documents ?? [];
  useEffect(() => {
    if (documents.length > 0 && !hasInitializedScope) {
      setScopedSlugs(documents.map((d) => d.slug));
      setHasInitializedScope(true);
    }
  }, [documents, hasInitializedScope]);

  const selectCategoryScope = useCallback(
    (cat: CategoryFilter) => {
      setActiveCategory(cat);
      if (cat === "all") {
        setScopedSlugs(documents.map((d) => d.slug));
      } else {
        setScopedSlugs(
          documents
            .filter((d) => (d.category ?? "vision_core") === cat)
            .map((d) => d.slug)
        );
        setOpenCategories((prev) => ({ ...prev, [cat]: true }));
      }
    },
    [documents]
  );

  const visibleSourceDocs = useMemo(() => {
    const q = sourceQuery.trim().toLowerCase();
    return documents.filter((d) => {
      if (activeCategory !== "all" && (d.category ?? "vision_core") !== activeCategory) return false;
      if (sourceLangFilter !== "all" && d.language !== sourceLangFilter) return false;
      if (!q) return true;
      return (
        d.title_en.toLowerCase().includes(q) ||
        d.title_ar.toLowerCase().includes(q) ||
        d.publisher.toLowerCase().includes(q) ||
        d.slug.toLowerCase().includes(q)
      );
    });
  }, [documents, activeCategory, sourceLangFilter, sourceQuery]);

  const groupedVisibleSources = useMemo(() => {
    const map: Record<DocCategory, typeof visibleSourceDocs> = {
      vision_core: [],
      vrp_reports: [],
      fiscal_monetary: [],
      gastat_real_data: [],
      markets_intl: [],
    };
    for (const d of visibleSourceDocs) {
      const cat = (d.category ?? "vision_core") as DocCategory;
      if (map[cat]) map[cat].push(d);
    }
    return map;
  }, [visibleSourceDocs]);

  const activeDoc = useMemo(
    () => documents.find((d) => d.slug === activeDocSlug) ?? documents[0] ?? null,
    [documents, activeDocSlug]
  );
  const totalIndexedPages = useMemo(
    () => documents.reduce((acc, d) => acc + d.page_count, 0),
    [documents]
  );

  const hasLanguagePair = Boolean(LANGUAGE_PAIRS[activeDocSlug]);
  const hasVintagePair = Boolean(VINTAGE_PAIRS[activeDocSlug]);

  const navigateToDocPage = useCallback((slug: string, page: number, openPreview = true) => {
    setActiveDocSlug(slug);
    setPageNumber(page);
    setLastPageByDoc((prev) => ({ ...prev, [slug]: page }));
    if (openPreview) {
      setPdfPreviewOpen(true);
    }
  }, []);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setPageNumber(nextPage);
      setLastPageByDoc((prev) => ({ ...prev, [activeDocSlug]: nextPage }));
    },
    [activeDocSlug]
  );

  const jumpToCitation = useCallback(
    (cit: DocCitation) => {
      setViewMode("workbench");
      navigateToDocPage(cit.doc_slug, cit.page, true);
      setActiveCitation(cit);
    },
    [navigateToDocPage]
  );

  const jumpToSearchHit = useCallback(
    (hit: PolicySearchHit, idx: number) => {
      setActiveHitIndex(idx);
      jumpToCitation({
        id: `hit-${hit.doc_slug}-${hit.page_number}-${hit.citation_id}`,
        doc_slug: hit.doc_slug,
        page: hit.page_number,
        rects: hit.bbox_norm,
        exact_quote: hit.snippet,
        kind: "search",
        vintage: hit.fiscal_year_label,
      });
    },
    [jumpToCitation]
  );

  const stepSearchHit = useCallback(
    (delta: number) => {
      const hits = searchMutation.data?.hits ?? [];
      if (hits.length === 0) return;
      const nextIdx = (activeHitIndex + delta + hits.length) % hits.length;
      jumpToSearchHit(hits[nextIdx], nextIdx);
    },
    [searchMutation.data?.hits, activeHitIndex, jumpToSearchHit]
  );

  const toggleLanguagePair = useCallback(() => {
    const nextSlug = LANGUAGE_PAIRS[activeDocSlug];
    if (!nextSlug) return;
    const savedPage = lastPageByDoc[nextSlug] ?? pageNumber;
    navigateToDocPage(nextSlug, savedPage, true);
  }, [activeDocSlug, lastPageByDoc, pageNumber, navigateToDocPage]);

  const toggleVintagePair = useCallback(() => {
    const nextSlug = VINTAGE_PAIRS[activeDocSlug];
    if (!nextSlug) return;
    const savedPage = lastPageByDoc[nextSlug] ?? 22;
    navigateToDocPage(nextSlug, savedPage, true);
  }, [activeDocSlug, lastPageByDoc, navigateToDocPage]);

  const handleSavePdfSelection = useCallback(
    (quote: string, mode: "highlight" | "note") => {
      if (mode === "highlight") {
        addNoteMutation.mutate({
          type: "highlight",
          title: quote.slice(0, 64) + (quote.length > 64 ? "…" : ""),
          body: quote,
          quote,
        });
        setCenterTab("notes");
      } else {
        setNoteType("note");
        setNoteQuote(quote);
        setNoteTitle(isAr ? `ملاحظة صفحة ${pageNumber}` : `Note p.${pageNumber}`);
        setNoteBody("");
        setCenterTab("notes");
      }
    },
    [addNoteMutation, isAr, pageNumber]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "d") {
        e.preventDefault();
        setPdfPreviewOpen((v) => !v);
      } else if (e.key === "s") {
        e.preventDefault();
        setLeftOpen((v) => !v);
      } else if (e.key === "[" && pdfPreviewOpen) {
        e.preventDefault();
        handlePageChange(Math.max(1, pageNumber - 1));
      } else if (e.key === "]" && pdfPreviewOpen) {
        e.preventDefault();
        handlePageChange(Math.min(activeDoc?.page_count ?? 999, pageNumber + 1));
      } else if (e.key === "n") {
        e.preventDefault();
        stepSearchHit(1);
      } else if (e.key === "p") {
        e.preventDefault();
        stepSearchHit(-1);
      } else if (e.key === "f" && pdfPreviewOpen) {
        e.preventDefault();
        setFitWidthTrigger((n) => n + 1);
      } else if (e.key === "m") {
        e.preventDefault();
        setViewMode((v) => (v === "workbench" ? "matrix" : "workbench"));
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsAnchor(null);
        setShortcutsOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeDoc?.page_count, handlePageChange, pageNumber, pdfPreviewOpen, stepSearchHit]);

  const toggleScopeSlug = (slug: string) => {
    setScopedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleFileUpload = (file: File | null | undefined) => {
    if (!file) return;
    uploadMutation.mutate(file);
  };

  const runSearch = (q?: string) => {
    const term = (q ?? searchInput).trim();
    if (!term) return;
    setSearchInput(term);
    setRecentSearches((prev) => {
      const next = [term, ...prev.filter((item) => item !== term)].slice(0, 6);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    searchMutation.mutate(term);
  };

  const clearRecentSearches = () => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // ignore
    }
  };

  const jumpToPaceStatus = (pace: string) => {
    setViewMode("workbench");
    setCenterTab("kpis");
    setActivePaceFilter((prev) => (prev === pace ? "" : pace));
  };

  const buildQueueMarkdown = () => {
    const items = annotationsData?.annotations ?? [];
    const lines = [
      `# Saudi Vision 2030 — Researcher Review Queue (${items.length} notes)`,
      "",
      ...items.flatMap((n) => [
        `## ${n.title || `Note p.${n.page_number}`} (${n.review_status})`,
        `- **Source:** \`${n.document_slug}\` · p.${n.page_number}${n.kpi_code ? ` · KPI \`${n.kpi_code}\`` : ""}`,
        ...(n.quote ? [`> ${n.quote}`] : []),
        "",
        n.body,
        "",
      ]),
    ];
    return lines.join("\n");
  };

  const copyQueueMarkdown = () => {
    void navigator.clipboard.writeText(buildQueueMarkdown());
    setCopiedQueueMd(true);
    window.setTimeout(() => setCopiedQueueMd(false), 1800);
  };

  const downloadQueueMarkdown = () => {
    const blob = new Blob([buildQueueMarkdown()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vision2030_review_queue.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const hitStepper =
    searchMutation.data && searchMutation.data.hits.length > 0 && activeHitIndex >= 0
      ? {
          current: activeHitIndex + 1,
          total: searchMutation.data.hits.length,
          onPrev: () => stepSearchHit(-1),
          onNext: () => stepSearchHit(1),
        }
      : null;

  const summarySource = allKpisData?.summary ?? kpisData?.summary;
  const totalKpis = summarySource?.total ?? 28;

  // RTL-aware panel icons
  const StartRailOpenIcon = isAr ? PanelRightOpen : PanelLeftOpen;
  const StartRailCloseIcon = isAr ? PanelRightClose : PanelLeftClose;
  const PreviewOpenIcon = isAr ? PanelLeftOpen : PanelRightOpen;

  return (
    <div className="space-y-3.5">
      {/* Hidden global file input so Quick Upload works even when Sources rail is collapsed */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          handleFileUpload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* SINGLE Deep Obsidian Focal Anchor: Clean Command Bar, RRF Search & Scope Filter */}
      <div className="q-obsidian-card p-4 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-q-azure/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-q-powder">
                <Landmark className="h-3 w-3" />
                {isAr
                  ? "مرصد رؤية 2030 // الاقتصاد السعودي 2027"
                  : "VISION 2030 // 2027 ECONOMIC OBSERVATORY"}
              </span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {isAr ? (
                  <>
                    <bdi dir="ltr">{documents.length}</bdi> وثيقة ·{" "}
                    <bdi dir="ltr">{totalIndexedPages.toLocaleString()}</bdi> صفحة ·{" "}
                    <bdi dir="ltr">{totalKpis}</bdi> مؤشر
                  </>
                ) : (
                  <bdi dir="ltr">
                    {documents.length} PDFs · {totalIndexedPages.toLocaleString()} pages · {totalKpis} KPIs
                  </bdi>
                )}
              </span>
            </div>
            <h1 className="mt-1 text-base font-semibold tracking-tight text-q-surface sm:text-lg">
              {isAr
                ? "مختبر دراسة وتحليل وثائق رؤية السعودية 2030 — الجانب الاقتصادي"
                : "Saudi Vision 2030 Economic Policy & Document Intelligence Workbench"}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Workbench vs. Thriving Economy Matrix Toggle */}
            <div className="flex items-center rounded-full border border-q-obsidianBorder bg-q-obsidianSurface p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode("workbench")}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition ${
                  viewMode === "workbench"
                    ? "bg-q-surface text-q-obsidian shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <FileSearch className="h-3.5 w-3.5" />
                {isAr ? "مختبر النتائج" : "Workbench"}
              </button>
              <button
                type="button"
                onClick={() => setViewMode("matrix")}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition ${
                  viewMode === "matrix"
                    ? "bg-q-surface text-q-obsidian shadow-sm"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                {isAr ? "المصفوفة" : "Matrix"}
              </button>
            </div>

            <button
              type="button"
              onClick={(e) => {
                setShortcutsAnchor(captureAnchorRect(e.currentTarget));
                setShortcutsOpen(true);
              }}
              className="flex items-center gap-1 rounded-full border border-q-obsidianBorder bg-q-obsidianSurface px-2.5 py-1.5 font-mono text-[11px] text-slate-300 transition hover:border-q-azure hover:text-q-powder"
              title={isAr ? "اختصارات لوحة المفاتيح (?)" : "Keyboard shortcuts (?)"}
            >
              <Keyboard className="h-3.5 w-3.5" />
              <span>?</span>
            </button>

            <button
              type="button"
              onClick={() => setMcpDrawerOpen(true)}
              className="flex items-center gap-1.5 rounded-full bg-q-azure px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-q-azureDeep"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isAr ? "مساعد MCP" : "MCP Copilot"}</span>
              <kbd dir="ltr" className="rounded bg-black/20 px-1 font-mono text-[10px]">
                ⌘J
              </kbd>
            </button>
          </div>
        </div>

        {/* Dedicated Full-Width Bilingual RRF Search Bar */}
        <div className="mt-3 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-q-azure" />
            <input
              ref={searchInputRef}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runSearch()}
              placeholder={
                isAr
                  ? `اضغط / للبحث الهجين عبر ${totalIndexedPages.toLocaleString()} صفحة (${scopedSlugs.length} وثيقة في النطاق)...`
                  : `Press / for bilingual RRF search across ${totalIndexedPages.toLocaleString()} pages (${scopedSlugs.length} scoped PDFs)...`
              }
              className="w-full rounded-xl border border-q-obsidianBorder bg-q-obsidianSurface py-2.5 pe-32 ps-10 text-xs text-q-surface placeholder:text-slate-400 focus:border-q-azure focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  searchInputRef.current?.focus();
                }}
                className="absolute end-24 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                title={isAr ? "مسح النص" : "Clear query"}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => runSearch()}
              disabled={searchMutation.isPending || !searchInput.trim()}
              className="absolute end-1.5 top-1/2 -translate-y-1/2 rounded-lg bg-q-azure px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-q-azureDeep disabled:opacity-45"
            >
              {searchMutation.isPending
                ? isAr
                  ? "يبحث..."
                  : "Searching..."
                : isAr
                  ? "بحث هجين"
                  : "RRF Search"}
            </button>
          </div>
        </div>

        {/* Clean Scope Chips Row + Clickable KPI Pace Jump Pills */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["all", ...DOC_CATEGORIES] as CategoryFilter[]).map((cat) => {
              const count =
                cat === "all"
                  ? documents.length
                  : documents.filter((d) => (d.category ?? "vision_core") === cat).length;
              if (cat !== "all" && count === 0) return null;
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => selectCategoryScope(cat)}
                  className={`flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium transition ${
                    active
                      ? "border-q-powder bg-q-powder font-semibold text-q-obsidian"
                      : "border-q-obsidianBorder bg-q-obsidianSurface/70 text-slate-300 hover:border-q-azure hover:text-q-powder"
                  }`}
                >
                  <span>{isAr ? CATEGORY_LABELS[cat].ar : CATEGORY_LABELS[cat].en}</span>
                  <span className="font-mono text-[9.5px] opacity-80 tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>

          {summarySource && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] tabular-nums">
              <button
                type="button"
                onClick={() => jumpToPaceStatus("surpassed")}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium transition ${
                  activePaceFilter === "surpassed" && centerTab === "kpis"
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-300"
                    : "border-q-obsidianBorder bg-q-obsidianSurface/60 text-emerald-400 hover:border-emerald-400/70"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <bdi dir="ltr">{summarySource.surpassed}</bdi>
                <span>{isAr ? "متجاوز" : "Surpassed"}</span>
              </button>
              <button
                type="button"
                onClick={() => jumpToPaceStatus("on_track")}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium transition ${
                  activePaceFilter === "on_track" && centerTab === "kpis"
                    ? "border-q-powder bg-q-azure/25 text-q-powder"
                    : "border-q-obsidianBorder bg-q-obsidianSurface/60 text-q-powder hover:border-q-azure"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-q-powder" />
                <bdi dir="ltr">{summarySource.ahead_of_pace + summarySource.on_track}</bdi>
                <span>{isAr ? "على المسار" : "On Track"}</span>
              </button>
              <button
                type="button"
                onClick={() => jumpToPaceStatus("behind_pace")}
                className={`flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium transition ${
                  activePaceFilter === "behind_pace" && centerTab === "kpis"
                    ? "border-amber-400 bg-amber-500/20 text-amber-300"
                    : "border-q-obsidianBorder bg-q-obsidianSurface/60 text-amber-400 hover:border-amber-400/70"
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                <bdi dir="ltr">{summarySource.behind_pace}</bdi>
                <span>{isAr ? "فجوة" : "Gap"}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* VIEW MODE 2: HEBBIA-STYLE THRIVING ECONOMY MATRIX */}
      {viewMode === "matrix" ? (
        <ThrivingEconomyMatrix
          kpis={kpisData?.kpis ?? []}
          isAr={isAr}
          onJumpCitation={jumpToCitation}
          onOpenTicker={(tk) => openInStudio(tk)}
        />
      ) : (
        /* VIEW MODE 1: RESULTS-FIRST WORKBENCH + COLLAPSIBLE SIDE DOCUMENT PREVIEW */
        <div className="flex h-[calc(100vh-230px)] min-h-[640px] gap-2">
          <div className="min-w-0 flex-1">
            <Group orientation="horizontal" className="h-full gap-0">
              {/* START RAIL: Scalable 30+ PDF Library, Outline & Taxonomy */}
              {leftOpen && (
                <>
                  <Panel defaultSize="23%" minSize="17%" maxSize="34%" id="vision-left-rail">
                    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-q-slate bg-q-surface">
                      <div className="flex items-center justify-between border-b border-q-slate bg-q-canvas/70 px-2.5 py-2">
                        <div className="flex gap-1">
                          {[
                            { k: "sources" as LeftTab, icon: Layers, ar: "المصادر", en: "Sources" },
                            { k: "outline" as LeftTab, icon: ListTree, ar: "الفهرس", en: "Outline" },
                            { k: "taxonomy" as LeftTab, icon: FolderTree, ar: "الهيكلة", en: "Taxonomy" },
                          ].map((t) => {
                            const Icon = t.icon;
                            return (
                              <button
                                key={t.k}
                                type="button"
                                onClick={() => setLeftTab(t.k)}
                                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                                  leftTab === t.k
                                    ? "bg-q-subtle font-semibold text-q-azureDeep"
                                    : "text-q-inkSecondary hover:bg-q-surface"
                                }`}
                              >
                                <Icon className="h-3 w-3" />
                                {isAr ? t.ar : t.en}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => setLeftOpen(false)}
                          className="rounded-lg p-1 text-q-inkMuted hover:bg-q-surface hover:text-q-obsidian"
                          title={isAr ? "طي مكتبة المصادر (s)" : "Collapse source library (s)"}
                        >
                          <StartRailCloseIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* TAB: SCALABLE 30+ PDF SOURCE LIBRARY + LOCAL DROP-IN */}
                      {leftTab === "sources" && (
                        <div className="flex min-h-0 flex-1 flex-col">
                          {/* Sticky Search-Within-Sources & Language Filter */}
                          <div className="space-y-2 border-b border-q-slate/80 bg-q-canvas/40 p-2.5">
                            <div className="relative">
                              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-q-inkMuted" />
                              <input
                                value={sourceQuery}
                                onChange={(e) => setSourceQuery(e.target.value)}
                                placeholder={
                                  isAr
                                    ? `تصفية ${documents.length} وثيقة...`
                                    : `Filter ${documents.length} PDFs...`
                                }
                                className="w-full rounded-lg border border-q-slate bg-q-surface py-1.5 pe-2 ps-8 text-[11px] text-q-obsidian placeholder:text-q-inkMuted focus:border-q-azure focus:outline-none"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1 rounded-lg border border-q-slate bg-q-surface p-0.5 text-[10px]">
                                {(["all", "ar", "en"] as LangFilter[]).map((lf) => (
                                  <button
                                    key={lf}
                                    type="button"
                                    onClick={() => setSourceLangFilter(lf)}
                                    className={`rounded-md px-2 py-0.5 font-mono font-semibold uppercase transition ${
                                      sourceLangFilter === lf
                                        ? "bg-q-azure text-white"
                                        : "text-q-inkSecondary hover:text-q-obsidian"
                                    }`}
                                  >
                                    {lf}
                                  </button>
                                ))}
                              </div>
                              <span className="font-mono text-[10px] text-q-inkMuted tabular-nums">
                                <bdi dir="ltr">
                                  {scopedSlugs.length}/{documents.length}
                                </bdi>
                              </span>
                              <button
                                type="button"
                                onClick={() => selectCategoryScope("all")}
                                className="font-mono text-[10px] font-semibold text-q-azure hover:underline"
                              >
                                {isAr ? "الكل" : "All"}
                              </button>
                            </div>
                          </div>

                          {/* Collapsible Category Accordions */}
                          <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
                            {DOC_CATEGORIES.map((cat) => {
                              const catDocs = groupedVisibleSources[cat];
                              if (catDocs.length === 0) return null;
                              const isExpanded =
                                Boolean(sourceQuery.trim()) ||
                                activeCategory === cat ||
                                openCategories[cat];
                              const scopedInCat = catDocs.filter((d) => scopedSlugs.includes(d.slug)).length;

                              return (
                                <div
                                  key={cat}
                                  className="overflow-hidden rounded-xl border border-q-slate/90 bg-q-canvas/55"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenCategories((prev) => ({ ...prev, [cat]: !prev[cat] }))
                                    }
                                    className="flex w-full items-center justify-between px-2.5 py-2 text-start transition hover:bg-q-subtle/60"
                                  >
                                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-q-obsidian">
                                      {isExpanded ? (
                                        <ChevronDown className="h-3.5 w-3.5 text-q-azure" />
                                      ) : (
                                        <ChevronRight className="h-3.5 w-3.5 text-q-inkMuted" />
                                      )}
                                      <span>{isAr ? CATEGORY_LABELS[cat].ar : CATEGORY_LABELS[cat].en}</span>
                                    </span>
                                    <span className="rounded-full bg-q-subtle px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-q-azureDeep tabular-nums">
                                      <bdi dir="ltr">
                                        {scopedInCat}/{catDocs.length}
                                      </bdi>
                                    </span>
                                  </button>

                                  {isExpanded && (
                                    <div className="space-y-1.5 border-t border-q-slate/60 p-2">
                                      {catDocs.map((doc) => {
                                        const checked = scopedSlugs.includes(doc.slug);
                                        const isActive = activeDocSlug === doc.slug && pdfPreviewOpen;
                                        return (
                                          <div
                                            key={doc.slug}
                                            className={`rounded-lg border p-2 transition ${
                                              isActive
                                                ? "border-q-azure bg-q-subtle/80"
                                                : "border-q-slate/60 bg-q-surface hover:border-q-powder"
                                            }`}
                                          >
                                            <div className="flex items-start gap-2">
                                              <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleScopeSlug(doc.slug)}
                                                className="mt-0.5 h-3.5 w-3.5 accent-q-azure"
                                              />
                                              <div className="min-w-0 flex-1">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    navigateToDocPage(
                                                      doc.slug,
                                                      lastPageByDoc[doc.slug] ?? doc.outline[0]?.page ?? 1,
                                                      true
                                                    )
                                                  }
                                                  className="line-clamp-2 text-start text-[11px] font-semibold leading-snug text-q-obsidian hover:text-q-azure"
                                                >
                                                  {isAr ? doc.title_ar : doc.title_en}
                                                </button>
                                                <div className="mt-1 flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] text-q-inkMuted tabular-nums">
                                                  <span className="rounded bg-q-canvas px-1 uppercase text-q-azureDeep">
                                                    {doc.language}
                                                  </span>
                                                  <bdi dir="ltr">{doc.page_count}p</bdi>
                                                  <bdi dir="ltr">{(doc.file_size_bytes / 1e6).toFixed(1)}MB</bdi>
                                                </div>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {/* Pinned Local PDF Drop-In Zone (for WAF-protected GASTAT / Tadawul / Monsha'at) */}
                          <div
                            onDragOver={(e) => {
                              e.preventDefault();
                              setDragOverUpload(true);
                            }}
                            onDragLeave={() => setDragOverUpload(false)}
                            onDrop={(e) => {
                              e.preventDefault();
                              setDragOverUpload(false);
                              handleFileUpload(e.dataTransfer.files?.[0]);
                            }}
                            className={`border-t border-q-slate p-2.5 transition ${
                              dragOverUpload ? "bg-q-subtle" : "bg-q-canvas/80"
                            }`}
                          >
                            <div className="mb-1.5 flex items-center justify-between gap-1">
                              <select
                                value={uploadCategory}
                                onChange={(e) => setUploadCategory(e.target.value as DocCategory)}
                                className="flex-1 rounded-md border border-q-slate bg-q-surface px-1.5 py-1 text-[10px] text-q-obsidian"
                                aria-label="Upload category"
                              >
                                {DOC_CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {isAr ? CATEGORY_LABELS[c].ar : CATEGORY_LABELS[c].en}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={uploadLang}
                                onChange={(e) => setUploadLang(e.target.value as "ar" | "en")}
                                className="rounded-md border border-q-slate bg-q-surface px-1.5 py-1 font-mono text-[10px] uppercase text-q-obsidian"
                                aria-label="Upload language"
                              >
                                <option value="ar">AR</option>
                                <option value="en">EN</option>
                              </select>
                            </div>
                            <button
                              type="button"
                              disabled={uploadMutation.isPending}
                              onClick={() => uploadInputRef.current?.click()}
                              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-q-azure/60 bg-q-surface px-2.5 py-2 text-[11px] font-semibold text-q-azureDeep transition hover:border-q-azure hover:bg-q-subtle disabled:opacity-50"
                            >
                              {uploadMutation.isPending ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <FileUp className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {uploadMutation.isPending
                                  ? isAr
                                    ? "جاري الفهرسة..."
                                    : "Indexing PDF..."
                                  : isAr
                                    ? "إسقاط PDF محلي (GASTAT / تداول)"
                                    : "Drop Local PDF (GASTAT / Tadawul)"}
                              </span>
                            </button>
                            {uploadFeedback && (
                              <p
                                className={`mt-1.5 text-center text-[10px] font-medium ${
                                  uploadFeedback.kind === "ok" ? "text-q-positive" : "text-q-negative"
                                }`}
                              >
                                {uploadFeedback.msg}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* TAB: ACTIVE DOCUMENT OUTLINE */}
                      {leftTab === "outline" && activeDoc && (
                        <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                          <div className="rounded-xl border border-q-slate bg-q-canvas/80 p-3">
                            <p className="font-mono text-[10px] uppercase text-q-azureDeep">
                              <bdi dir="ltr">
                                {activeDoc.fiscal_year_label} · {activeDoc.page_count}p
                              </bdi>
                            </p>
                            <p className="mt-1 text-xs font-semibold text-q-obsidian">
                              {isAr ? activeDoc.title_ar : activeDoc.title_en}
                            </p>
                            <p className="mt-1 font-mono text-[10px] text-q-inkMuted">
                              SHA-256: <bdi dir="ltr">{activeDoc.sha256_hash.slice(0, 12)}</bdi>
                            </p>
                          </div>

                          <p className="q-eyebrow px-1 pt-1">
                            {isAr ? "المحطات الاقتصادية في الوثيقة" : "Economic Sections & Landmarks"}
                          </p>
                          {activeDoc.outline.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-q-slate p-3 text-xs text-q-inkMuted">
                              {isAr
                                ? "لا يوجد فهرس مختصر مضاف لهذه الوثيقة — افتح المعاينة الجانبية للتصفح المباشر."
                                : "No curated landmarks yet — open side preview to browse directly."}
                            </p>
                          ) : (
                            activeDoc.outline.map((item) => {
                              const active = pageNumber === item.page && pdfPreviewOpen;
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => navigateToDocPage(activeDoc.slug, item.page, true)}
                                  className={`flex w-full items-start justify-between gap-2 rounded-xl border p-2.5 text-start transition ${
                                    active
                                      ? "border-q-azure bg-q-subtle/70 shadow-sm"
                                      : "border-q-slate/70 bg-q-canvas/60 hover:border-q-powder hover:bg-q-surface"
                                  }`}
                                >
                                  <div>
                                    <span className="inline-block rounded bg-q-subtle px-1.5 py-0.5 font-mono text-[9px] font-bold text-q-azureDeep">
                                      {item.tag}
                                    </span>
                                    <p className="mt-1 text-xs font-medium text-q-obsidian">
                                      {isAr ? item.title_ar : item.title_en}
                                    </p>
                                  </div>
                                  <span className="shrink-0 font-mono text-[10px] font-semibold text-q-inkMuted tabular-nums">
                                    <bdi dir="ltr">p.{item.page}</bdi>
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}

                      {/* TAB: THRIVING ECONOMY TAXONOMY */}
                      {leftTab === "taxonomy" && taxonomy && (
                        <div className="flex-1 space-y-3 overflow-y-auto p-3">
                          <div className="rounded-xl border border-q-powder bg-q-subtle/75 p-3">
                            <span className="font-mono text-[10px] font-bold text-q-azureDeep">
                              {taxonomy.code} // PILLAR
                            </span>
                            <h3 className="mt-0.5 text-xs font-semibold text-q-obsidian">
                              {isAr ? taxonomy.name_ar : taxonomy.name_en}
                            </h3>
                            <p className="mt-1 text-[11px] leading-relaxed text-q-inkSecondary">
                              {isAr ? taxonomy.description_ar : taxonomy.description_en}
                            </p>
                          </div>

                          {taxonomy.themes.map((theme) => (
                            <div key={theme.code} className="space-y-1.5">
                              <p className="px-1 font-mono text-[10px] font-semibold text-q-azureDeep">
                                {theme.code} · {isAr ? theme.name_ar : theme.name_en}
                              </p>
                              {theme.l2_objectives.map((obj) => (
                                <button
                                  key={obj.code}
                                  type="button"
                                  onClick={() => {
                                    navigateToDocPage(
                                      obj.default_citation.doc_slug,
                                      obj.default_citation.page,
                                      true
                                    );
                                    setCenterTab("kpis");
                                  }}
                                  className="w-full rounded-xl border border-q-slate bg-q-canvas/70 p-2.5 text-start transition hover:border-q-azure hover:bg-q-surface"
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="font-mono text-[10px] font-bold text-q-obsidian">
                                      L2 {obj.code}
                                    </span>
                                    <span className="font-mono text-[10px] text-q-azure">
                                      <bdi dir="ltr">p.{obj.default_citation.page}</bdi>
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs font-medium text-q-obsidian">
                                    {isAr ? obj.name_ar : obj.name_en}
                                  </p>
                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    {obj.vrps.map((v) => (
                                      <span
                                        key={v}
                                        className="rounded bg-q-subtle px-1.5 py-0.5 font-mono text-[9px] text-q-azureDeep"
                                      >
                                        {v}
                                      </span>
                                    ))}
                                  </div>
                                </button>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Panel>

                  <Separator className="mx-1.5 w-1.5 rounded-full bg-q-slate/60" />
                </>
              )}

              {/* PRIMARY CENTER CANVAS: Results-First KPIs, Search Hits, VRPs/Authorities, Review Queue */}
              <Panel
                defaultSize={pdfPreviewOpen ? (leftOpen ? "38%" : "56%") : leftOpen ? "77%" : "100%"}
                minSize="30%"
                id="vision-results-stage"
              >
                <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-q-slate bg-q-surface">
                  {/* Crisp, Non-Stretched Results-First Sub-Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-q-slate bg-q-canvas/70 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {!leftOpen && (
                        <div className="flex items-center gap-1.5 border-e border-q-slate/80 pe-2">
                          <button
                            type="button"
                            onClick={() => setLeftOpen(true)}
                            className="flex items-center gap-1.5 rounded-lg border border-q-slate bg-q-surface px-2.5 py-1.5 text-[11px] font-semibold text-q-obsidian transition hover:border-q-azure hover:text-q-azureDeep"
                            title={isAr ? "فتح مكتبة المصادر (s)" : "Open source library (s)"}
                          >
                            <StartRailOpenIcon className="h-3.5 w-3.5 text-q-azure" />
                            <span>{isAr ? "المصادر" : "Sources"}</span>
                            <span className="rounded-full bg-q-subtle px-1.5 font-mono text-[9.5px] font-bold text-q-azureDeep tabular-nums">
                              {documents.length}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => uploadInputRef.current?.click()}
                            disabled={uploadMutation.isPending}
                            className="flex items-center gap-1 rounded-lg border border-dashed border-q-azure/60 bg-q-surface px-2 py-1.5 text-[11px] font-semibold text-q-azureDeep transition hover:border-q-azure hover:bg-q-subtle disabled:opacity-50"
                            title={isAr ? "رفع ملف PDF محلي (GASTAT / تداول)" : "Drop local PDF (GASTAT / Tadawul)"}
                          >
                            {uploadMutation.isPending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <FileUp className="h-3.5 w-3.5" />
                            )}
                            <span className="hidden md:inline">{isAr ? "رفع PDF" : "Upload PDF"}</span>
                          </button>
                        </div>
                      )}

                      {/* Compact Segmented Workspace Tabs */}
                      <div className="inline-flex items-center gap-1 rounded-xl border border-q-slate/80 bg-q-surface p-0.5">
                        {[
                          { k: "kpis" as CenterTab, icon: TrendingUp, ar: "المؤشرات", en: "KPIs", count: kpisData?.kpis.length },
                          { k: "search" as CenterTab, icon: FileSearch, ar: "البحث", en: "Search", count: searchMutation.data?.hits.length },
                          {
                            k: "vrps" as CenterTab,
                            icon: Landmark,
                            ar: "البرامج والجهات",
                            en: "VRPs & Authorities",
                            count: (taxonomy?.vrps.length ?? 0) + (taxonomy?.macro_authorities?.length ?? 0),
                          },
                          { k: "notes" as CenterTab, icon: BookMarked, ar: "المراجعة", en: "Queue", count: annotationsData?.count },
                        ].map((t) => {
                          const Icon = t.icon;
                          const active = centerTab === t.k;
                          return (
                            <button
                              key={t.k}
                              type="button"
                              onClick={() => setCenterTab(t.k)}
                              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11.5px] font-semibold transition ${
                                active
                                  ? "bg-q-subtle text-q-azureDeep shadow-xs ring-1 ring-q-powder"
                                  : "text-q-inkSecondary hover:bg-q-canvas hover:text-q-obsidian"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0" />
                              <span className="whitespace-nowrap">{isAr ? t.ar : t.en}</span>
                              {typeof t.count === "number" && (
                                <span
                                  className={`rounded-full px-1.5 font-mono text-[9.5px] tabular-nums ${
                                    active ? "bg-q-azure text-white" : "bg-q-canvas text-q-inkSecondary"
                                  }`}
                                >
                                  {t.count}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Active Document Orientation Chip (opens side preview in 1 click) */}
                    {activeDoc && !pdfPreviewOpen && (
                      <button
                        type="button"
                        onClick={() => setPdfPreviewOpen(true)}
                        className="hidden max-w-[280px] items-center gap-1.5 rounded-lg border border-q-slate bg-q-surface px-2.5 py-1.5 text-[11px] text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle lg:flex"
                        title={isAr ? "فتح معاينة الوثيقة النشطة (d)" : "Open active document preview (d)"}
                      >
                        <FileText className="h-3.5 w-3.5 shrink-0 text-q-azure" />
                        <span className="truncate font-medium">
                          {isAr ? activeDoc.title_ar : activeDoc.title_en}
                        </span>
                        <span className="shrink-0 rounded bg-q-subtle px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-q-azureDeep tabular-nums">
                          {isAr ? `ص ${pageNumber}` : `p.${pageNumber}`}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex-1 space-y-3.5 overflow-y-auto p-3.5">
                    {/* TAB 1: 2027 REAL-DATA PROGRESS TELEMETRY + RESPONSIVE KPI GRID */}
                    {centerTab === "kpis" && (
                      <>
                        {/* Clickable 2027 Progress Telemetry Bar */}
                        {summarySource && summarySource.total > 0 && (
                          <div className="rounded-xl border border-q-slate bg-q-canvas/75 p-3">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-q-obsidian">
                                {isAr
                                  ? "نبض التقدم الفعلي نحو 2030 (بيانات 2025–2027) — اضغط للتصفية"
                                  : "2027 Real-Data Progress Pulse — Click any status to filter"}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Filter className="h-3 w-3 text-q-inkMuted" />
                                <select
                                  value={activeVrpFilter}
                                  onChange={(e) => setActiveVrpFilter(e.target.value)}
                                  className="rounded-lg border border-q-slate bg-q-surface px-2 py-0.5 text-[11px] text-q-obsidian"
                                >
                                  <option value="">{isAr ? "كل البرامج" : "All VRPs"}</option>
                                  {["FSDP", "NIDLP", "PIF", "NTP", "NIS", "NIndS"].map((v) => (
                                    <option key={v} value={v}>
                                      {v}
                                    </option>
                                  ))}
                                </select>
                                {(activePaceFilter || activeVrpFilter) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActivePaceFilter("");
                                      setActiveVrpFilter("");
                                    }}
                                    className="rounded-lg bg-q-subtle px-2 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep hover:bg-q-powder/60"
                                  >
                                    {isAr ? "إعادة ضبط" : "Reset"}
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-q-slate/40">
                              {[
                                { k: "surpassed", n: summarySource.surpassed, cls: "bg-emerald-500" },
                                { k: "ahead_of_pace", n: summarySource.ahead_of_pace, cls: "bg-q-azure" },
                                { k: "on_track", n: summarySource.on_track, cls: "bg-sky-400" },
                                { k: "behind_pace", n: summarySource.behind_pace, cls: "bg-amber-500" },
                              ].map((seg) =>
                                seg.n > 0 ? (
                                  <button
                                    key={seg.k}
                                    type="button"
                                    onClick={() =>
                                      setActivePaceFilter((prev) => (prev === seg.k ? "" : seg.k))
                                    }
                                    style={{ width: `${(seg.n / summarySource.total) * 100}%` }}
                                    className={`${seg.cls} h-full transition-opacity ${
                                      activePaceFilter && activePaceFilter !== seg.k
                                        ? "opacity-25"
                                        : "opacity-100 hover:opacity-85"
                                    }`}
                                    title={`${seg.k}: ${seg.n}`}
                                  />
                                ) : null
                              )}
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px]">
                              {[
                                { k: "surpassed", n: summarySource.surpassed, dot: "bg-emerald-500", ar: "متجاوز", en: "Surpassed" },
                                { k: "ahead_of_pace", n: summarySource.ahead_of_pace, dot: "bg-q-azure", ar: "متقدم", en: "Ahead" },
                                { k: "on_track", n: summarySource.on_track, dot: "bg-sky-400", ar: "على المسار", en: "On Track" },
                                { k: "behind_pace", n: summarySource.behind_pace, dot: "bg-amber-500", ar: "فجوة وتيرة", en: "Behind Pace" },
                              ].map((chip) => {
                                const selected = activePaceFilter === chip.k;
                                return (
                                  <button
                                    key={chip.k}
                                    type="button"
                                    onClick={() =>
                                      setActivePaceFilter((prev) => (prev === chip.k ? "" : chip.k))
                                    }
                                    className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-medium transition ${
                                      selected
                                        ? "border-q-azure bg-q-subtle font-semibold text-q-obsidian"
                                        : "border-q-slate/70 bg-q-surface text-q-inkSecondary hover:border-q-powder"
                                    }`}
                                  >
                                    <span className={`h-2 w-2 rounded-full ${chip.dot}`} />
                                    <span>{isAr ? chip.ar : chip.en}</span>
                                    <span className="font-mono font-bold text-q-obsidian tabular-nums">
                                      {chip.n}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div
                          className={`grid gap-3 ${
                            pdfPreviewOpen
                              ? "grid-cols-1"
                              : "grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3"
                          }`}
                        >
                          {(kpisData?.kpis ?? []).map((kpi: VisionKpi) => (
                            <KpiBulletCard
                              key={kpi.code}
                              kpi={kpi}
                              isAr={isAr}
                              isActive={selectedKpiCode === kpi.code}
                              onSelectKpi={(k) => setSelectedKpiCode(k.code)}
                              onJumpCitation={jumpToCitation}
                              onOpenTicker={(tk) => openInStudio(tk)}
                            />
                          ))}
                        </div>
                      </>
                    )}

                    {/* TAB 2: HYBRID RRF SEARCH LAUNCHPAD & HITS */}
                    {centerTab === "search" && (
                      <>
                        {!searchMutation.data ? (
                          <div className="space-y-4">
                            {/* Scope & Launchpad Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-q-slate bg-q-canvas/80 px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-q-subtle text-q-azure">
                                  <Search className="h-4 w-4" />
                                </div>
                                <div>
                                  <h3 className="text-xs font-semibold text-q-obsidian">
                                    {isAr
                                      ? "منطلق البحث الهجين في وثائق الرؤية والاقتصاد (2016–2027)"
                                      : "Bilingual RRF Research Launchpad (2016–2027 Corpus)"}
                                  </h3>
                                  <p className="text-[11px] text-q-inkSecondary">
                                    {isAr
                                      ? `النطاق النشط: ${scopedSlugs.length} من ${documents.length} وثيقة (${totalIndexedPages.toLocaleString()} صفحة مفهرسة) — اختر محوراً للبحث الفوري أو اضغط /`
                                      : `Active scope: ${scopedSlugs.length}/${documents.length} PDFs (${totalIndexedPages.toLocaleString()} indexed pages) — pick a theme or press /`}
                                  </p>
                                </div>
                              </div>
                              {activeCategory !== "all" && (
                                <button
                                  type="button"
                                  onClick={() => selectCategoryScope("all")}
                                  className="rounded-lg bg-q-subtle px-2.5 py-1 text-[11px] font-semibold text-q-azureDeep hover:bg-q-powder/70"
                                >
                                  {isAr ? "توسيع لكل المصادر (30)" : "Reset to All 30 PDFs"}
                                </button>
                              )}
                            </div>

                            {/* Recent Searches Strip */}
                            {recentSearches.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="flex items-center gap-1 text-[11px] font-semibold text-q-inkMuted">
                                  <Clock className="h-3 w-3" />
                                  {isAr ? "عمليات بحث سابقة:" : "Recent:"}
                                </span>
                                {recentSearches.map((term) => (
                                  <button
                                    key={term}
                                    type="button"
                                    onClick={() => runSearch(term)}
                                    className="rounded-full border border-q-slate bg-q-canvas px-2.5 py-1 text-[11px] font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle hover:text-q-azureDeep"
                                  >
                                    {term}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={clearRecentSearches}
                                  className="ms-1 text-[10.5px] text-q-inkMuted hover:text-q-negative"
                                >
                                  {isAr ? "مسح" : "Clear"}
                                </button>
                              </div>
                            )}

                            {/* 6 Thematic 1-Click Research Prompt Cards */}
                            <div
                              className={`grid gap-3 ${
                                pdfPreviewOpen
                                  ? "grid-cols-1"
                                  : "grid-cols-1 md:grid-cols-2 2xl:grid-cols-3"
                              }`}
                            >
                              {RESEARCH_PROMPTS.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => runSearch(isAr ? item.query_ar : item.query_en)}
                                  className="group flex flex-col justify-between rounded-xl border border-q-slate bg-q-canvas/70 p-3.5 text-start transition hover:border-q-azure hover:bg-q-subtle/60 hover:shadow-xs"
                                >
                                  <div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="rounded-md bg-q-subtle px-2 py-0.5 font-mono text-[9.5px] font-bold text-q-azureDeep">
                                        {isAr ? item.tag_ar : item.tag_en}
                                      </span>
                                      <ArrowUpRight className="h-3.5 w-3.5 text-q-inkMuted transition group-hover:text-q-azure" />
                                    </div>
                                    <h4 className="mt-2 text-xs font-semibold text-q-obsidian group-hover:text-q-azureDeep">
                                      {isAr ? item.title_ar : item.title_en}
                                    </h4>
                                    <p className="mt-1 text-[11px] leading-relaxed text-q-inkSecondary">
                                      {isAr ? item.desc_ar : item.desc_en}
                                    </p>
                                  </div>
                                  <div className="mt-2.5 flex items-center gap-1.5 border-t border-q-slate/60 pt-2 text-[10.5px] font-medium text-q-azure">
                                    <Search className="h-3 w-3 shrink-0" />
                                    <span className="truncate">
                                      {isAr ? item.query_ar : item.query_en}
                                    </span>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-q-powder/70 bg-q-subtle px-3 py-2 text-[11px]">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-q-obsidian">
                                  {isAr
                                    ? `${searchMutation.data.total_hits} نتيجة لـ «${searchMutation.data.query}»`
                                    : `${searchMutation.data.total_hits} hits for "${searchMutation.data.query}"`}
                                </span>
                                <span className="rounded-full bg-q-surface px-2 py-0.5 font-mono text-[10px] text-q-azureDeep">
                                  <bdi dir="ltr">RRF k=60 · n/p</bdi>
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  searchMutation.reset();
                                  setActiveHitIndex(-1);
                                }}
                                className="flex items-center gap-1 rounded-lg bg-q-surface px-2 py-0.5 text-[10.5px] font-semibold text-q-inkSecondary transition hover:text-q-obsidian"
                              >
                                <X className="h-3 w-3" />
                                <span>{isAr ? "عودة لمنطلق البحث" : "Back to Launchpad"}</span>
                              </button>
                            </div>

                            {searchMutation.data.hits.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-q-slate p-8 text-center text-xs text-q-inkSecondary">
                                {isAr
                                  ? "لا توجد نتائج مطابقة ضمن النطاق الحالي — جرّب توسيع النطاق لكل المصادر (30) أو استخدام مرادف آخر."
                                  : "No matches in current scope — try resetting to all 30 PDFs or a broader economic term."}
                              </div>
                            ) : (
                              <div
                                className={`grid gap-3 ${
                                  pdfPreviewOpen ? "grid-cols-1" : "grid-cols-1 xl:grid-cols-2"
                                }`}
                              >
                                {searchMutation.data.hits.map((hit, idx) => {
                                  const isCurrent = idx === activeHitIndex;
                                  return (
                                    <button
                                      key={`${hit.doc_slug}-${hit.page_number}-${hit.citation_id}`}
                                      type="button"
                                      onClick={() => jumpToSearchHit(hit, idx)}
                                      className={`group w-full rounded-xl border p-3.5 text-start transition ${
                                        isCurrent
                                          ? "border-q-azure bg-q-subtle/75 ring-1 ring-q-azure/30"
                                          : "border-q-slate bg-q-canvas/70 hover:border-q-azure hover:bg-q-subtle/50"
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="rounded bg-q-obsidian px-1.5 py-0.5 font-mono text-[10px] font-bold text-q-powder">
                                          <bdi dir="ltr">
                                            [{hit.citation_id}] p.{hit.page_number}
                                          </bdi>
                                        </span>
                                        <span className="font-mono text-[10px] text-q-inkMuted tabular-nums">
                                          <bdi dir="ltr">
                                            {hit.fiscal_year_label} · {hit.rrf_score.toFixed(4)}
                                          </bdi>
                                        </span>
                                      </div>
                                      <p className="mt-1.5 text-[11.5px] font-semibold text-q-obsidian">
                                        {isAr ? hit.doc_title_ar : hit.doc_title_en}
                                      </p>
                                      <p className="mt-1 text-xs leading-relaxed text-q-inkSecondary">
                                        {highlightSnippet(hit.snippet, searchMutation.data.query)}
                                      </p>
                                      <div className="mt-2 flex items-center justify-end text-[10.5px] font-semibold text-q-azure opacity-80 transition group-hover:opacity-100">
                                        <span>
                                          {isAr ? "فتح الصفحة في المعاينة ←" : "Open page in preview →"}
                                        </span>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        )}
                      </>
                    )}

                    {/* TAB 3: 48-ENTITY VISION 2030 & ECONOMIC MONITORING HUB */}
                    {centerTab === "vrps" && taxonomy && (() => {
                      const kpiVrpSet = new Set((allKpisData?.kpis ?? []).map((k) => k.vrp_code));
                      const docSlugSet = new Set(documents.map((d) => d.slug));
                      const normQ = entitySearch.trim().toLowerCase();

                      type UnifiedEntity = {
                        code: string;
                        bucket: Exclude<EntityMonitorCategory, "all">;
                        phase3Status?: string;
                        nameAr: string;
                        nameEn: string;
                        roleAr?: string;
                        roleEn?: string;
                        cadenceAr?: string;
                        cadenceEn?: string;
                        metricsAr?: string;
                        metricsEn?: string;
                        directL3?: number;
                        indirectL3?: number;
                        docSlugs: string[];
                        tasiTickers: string[];
                        hasKpis: boolean;
                      };

                      const allEntities: UnifiedEntity[] = [
                        ...taxonomy.vrps.map((v) => ({
                          code: v.code,
                          bucket: (v.entity_type === "national_strategy" ? "national_strategy" : "vrp") as Exclude<EntityMonitorCategory, "all">,
                          phase3Status: v.phase3_status,
                          nameAr: v.name_ar,
                          nameEn: v.name_en,
                          cadenceAr: v.report_cadence_ar,
                          cadenceEn: v.report_cadence_en,
                          metricsAr: v.key_metrics_ar,
                          metricsEn: v.key_metrics_en,
                          directL3: v.direct_l3,
                          indirectL3: v.indirect_l3,
                          docSlugs: v.doc_slugs ?? [],
                          tasiTickers: v.tasi_tickers,
                          hasKpis: kpiVrpSet.has(v.code),
                        })),
                        ...(taxonomy.macro_authorities ?? []).map((a) => ({
                          code: a.code,
                          bucket: (
                            a.entity_type === "development_fund"
                              ? "development_fund"
                              : a.entity_type === "intl_monitor"
                                ? "intl_monitor"
                                : "authority"
                          ) as Exclude<EntityMonitorCategory, "all">,
                          nameAr: a.name_ar,
                          nameEn: a.name_en,
                          roleAr: a.role_ar,
                          roleEn: a.role_en,
                          cadenceAr: a.report_cadence_ar,
                          cadenceEn: a.report_cadence_en,
                          metricsAr: a.key_metrics_ar,
                          metricsEn: a.key_metrics_en,
                          docSlugs: a.doc_slugs ?? [],
                          tasiTickers: a.tasi_tickers,
                          hasKpis: false,
                        })),
                      ];

                      const categoryDefs: Array<{
                        key: EntityMonitorCategory;
                        ar: string;
                        en: string;
                        count: number;
                      }> = [
                        { key: "all", ar: "الكل", en: "All", count: allEntities.length },
                        {
                          key: "vrp",
                          ar: "برامج الرؤية",
                          en: "VRPs",
                          count: allEntities.filter((e) => e.bucket === "vrp").length,
                        },
                        {
                          key: "national_strategy",
                          ar: "الاستراتيجيات الوطنية",
                          en: "Strategies",
                          count: allEntities.filter((e) => e.bucket === "national_strategy").length,
                        },
                        {
                          key: "authority",
                          ar: "الجهات والهيئات",
                          en: "Authorities",
                          count: allEntities.filter((e) => e.bucket === "authority").length,
                        },
                        {
                          key: "development_fund",
                          ar: "الصناديق التنموية",
                          en: "Dev Funds",
                          count: allEntities.filter((e) => e.bucket === "development_fund").length,
                        },
                        {
                          key: "intl_monitor",
                          ar: "المراقبون الدوليون",
                          en: "Intl Monitors",
                          count: allEntities.filter((e) => e.bucket === "intl_monitor").length,
                        },
                      ];

                      const filteredEntities = allEntities.filter((e) => {
                        if (entityCategory !== "all" && e.bucket !== entityCategory) return false;
                        if (!normQ) return true;
                        return (
                          e.code.toLowerCase().includes(normQ) ||
                          e.nameAr.toLowerCase().includes(normQ) ||
                          e.nameEn.toLowerCase().includes(normQ) ||
                          (e.roleAr?.toLowerCase().includes(normQ) ?? false) ||
                          (e.roleEn?.toLowerCase().includes(normQ) ?? false) ||
                          (e.metricsAr?.toLowerCase().includes(normQ) ?? false) ||
                          (e.metricsEn?.toLowerCase().includes(normQ) ?? false) ||
                          e.tasiTickers.some((tk) => tk.toLowerCase().includes(normQ))
                        );
                      });

                      const bucketBadgeCls: Record<Exclude<EntityMonitorCategory, "all">, string> = {
                        vrp: "bg-q-subtle text-q-azureDeep",
                        national_strategy: "bg-q-azure/15 text-q-azureDeep",
                        authority: "bg-q-obsidian text-q-powder",
                        development_fund: "bg-emerald-500/15 text-emerald-700",
                        intl_monitor: "bg-sky-500/15 text-sky-800",
                      };

                      const bucketCardCls: Record<Exclude<EntityMonitorCategory, "all">, string> = {
                        vrp: "border-q-slate bg-q-canvas/75",
                        national_strategy: "border-q-powder/80 bg-q-canvas/85",
                        authority: "border-q-powder/70 bg-q-subtle/35",
                        development_fund: "border-emerald-200/80 bg-emerald-50/35",
                        intl_monitor: "border-sky-200/80 bg-sky-50/35",
                      };

                      return (
                        <div className="space-y-3.5">
                          {/* Phase 3 Strategic Context + Filter Bar */}
                          <div className="space-y-2.5 rounded-xl border border-q-slate bg-q-canvas/80 p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-semibold text-q-obsidian">
                                  {isAr
                                    ? `رادار مراقبة البرامج والجهات الاقتصادية (${allEntities.length} جهة وبرنامجاً)`
                                    : `Vision 2030 & Economic Entity Monitoring Radar (${allEntities.length} entities)`}
                                </p>
                                <p className="mt-0.5 text-[10.5px] leading-relaxed text-q-inkSecondary">
                                  {isAr ? taxonomy.phase3_note_ar : taxonomy.phase3_note_en}
                                </p>
                              </div>
                              <div className="relative w-full sm:w-64">
                                <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-q-inkMuted" />
                                <input
                                  value={entitySearch}
                                  onChange={(e) => setEntitySearch(e.target.value)}
                                  placeholder={
                                    isAr
                                      ? `تصفية ${allEntities.length} جهة أو رمز تاسي...`
                                      : `Filter ${allEntities.length} entities or ticker...`
                                  }
                                  className="w-full rounded-lg border border-q-slate bg-q-surface py-1.5 pe-7 ps-8 text-[11px] text-q-obsidian placeholder:text-q-inkMuted focus:border-q-azure focus:outline-none"
                                />
                                {entitySearch && (
                                  <button
                                    type="button"
                                    onClick={() => setEntitySearch("")}
                                    className="absolute end-2 top-1/2 -translate-y-1/2 text-q-inkMuted hover:text-q-obsidian"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {categoryDefs.map((cat) => {
                                const active = entityCategory === cat.key;
                                return (
                                  <button
                                    key={cat.key}
                                    type="button"
                                    onClick={() => setEntityCategory(cat.key)}
                                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition ${
                                      active
                                        ? "border-q-azure bg-q-azure text-white shadow-xs"
                                        : "border-q-slate bg-q-surface text-q-inkSecondary hover:border-q-azure hover:text-q-obsidian"
                                    }`}
                                  >
                                    <span>{isAr ? cat.ar : cat.en}</span>
                                    <span
                                      className={`rounded-full px-1.5 font-mono text-[9.5px] tabular-nums ${
                                        active ? "bg-white/20 text-white" : "bg-q-canvas text-q-inkSecondary"
                                      }`}
                                    >
                                      {cat.count}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Interactive 2D Vector Constellation + Inline Entity Intelligence Workbench */}
                          <EntityIntelligenceView
                            vectorMap={vectorMapData}
                            vectorMapLoading={vectorMapLoading}
                            selectedCode={selectedEntityCode}
                            entityIntel={entityIntelData}
                            entityIntelLoading={entityIntelLoading}
                            visibleCodes={new Set(filteredEntities.map((e) => e.code))}
                            isAr={isAr}
                            pdfPreviewOpen={pdfPreviewOpen}
                            onSelectEntity={(code) => setSelectedEntityCode(code)}
                            onJumpCitation={jumpToCitation}
                            onScopedSearch={(q, slugs) => {
                              if (slugs.length > 0) {
                                setScopedSlugs(slugs);
                                setActiveCategory("all");
                              }
                              setSearchInput(q);
                              searchMutation.mutate({ query: q, docSlugs: slugs });
                            }}
                            onOpenTicker={(tk) => openInStudio(tk)}
                            onOpenMacroSimulator={(intel) => {
                              const targetTab = MACRO_ENGINE_TO_TAB[intel.macro_bridge.engine_id] ?? "dossiers";
                              openInMacroSimulator(targetTab, {
                                entityCode: intel.entity.code,
                                entityNameAr: intel.entity.name_ar,
                                entityNameEn: intel.entity.name_en,
                                rationaleAr: intel.macro_bridge.rationale_ar,
                                rationaleEn: intel.macro_bridge.rationale_en,
                                engineId: intel.macro_bridge.engine_id,
                              });
                            }}
                            onPinSynthesis={(intel) => pinSynthesisMutation.mutate(intel)}
                            pinPending={pinSynthesisMutation.isPending}
                            pinSuccess={Boolean(selectedEntityCode && pinnedEntityCode === selectedEntityCode)}
                          />

                          {filteredEntities.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-q-slate p-8 text-center text-xs text-q-inkSecondary">
                              {isAr
                                ? "لا توجد جهة أو برنامج مطابق للتصفية الحالية."
                                : "No monitored entity matches the current filter."}
                            </div>
                          ) : (
                            <div
                              className={`grid gap-3 ${
                                pdfPreviewOpen
                                  ? "grid-cols-1"
                                  : "grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3"
                              }`}
                            >
                              {filteredEntities.map((item) => {
                                const firstDocSlug = item.docSlugs.find((s) => docSlugSet.has(s));
                                const isSelected = selectedEntityCode === item.code;
                                const vecNode = vectorMapData?.nodes.find((n) => n.code === item.code);
                                return (
                                  <div
                                    key={`${item.bucket}-${item.code}`}
                                    onClick={() =>
                                      setSelectedEntityCode((prev) =>
                                        prev === item.code ? null : item.code
                                      )
                                    }
                                    className={`flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition ${bucketCardCls[item.bucket]} ${
                                      isSelected
                                        ? "border-q-azure ring-2 ring-q-azure/35 shadow-sm"
                                        : "hover:border-q-azure/70 hover:shadow-xs"
                                    }`}
                                  >
                                    <div>
                                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          <span
                                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${bucketBadgeCls[item.bucket]}`}
                                          >
                                            <bdi dir="ltr">{item.code}</bdi>
                                          </span>
                                          {item.phase3Status === "completed" && (
                                            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9.5px] font-semibold text-emerald-700">
                                              {isAr ? "مكتمل 2025" : "Completed 2025"}
                                            </span>
                                          )}
                                          {vecNode && vecNode.mention_pages > 0 && (
                                            <span className="rounded-full bg-q-surface px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-q-azureDeep tabular-nums">
                                              <bdi dir="ltr">
                                                {vecNode.mention_pages}p · {vecNode.doc_count}d
                                              </bdi>
                                            </span>
                                          )}
                                        </div>
                                        {(item.cadenceAr || item.cadenceEn) && (
                                          <span className="rounded-full border border-q-slate/80 bg-q-surface px-2 py-0.5 text-[9.5px] font-medium text-q-inkMuted">
                                            {isAr ? item.cadenceAr : item.cadenceEn}
                                          </span>
                                        )}
                                      </div>

                                      <h4 className="mt-2 text-xs font-semibold leading-snug text-q-obsidian">
                                        {isAr ? item.nameAr : item.nameEn}
                                      </h4>

                                      {(item.roleAr || item.roleEn) && (
                                        <p className="mt-1 text-[11px] leading-relaxed text-q-inkSecondary">
                                          {isAr ? item.roleAr : item.roleEn}
                                        </p>
                                      )}

                                      {(item.metricsAr || item.metricsEn) && (
                                        <div className="mt-2 rounded-lg border border-q-slate/70 bg-q-surface/90 px-2.5 py-1.5 text-[10.5px] font-medium leading-relaxed text-q-obsidian tabular-nums">
                                          {isAr ? item.metricsAr : item.metricsEn}
                                        </div>
                                      )}
                                    </div>

                                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-q-slate/60 pt-2.5">
                                      {item.tasiTickers.map((tk) => (
                                        <button
                                          key={tk}
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openInStudio(tk);
                                          }}
                                          className="flex items-center gap-1 rounded-full border border-q-slate bg-q-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep transition hover:border-q-azure hover:bg-q-azure hover:text-white"
                                        >
                                          <bdi dir="ltr">{tk}</bdi>
                                          <ArrowUpRight className="h-2.5 w-2.5" />
                                        </button>
                                      ))}

                                      <div className="ms-auto flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setSelectedEntityCode(item.code);
                                          }}
                                          className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold transition ${
                                            isSelected
                                              ? "bg-q-azure text-white"
                                              : "bg-q-subtle text-q-azureDeep hover:bg-q-azure hover:text-white"
                                          }`}
                                        >
                                          <Sparkles className="h-3 w-3" />
                                          <span>{isAr ? "تحليل" : "Analyze"}</span>
                                        </button>
                                        {firstDocSlug && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const doc = documents.find((d) => d.slug === firstDocSlug);
                                              navigateToDocPage(
                                                firstDocSlug,
                                                doc?.outline[0]?.page ?? 1,
                                                true
                                              );
                                              setViewMode("workbench");
                                            }}
                                            className="flex items-center gap-1 text-[10.5px] font-semibold text-q-inkSecondary hover:text-q-azureDeep hover:underline"
                                          >
                                            <FileSearch className="h-3 w-3" />
                                            <span>{isAr ? "التقرير" : "PDF"}</span>
                                          </button>
                                        )}
                                        {item.hasKpis && (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setActiveVrpFilter(item.code);
                                              setCenterTab("kpis");
                                            }}
                                            className="text-[10.5px] font-semibold text-q-azure hover:underline"
                                          >
                                            {isAr ? "مؤشراته ←" : "KPIs →"}
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* TAB 4: RESEARCHER REVIEW QUEUE + MARKDOWN EXPORT */}
                    {centerTab === "notes" && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-q-slate bg-q-canvas/80 px-2.5 py-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={copyQueueMarkdown}
                              disabled={(annotationsData?.count ?? 0) === 0}
                              className="flex items-center gap-1 rounded-lg border border-q-slate bg-q-surface px-2 py-1 text-[10.5px] font-semibold text-q-obsidian transition hover:border-q-azure disabled:opacity-40"
                            >
                              {copiedQueueMd ? (
                                <Check className="h-3 w-3 text-q-positive" />
                              ) : (
                                <Copy className="h-3 w-3 text-q-azure" />
                              )}
                              <span>{copiedQueueMd ? (isAr ? "نُسخ" : "Copied") : "MD"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={downloadQueueMarkdown}
                              disabled={(annotationsData?.count ?? 0) === 0}
                              className="flex items-center gap-1 rounded-lg border border-q-slate bg-q-surface px-2 py-1 text-[10.5px] font-semibold text-q-obsidian transition hover:border-q-azure disabled:opacity-40"
                            >
                              <Download className="h-3 w-3 text-q-azure" />
                              <span>{isAr ? "تصدير" : "Export"}</span>
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveMode("compare")}
                            className="flex items-center gap-1 text-[10.5px] font-semibold text-q-azureDeep hover:underline"
                          >
                            <span>{isAr ? "الموجزات البحثية" : "Compare & Briefs"}</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="space-y-2 rounded-xl border border-q-azure/40 bg-q-subtle/70 p-3">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-q-obsidian">
                            <span className="flex items-center gap-1.5">
                              <Plus className="h-3.5 w-3.5 text-q-azure" />
                              {isAr
                                ? `ملاحظة مرتبطة بـ ${activeDoc?.title_ar ?? activeDocSlug} (ص ${pageNumber})`
                                : `Anchored Note — ${activeDoc?.title_en ?? activeDocSlug} (p.${pageNumber})`}
                            </span>
                            <select
                              value={noteType}
                              onChange={(e) => setNoteType(e.target.value as typeof noteType)}
                              className="rounded border border-q-slate bg-q-surface px-1.5 py-0.5 text-[10px]"
                            >
                              <option value="note">{isAr ? "ملاحظة" : "Note"}</option>
                              <option value="highlight">{isAr ? "تظليل" : "Highlight"}</option>
                              <option value="bookmark">{isAr ? "إشارة مرجعية" : "Bookmark"}</option>
                              <option value="flag_error">{isAr ? "تنبيه فجوة" : "Flag Gap"}</option>
                            </select>
                          </div>
                          {noteQuote && (
                            <div className="flex items-start justify-between gap-2 rounded-lg border-s-2 border-q-azure bg-q-surface px-2.5 py-1.5 text-[11px] italic text-q-inkSecondary">
                              <span className="line-clamp-2">“{noteQuote}”</span>
                              <button
                                type="button"
                                onClick={() => setNoteQuote("")}
                                className="text-[10px] text-q-inkMuted hover:text-q-obsidian"
                              >
                                ×
                              </button>
                            </div>
                          )}
                          <input
                            value={noteTitle}
                            onChange={(e) => setNoteTitle(e.target.value)}
                            placeholder={isAr ? "عنوان مختصر للملاحظة..." : "Short title..."}
                            className="w-full rounded-lg border border-q-slate bg-q-surface px-2.5 py-1.5 text-xs focus:border-q-azure focus:outline-none"
                          />
                          <textarea
                            rows={2}
                            value={noteBody}
                            onChange={(e) => setNoteBody(e.target.value)}
                            placeholder={
                              isAr
                                ? "دوّن استنتاجك الاقتصادي أو ظلل نصاً مباشرة من المعاينة الجانبية..."
                                : "Write your finding or select text directly in the side preview..."
                            }
                            className="w-full rounded-lg border border-q-slate bg-q-surface px-2.5 py-1.5 text-xs focus:border-q-azure focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={!noteBody.trim() || addNoteMutation.isPending}
                            onClick={() => addNoteMutation.mutate(undefined)}
                            className="q-btn-primary w-full py-1.5 text-xs disabled:opacity-40"
                          >
                            {isAr ? "حفظ في طابور المراجعة" : "Save to Review Queue"}
                          </button>
                        </div>

                        <div
                          className={`grid gap-3 ${
                            pdfPreviewOpen ? "grid-cols-1" : "grid-cols-1 xl:grid-cols-2"
                          }`}
                        >
                          {(annotationsData?.annotations ?? []).map((note) => (
                            <div
                              key={note.id}
                              className="space-y-2 rounded-xl border border-q-slate bg-q-canvas/80 p-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    jumpToCitation({
                                      id: note.id,
                                      doc_slug: note.document_slug,
                                      page: note.page_number,
                                      rects: note.bbox_norm,
                                      exact_quote: note.quote || note.title,
                                      kind: "user_note",
                                    })
                                  }
                                  className="text-start text-xs font-semibold text-q-obsidian hover:text-q-azure"
                                >
                                  {note.title ||
                                    (isAr
                                      ? `ملاحظة صفحة ${note.page_number}`
                                      : `Note p.${note.page_number}`)}
                                </button>
                                <span className="shrink-0 rounded bg-q-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep">
                                  <bdi dir="ltr">p.{note.page_number}</bdi>
                                </span>
                              </div>
                              {note.quote && note.quote !== note.body && (
                                <p className="border-s-2 border-q-azure/60 ps-2 text-[11px] italic text-q-inkMuted">
                                  “{note.quote}”
                                </p>
                              )}
                              <p className="text-[11.5px] leading-relaxed text-q-inkSecondary">
                                {note.body}
                              </p>
                              <div className="flex items-center justify-between pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateStatusMutation.mutate({
                                      id: note.id,
                                      status: note.review_status === "verified" ? "to_review" : "verified",
                                    })
                                  }
                                  className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    note.review_status === "verified"
                                      ? "bg-q-positiveBg text-q-positive"
                                      : note.review_status === "flagged"
                                        ? "bg-q-warningBg text-q-warning"
                                        : "bg-q-subtle text-q-azureDeep"
                                  }`}
                                >
                                  {note.review_status === "verified" ? (
                                    <CheckCircle2 className="h-3 w-3" />
                                  ) : note.review_status === "flagged" ? (
                                    <Flag className="h-3 w-3" />
                                  ) : (
                                    <BookOpenCheck className="h-3 w-3" />
                                  )}
                                  {note.review_status}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteNoteMutation.mutate(note.id)}
                                  className="rounded p-1 text-q-inkMuted hover:bg-q-negativeBg hover:text-q-negative"
                                  title={isAr ? "حذف" : "Delete"}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </Panel>

              {/* COLLAPSIBLE SIDE DOCUMENT PREVIEW (End Pane — opens on citation click / source click / 'd') */}
              {pdfPreviewOpen && (
                <>
                  <Separator className="mx-1.5 w-1.5 rounded-full bg-q-slate/60" />
                  <Panel defaultSize={leftOpen ? "39%" : "44%"} minSize="28%" maxSize="58%" id="vision-pdf-side-preview">
                    <PdfCanvasViewer
                      docMeta={activeDoc}
                      pageNumber={pageNumber}
                      onPageChange={handlePageChange}
                      activeCitation={activeCitation}
                      pageText={pageDetail?.text}
                      pageVerdict={pageDetail?.verdict}
                      isAr={isAr}
                      fitWidthTrigger={fitWidthTrigger}
                      hitStepper={hitStepper}
                      onToggleLanguagePair={hasLanguagePair ? toggleLanguagePair : undefined}
                      onToggleVintagePair={hasVintagePair ? toggleVintagePair : undefined}
                      onSaveSelection={handleSavePdfSelection}
                      onCollapsePreview={() => setPdfPreviewOpen(false)}
                    />
                  </Panel>
                </>
              )}
            </Group>
          </div>

          {/* CRISP 52px COLLAPSED SIDE PREVIEW DOCK (Zero Rotated Arabic Text + Bottom Clearance) */}
          {!pdfPreviewOpen && (
            <button
              type="button"
              onClick={() => setPdfPreviewOpen(true)}
              className="group flex w-[52px] shrink-0 flex-col items-center justify-between rounded-2xl border border-q-slate bg-q-surface pb-16 pt-3.5 transition hover:border-q-azure hover:bg-q-subtle/70"
              title={
                activeDoc
                  ? `${isAr ? "فتح المعاينة الجانبية:" : "Open side preview:"} ${isAr ? activeDoc.title_ar : activeDoc.title_en} (d)`
                  : isAr
                    ? "فتح معاينة الوثيقة الجانبية (d)"
                    : "Expand side document preview (d)"
              }
            >
              <div className="flex flex-col items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-q-subtle text-q-azure transition group-hover:bg-q-azure group-hover:text-white">
                  <PreviewOpenIcon className="h-4 w-4" />
                </span>
                <span className="text-[10px] font-semibold text-q-obsidian">
                  {isAr ? "الوثيقة" : "Doc"}
                </span>
              </div>

              <div className="flex flex-col items-center gap-2">
                <FileText className="h-4 w-4 text-q-inkMuted transition group-hover:text-q-azure" />
                {activeDoc && (
                  <>
                    <span className="rounded-md bg-q-subtle px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-q-azureDeep tabular-nums">
                      {isAr ? `ص${pageNumber}` : `p.${pageNumber}`}
                    </span>
                    <span className="rounded bg-q-canvas px-1 py-0.5 font-mono text-[9px] font-semibold uppercase text-q-inkMuted">
                      {activeDoc.language}
                    </span>
                  </>
                )}
              </div>

              <kbd
                dir="ltr"
                className="rounded border border-q-slate bg-q-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-q-inkSecondary group-hover:border-q-azure group-hover:text-q-azureDeep"
              >
                d
              </kbd>
            </button>
          )}
        </div>
      )}

      {/* Origin-Aware Keyboard Shortcuts Popover (DESIGN.md §7.7) */}
      <AnchoredSurface
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        anchorRect={shortcutsAnchor}
        width={390}
        maxHeight={460}
        ariaLabel={isAr ? "اختصارات لوحة المفاتيح" : "Keyboard Shortcuts"}
      >
        <div className="border-b border-q-slate bg-q-canvas/70 px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs font-semibold text-q-obsidian">
              <Keyboard className="h-4 w-4 text-q-azure" />
              {isAr ? "اختصارات مختبر الرؤية" : "Vision Workbench Shortcuts"}
            </span>
            <span className="font-mono text-[10px] text-q-inkMuted">ESC to close</span>
          </div>
        </div>
        <div className="divide-y divide-q-subtle p-3 text-xs">
          {[
            { k: "d", ar: "فتح / طي معاينة الوثيقة الجانبية", en: "Toggle side document preview" },
            { k: "s", ar: "فتح / طي مكتبة المصادر (30+ PDF)", en: "Toggle source library rail" },
            { k: "/", ar: "التركيز على شريط البحث الهجين", en: "Focus RRF hybrid search bar" },
            { k: "[ / ]", ar: "الصفحة السابقة / التالية في PDF", en: "Previous / Next PDF page" },
            { k: "n / p", ar: "النتيجة التالية / السابقة في البحث", en: "Next / Previous search hit" },
            { k: "f", ar: "ملاءمة عرض صفحة PDF تلقائياً", en: "Snap PDF zoom to Fit-to-Width" },
            { k: "m", ar: "التبديل بين المختبر ومصفوفة المؤشرات", en: "Toggle Workbench / Matrix" },
            { k: "?", ar: "إظهار / إخفاء قائمة الاختصارات", en: "Toggle keyboard shortcuts popover" },
          ].map((item) => (
            <div key={item.k} className="flex items-center justify-between py-2">
              <span className="text-q-inkSecondary">{isAr ? item.ar : item.en}</span>
              <kbd
                dir="ltr"
                className="rounded-md border border-q-slate bg-q-canvas px-2 py-0.5 font-mono text-[11px] font-semibold text-q-obsidian"
              >
                {item.k}
              </kbd>
            </div>
          ))}
        </div>
      </AnchoredSurface>
    </div>
  );
}
