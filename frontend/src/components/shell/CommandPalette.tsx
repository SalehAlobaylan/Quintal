import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Clock,
  Command,
  Compass,
  CornerDownLeft,
  Cpu,
  Database,
  FlaskConical,
  GitCompare,
  Globe,
  GraduationCap,
  PlayCircle,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import type { Asset } from "@/api/client";
import { useExplainMode } from "@/contexts/ExplainModeContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace, type WorkbenchMode } from "@/contexts/WorkspaceContext";
import { DEMO_ASSETS } from "@/data/demoSnapshot";

const RECENTS_STORAGE_KEY = "quintal:cmdRecents:v1";

type CommandGroup = "recent" | "modes" | "tickers" | "actions" | "learn";
type FilterTab = "all" | "modes" | "tickers" | "actions" | "learn";

interface CommandItem {
  id: string;
  group: Exclude<CommandGroup, "recent">;
  icon: ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  keywords: string;
  badge?: string;
  shortcut?: string;
  isActive?: boolean;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  assets: Asset[];
}

/**
 * Lightweight fuzzy subsequence scorer:
 * - Exact substring gets highest priority
 * - Word-boundary / subsequence matches return indices for inline highlighting
 */
function fuzzyMatch(
  query: string,
  text: string
): { score: number; indices: number[] } | null {
  const q = query.trim().toLowerCase();
  if (!q) return { score: 1, indices: [] };

  const target = text.toLowerCase();
  const subIdx = target.indexOf(q);
  if (subIdx !== -1) {
    const indices = Array.from({ length: q.length }, (_, i) => subIdx + i);
    const boundaryBonus = subIdx === 0 || target[subIdx - 1] === " " ? 40 : 15;
    return { score: 100 + boundaryBonus - subIdx * 0.2, indices };
  }

  // Subsequence fallback
  const indices: number[] = [];
  let qi = 0;
  let consecutive = 0;
  let score = 0;
  for (let ti = 0; ti < target.length && qi < q.length; ti++) {
    if (target[ti] === q[qi]) {
      indices.push(ti);
      consecutive += 1;
      score += 10 + consecutive * 4;
      if (ti === 0 || target[ti - 1] === " " || target[ti - 1] === "." || target[ti - 1] === "/") {
        score += 12;
      }
      qi += 1;
    } else {
      consecutive = 0;
    }
  }
  if (qi !== q.length) return null;
  return { score, indices };
}

function renderHighlighted(text: string, indices: number[]): ReactNode {
  if (indices.length === 0) return text;
  const set = new Set(indices);
  const parts: ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    const isHit = set.has(i);
    let j = i + 1;
    while (j < text.length && set.has(j) === isHit) j++;
    const slice = text.slice(i, j);
    parts.push(
      isHit ? (
        <mark
          key={i}
          className="rounded-sm bg-q-azure/30 px-0.5 text-q-powder"
        >
          {slice}
        </mark>
      ) : (
        <span key={i}>{slice}</span>
      )
    );
    i = j;
  }
  return parts;
}

export function CommandPalette({ open, onClose, assets }: CommandPaletteProps) {
  const { lang, toggleLang } = useLanguage();
  const isAr = lang === "ar";
  const {
    activeMode,
    setActiveMode,
    activeTicker,
    setActiveTicker,
    activeSnapshotHash,
    setMcpDrawerOpen,
    setIngestDrawerOpen,
    setLearningModalOpen,
  } = useWorkspace();
  const { explainMode, toggleExplainMode, setPlaybookOpen, startTour } =
    useExplainMode();

  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [query, setQuery] = useState("");
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(RECENTS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 3) : [];
    } catch {
      return [];
    }
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Managed enter/exit lifecycle
  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 16);
    } else if (mounted) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setMounted(false);
        setClosing(false);
        setQuery("");
        setFilterTab("all");
      }, 155);
      return () => window.clearTimeout(timer);
    }
  }, [open, mounted]);

  const recordRecent = (id: string) => {
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 3);
      try {
        window.localStorage.setItem(RECENTS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const resolvedAssets = assets.length > 0 ? assets : DEMO_ASSETS;

  const allCommands: CommandItem[] = useMemo(() => {
    const modeItems: Array<{
      key: WorkbenchMode;
      icon: typeof FlaskConical;
      ar: string;
      en: string;
      descAr: string;
      descEn: string;
      kw: string;
    }> = [
      {
        key: "studio",
        icon: FlaskConical,
        ar: "الاستوديو البحثي",
        en: "Research Studio",
        descAr: "فرضية ← كود DSL/Python ← عائد ← متانة في مسرح واحد",
        descEn: "Split-stage hypothesis, DSL/Python, live equity & robustness",
        kw: "studio backtest strategy dsl python sharpe",
      },
      {
        key: "universe",
        icon: Database,
        ar: "السوق والاقتصاد الكلي",
        en: "Market & Macro Lab",
        descAr: "أصول تداول تاسي، الخريطة المدارية، ساما، DSA وSolow",
        descEn: "TASI asset universe, orbital map, SAMA, DSA & Solow labs",
        kw: "market universe macro tasi sama dsa solow brent",
      },
      {
        key: "vision",
        icon: BookOpen,
        ar: "رؤية 2030 والوثائق",
        en: "Vision 2030 & Docs",
        descAr: "دراسة وثائق رؤية السعودية 2030 والبحث الدلالي ومؤشرات الاقتصاد المزدهر",
        descEn: "Saudi Vision 2030 PDF study workbench, bilingual search & KPIs",
        kw: "vision 2030 v2030 docs pdf policy thriving economy",
      },
      {
        key: "compare",
        icon: GitCompare,
        ar: "المقارنة والتقارير",
        en: "Compare & Briefs",
        descAr: "مقارنة التجارب وإصدار تقارير PDF / Markdown / LaTeX / CSV",
        descEn: "Multi-run equity overlay & 4-format deterministic briefs",
        kw: "compare briefs export pdf latex markdown csv",
      },
    ];

    const tickerItems: CommandItem[] = resolvedAssets.map((a) => {
      const subtitle = isAr
        ? a.bar_count > 0
          ? `${a.bar_count.toLocaleString()} شمعة · ${a.exchange} · ${a.currency}`
          : `${a.exchange} · ${a.currency} · جاهز للمزامنة`
        : a.bar_count > 0
          ? `${a.exchange} · ${a.currency} · ${a.bar_count.toLocaleString()} bars`
          : `${a.exchange} · ${a.currency} · Ready to sync`;
      return {
        id: `ticker-${a.ticker}`,
        group: "tickers",
        icon: TrendingUp,
        title: `${a.ticker} — ${isAr ? a.name_ar || a.name_en : a.name_en}`,
        subtitle,
        keywords: `${a.ticker} ${a.name_en} ${a.name_ar ?? ""} ${a.exchange} ticker stock`,
        badge: a.ticker === activeTicker ? (isAr ? "نشط" : "ACTIVE") : a.exchange,
        isActive: a.ticker === activeTicker,
        run: () => {
          setActiveTicker(a.ticker);
          setActiveMode("studio");
        },
      };
    });

    return [
      ...modeItems.map<CommandItem>((m) => ({
        id: `mode-${m.key}`,
        group: "modes",
        icon: m.icon,
        title: isAr ? m.ar : m.en,
        subtitle: isAr ? m.descAr : m.descEn,
        keywords: `${m.ar} ${m.en} ${m.kw}`,
        badge: activeMode === m.key ? (isAr ? "نشط" : "ACTIVE") : undefined,
        isActive: activeMode === m.key,
        run: () => setActiveMode(m.key),
      })),
      ...tickerItems,
      {
        id: "action-mcp",
        group: "actions",
        icon: Cpu,
        title: isAr ? "مركز أوامر وأدوات MCP" : "Open MCP Command Center",
        subtitle: isAr
          ? "تشغيل أدوات quintal-mcp، ربط Cursor/Claude/Gemini، وخوادم BYO-MCP"
          : "Run quintal-mcp tools, copy agent configs, & manage BYO-MCP",
        keywords: "mcp copilot agent cursor claude gemini tools",
        shortcut: "⌘J",
        run: () => setMcpDrawerOpen(true, null),
      },
      {
        id: "action-ingest",
        group: "actions",
        icon: Plus,
        title: isAr ? "مزامنة أو استيراد بيانات السوق" : "Sync or Import Market Data",
        subtitle: isAr
          ? "تهيئة تاسي، جلب شموع yfinance، أو رفع ملف CSV إلى PostgreSQL"
          : "Seed TASI, fetch yfinance candles, or upload researcher CSV",
        keywords: "sync ingest data yfinance csv postgres seed",
        run: () => setIngestDrawerOpen(true, null),
      },
      {
        id: "action-explain",
        group: "actions",
        icon: GraduationCap,
        title: isAr
          ? explainMode
            ? "إيقاف وضع الشرح الحي"
            : "تشغيل وضع الشرح الحي"
          : explainMode
            ? "Turn OFF Live Explain Mode"
            : "Turn ON Live Explain Mode",
        subtitle: isAr
          ? "إظهار أو إخفاء بطاقات المفاهيم التفاعلية (?) وشرح الرسومات"
          : "Toggle interactive (?) concept inspector cards & chart narratives",
        keywords: "explain mode help concept cards learning",
        badge: explainMode ? "ON" : "OFF",
        shortcut: "Shift+?",
        run: () => toggleExplainMode(),
      },
      {
        id: "action-lang",
        group: "actions",
        icon: Globe,
        title: isAr ? "التحويل إلى الإنجليزية (LTR)" : "Switch Language to Arabic (RTL)",
        subtitle: isAr
          ? "تبديل واجهة قنطار كاملة واتجاه العرض فورًا"
          : "Instantly mirror the entire Quintal workbench to Arabic RTL",
        keywords: "language arabic english rtl ltr عربي",
        badge: isAr ? "EN" : "عربي",
        run: () => toggleLang(),
      },
      {
        id: "learn-guide",
        group: "learn",
        icon: Compass,
        title: isAr ? "استكشف النظام تفاعليًا (5 محطات)" : "Interactive System Guide (5 Labs)",
        subtitle: isAr
          ? "مسار البيانات، تشريح الشموع، فخ التراجع، MST/RRG، وتحدي SMA"
          : "Hands-on pipeline, candles, drawdown lab, MST/RRG & SMA",
        keywords: "guide stations interactive pipeline drawdown mst rrg",
        badge: activeMode === "guide" ? (isAr ? "نشط" : "ACTIVE") : "5 LABS",
        isActive: activeMode === "guide",
        run: () => setActiveMode("guide"),
      },
      {
        id: "learn-playbooks",
        group: "learn",
        icon: Sparkles,
        title: isAr ? "مسارات البدء السريع (4 أسئلة)" : "Goal-Driven Playbooks (4 Workflows)",
        subtitle: isAr
          ? "أسئلة بحثية عملية تفتح العدسة المناسبة مع الشرح التلقائي"
          : "One-click practical workflows with automatic Explain Mode",
        keywords: "playbooks start workflows questions",
        run: () => setPlaybookOpen(true),
      },
      {
        id: "learn-lab",
        group: "learn",
        icon: BookOpen,
        title: isAr ? "المختبر التعليمي الكمّي (8 دروس)" : "Quantitative Learning Lab (8 Modules)",
        subtitle: isAr
          ? "8 استراتيجيات مرجعية بصياغتها الرياضية ومنزلقاتها الحية"
          : "8 canonical strategies with formulas & live parameter lab",
        keywords: "learning lab track modules templates quant",
        run: () => setLearningModalOpen(true),
      },
      {
        id: "learn-tour",
        group: "learn",
        icon: PlayCircle,
        title: isAr ? "جولة سريعة على الواجهة (4 خطوات)" : "Quick 4-Step UI Tour",
        subtitle: isAr
          ? "جولة تعريفية مختصرة لأهم مناطق قنطار خلال 30 ثانية"
          : "30-second spotlight walkthrough of Quintal",
        keywords: "tour walkthrough onboarding",
        run: () => startTour(),
      },
    ];
  }, [
    resolvedAssets,
    isAr,
    activeMode,
    activeTicker,
    explainMode,
    setActiveMode,
    setActiveTicker,
    setMcpDrawerOpen,
    setIngestDrawerOpen,
    setLearningModalOpen,
    toggleExplainMode,
    toggleLang,
    setPlaybookOpen,
    startTour,
  ]);

  // Prefix shortcuts: "$2222" -> tickers, ">" -> actions
  const { effectiveFilter, cleanQuery } = useMemo(() => {
    const trimmed = query.trim();
    if (trimmed.startsWith("$")) {
      return { effectiveFilter: "tickers" as FilterTab, cleanQuery: trimmed.slice(1).trim() };
    }
    if (trimmed.startsWith(">")) {
      return { effectiveFilter: "actions" as FilterTab, cleanQuery: trimmed.slice(1).trim() };
    }
    return { effectiveFilter: filterTab, cleanQuery: trimmed };
  }, [query, filterTab]);

  // Grouped, stable-ordered results with fuzzy match indices
  const { sections, flatItems } = useMemo(() => {
    const scored: Array<{
      item: CommandItem;
      score: number;
      titleIndices: number[];
    }> = [];

    for (const item of allCommands) {
      if (effectiveFilter !== "all" && item.group !== effectiveFilter) continue;
      if (!cleanQuery) {
        scored.push({ item, score: 1, titleIndices: [] });
        continue;
      }
      const titleHit = fuzzyMatch(cleanQuery, item.title);
      const subHit = fuzzyMatch(cleanQuery, item.subtitle);
      const kwHit = fuzzyMatch(cleanQuery, item.keywords);
      const best = Math.max(
        titleHit ? titleHit.score + 30 : -1,
        subHit ? subHit.score : -1,
        kwHit ? kwHit.score - 5 : -1
      );
      if (best > 0) {
        scored.push({
          item,
          score: best,
          titleIndices: titleHit?.indices ?? [],
        });
      }
    }

    // Preserve stable group order so spatial memory never jumps while typing
    const groupOrder: Exclude<CommandGroup, "recent">[] = [
      "modes",
      "tickers",
      "actions",
      "learn",
    ];

    const outSections: Array<{
      group: CommandGroup;
      label: string;
      rows: Array<{ item: CommandItem; titleIndices: number[]; flatKey: string }>;
    }> = [];

    // Show Recents at top only when query is empty & filter is "all"
    if (!cleanQuery && effectiveFilter === "all" && recentIds.length > 0) {
      const recentRows = recentIds
        .map((id) => allCommands.find((c) => c.id === id))
        .filter((c): c is CommandItem => Boolean(c))
        .map((item) => ({
          item,
          titleIndices: [] as number[],
          flatKey: `recent:${item.id}`,
        }));
      if (recentRows.length > 0) {
        outSections.push({
          group: "recent",
          label: isAr ? "الأخيرة" : "Recent",
          rows: recentRows,
        });
      }
    }

    const groupLabels: Record<Exclude<CommandGroup, "recent">, string> = {
      modes: isAr ? "أوضاع العمل" : "Workbench Modes",
      tickers: isAr ? "أصول السوق" : "TASI & Global Assets",
      actions: isAr ? "الأدوات والإجراءات" : "Tools & Actions",
      learn: isAr ? "التعلم والاستكشاف" : "Learning & Guides",
    };

    for (const g of groupOrder) {
      const groupRows = scored
        .filter((s) => s.item.group === g)
        .sort((a, b) => (cleanQuery ? b.score - a.score : 0))
        .map((s) => ({
          item: s.item,
          titleIndices: s.titleIndices,
          flatKey: `${g}:${s.item.id}`,
        }));
      if (groupRows.length > 0) {
        outSections.push({
          group: g,
          label: groupLabels[g],
          rows: groupRows,
        });
      }
    }

    const flat = outSections.flatMap((s) => s.rows);
    return { sections: outSections, flatItems: flat };
  }, [allCommands, cleanQuery, effectiveFilter, recentIds, isAr]);

  // Clamp active index when result count changes
  useEffect(() => {
    setActiveIndex((prev) =>
      flatItems.length === 0 ? 0 : Math.min(prev, flatItems.length - 1)
    );
  }, [flatItems.length]);

  // Keep active row scrolled into view
  useEffect(() => {
    const active = flatItems[activeIndex];
    if (!active) return;
    itemRefs.current[active.flatKey]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, flatItems]);

  const executeItem = (item: CommandItem) => {
    recordRecent(item.id);
    onClose();
    item.run();
  };

  const filterTabs: Array<{ id: FilterTab; ar: string; en: string }> = [
    { id: "all", ar: "الكل", en: "All" },
    { id: "modes", ar: "الأوضاع", en: "Modes" },
    { id: "tickers", ar: "الأسهم ($)", en: "Assets ($)" },
    { id: "actions", ar: "إجراءات (>)", en: "Actions (>)" },
    { id: "learn", ar: "التعلم", en: "Learn" },
  ];

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((i) => (i + 1) % flatItems.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((i) => (i - 1 + flatItems.length) % flatItems.length);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = flatItems[activeIndex];
      if (target) executeItem(target.item);
    } else if (e.key === "Tab") {
      e.preventDefault();
      const idx = filterTabs.findIndex((t) => t.id === filterTab);
      const nextIdx = e.shiftKey
        ? (idx - 1 + filterTabs.length) % filterTabs.length
        : (idx + 1) % filterTabs.length;
      setFilterTab(filterTabs[nextIdx].id);
      setActiveIndex(0);
    } else if (e.key === "Escape") {
      e.preventDefault();
      if (query) {
        setQuery("");
        setActiveIndex(0);
      } else {
        onClose();
      }
    }
  };

  if (!mounted || typeof document === "undefined") return null;

  const activeRow = flatItems[activeIndex];

  return createPortal(
    <div
      dir={isAr ? "rtl" : "ltr"}
      className={`fixed inset-0 z-[65] flex items-start justify-center bg-q-obsidian/45 px-3 pt-[10vh] backdrop-blur-[4px] sm:px-6 ${
        closing ? "q-backdrop-exit" : "q-backdrop-enter"
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? "لوحة الأوامر السريعة" : "Command Palette"}
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full max-w-[640px] flex-col overflow-hidden rounded-3xl border border-q-obsidianBorder bg-[#0B0F14] text-q-surface shadow-[0_32px_96px_-20px_rgba(0,0,0,0.72),0_0_0_1px_rgba(184,217,248,0.1)] ${
          closing ? "q-pop-exit" : "q-pop-enter"
        }`}
        style={
          {
            backgroundColor: "#0B0F14",
            backgroundImage:
              "radial-gradient(ellipse 68% 42% at 86% 0%, rgba(37, 132, 245, 0.16) 0%, rgba(11, 15, 20, 0) 70%)",
            transformOrigin: "50% 0%",
            "--q-pop-y": "-10px",
          } as React.CSSProperties
        }
      >
        {/* Top Command Input Bar */}
        <div className="flex items-center gap-3 border-b border-q-obsidianBorder px-4 py-3.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-q-azure/15 text-q-azure">
            <Search className="h-4 w-4" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="quintal-cmd-list"
            aria-activedescendant={activeRow ? `cmd-opt-${activeRow.flatKey}` : undefined}
            placeholder={
              isAr
                ? "ابحث أو نفّذ أمرًا... (جرّب 2222 أو رؤية 2030 أو $ للأسهم)"
                : "Search or run a command... (try 2222, Vision 2030, $ assets, > actions)"
            }
            className="w-full bg-transparent text-[14px] text-q-surface placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              className="rounded-lg px-2 py-1 font-mono text-[10px] text-slate-400 transition hover:bg-white/10 hover:text-q-surface"
            >
              {isAr ? "مسح" : "Clear"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-q-surface"
            aria-label={isAr ? "إغلاق" : "Close"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Compact Category Filter Pill Rail (Tab to cycle) */}
        <div className="flex items-center justify-between gap-2 border-b border-q-obsidianBorder/80 bg-white/[0.02] px-4 py-2">
          <div className="flex flex-wrap items-center gap-1">
            {filterTabs.map((t) => {
              const active = effectiveFilter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setFilterTab(t.id);
                    if (query.startsWith("$") || query.startsWith(">")) {
                      setQuery(query.slice(1).trim());
                    }
                    setActiveIndex(0);
                    inputRef.current?.focus();
                  }}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "bg-q-azure text-white shadow-sm"
                      : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
                  }`}
                >
                  <span>{isAr ? t.ar.replace(/\s*\([^)]*\)$/, "") : t.en.replace(/\s*\([^)]*\)$/, "")}</span>
                  {(t.id === "tickers" || t.id === "actions") && (
                    <span
                      dir="ltr"
                      className={`font-mono text-[10px] ${
                        active ? "text-white/90" : "text-slate-500"
                      }`}
                    >
                      {t.id === "tickers" ? "$" : ">"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <span
            dir="ltr"
            className="hidden items-center gap-1.5 rounded-full border border-q-obsidianBorder bg-q-obsidianSurface px-2.5 py-0.5 font-mono text-[10px] text-q-powder/80 sm:inline-flex"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-q-azure" />
            {activeTicker} · #{activeSnapshotHash.slice(0, 6)}
          </span>
        </div>

        {/* Grouped Command List */}
        <div className="relative">
          <div
            id="quintal-cmd-list"
            role="listbox"
            className="q-dark-scroll max-h-[min(56vh,420px)] overflow-y-auto px-2 pb-5 pt-2"
          >
          {flatItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Command className="h-7 w-7 text-slate-600" />
              <p className="mt-2.5 text-xs font-semibold text-slate-300">
                {isAr
                  ? `لا توجد نتائج مطابقة لـ "${query}"`
                  : `No commands matching "${query}"`}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {isAr
                  ? "جرّب البحث برمز سهم مثل 2222.SR أو اضغط Esc لمسح البحث."
                  : "Try a ticker like 2222.SR, a mode name, or press Esc to reset."}
              </p>
            </div>
          ) : (
            sections.map((section) => (
              <div key={section.group} className="mb-2 last:mb-0">
                <div className="flex items-center justify-between px-3 py-1.5">
                  <span
                    className={`flex items-center gap-1.5 font-semibold text-slate-400 ${
                      isAr
                        ? "text-[11px] tracking-normal"
                        : "font-mono text-[10px] uppercase tracking-wider"
                    }`}
                  >
                    {section.group === "recent" && <Clock className="h-3 w-3 text-q-azure" />}
                    {section.label}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-slate-400/80">
                    {section.rows.length}
                  </span>
                </div>

                <div className="space-y-0.5">
                  {section.rows.map((row) => {
                    const idx = flatItems.findIndex((f) => f.flatKey === row.flatKey);
                    const isSelected = idx === activeIndex;
                    const Icon = row.item.icon;

                    return (
                      <button
                        key={row.flatKey}
                        id={`cmd-opt-${row.flatKey}`}
                        ref={(el) => {
                          itemRefs.current[row.flatKey] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onMouseMove={() => {
                          if (activeIndex !== idx) setActiveIndex(idx);
                        }}
                        onClick={() => executeItem(row.item)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-start transition-colors duration-75 ${
                          isSelected
                            ? "bg-q-azure/18 text-white ring-1 ring-q-azure/45"
                            : "text-slate-300 hover:bg-white/[0.04]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                              isSelected
                                ? "bg-q-azure text-white shadow-sm"
                                : "bg-q-obsidianSurface text-q-powder/80"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-semibold">
                              {renderHighlighted(row.item.title, row.titleIndices)}
                            </div>
                            <div
                              className={`truncate text-[11px] ${
                                isSelected ? "text-q-powder/85" : "text-slate-400"
                              }`}
                            >
                              {row.item.subtitle}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {row.item.badge && (
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                                row.item.isActive
                                  ? "bg-q-positive/20 text-emerald-300"
                                  : isSelected
                                    ? "bg-white/15 text-white"
                                    : "bg-q-obsidianSurface text-slate-400"
                              }`}
                            >
                              {row.item.badge}
                            </span>
                          )}
                          {row.item.shortcut && (
                            <kbd
                              dir="ltr"
                              className="rounded-md border border-q-obsidianBorder bg-q-obsidianSurface px-1.5 py-0.5 font-mono text-[10px] text-q-powder/85"
                            >
                              {row.item.shortcut}
                            </kbd>
                          )}
                          {isSelected && (
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-q-azure text-white">
                              <CornerDownLeft className="h-3 w-3" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-[#0B0F14] to-transparent"
          />
        </div>

        {/* Tactile Keycap Footer Bar (36px) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-q-obsidianBorder bg-[#0F151D] px-4 py-2 text-[10.5px] text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd
                dir="ltr"
                className="rounded border border-q-obsidianBorder bg-q-obsidianSurface px-1.5 py-0.5 font-mono text-[9.5px] text-q-powder"
              >
                ↑↓
              </kbd>
              <span>{isAr ? "تنقل" : "Navigate"}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd
                dir="ltr"
                className="rounded border border-q-obsidianBorder bg-q-obsidianSurface px-1.5 py-0.5 font-mono text-[9.5px] text-q-powder"
              >
                ↵
              </kbd>
              <span>{isAr ? "تنفيذ" : "Run"}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd
                dir="ltr"
                className="rounded border border-q-obsidianBorder bg-q-obsidianSurface px-1.5 py-0.5 font-mono text-[9.5px] text-q-powder"
              >
                Tab
              </kbd>
              <span>{isAr ? "تصفية" : "Filter"}</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd
                dir="ltr"
                className="rounded border border-q-obsidianBorder bg-q-obsidianSurface px-1.5 py-0.5 font-mono text-[9.5px] text-q-powder"
              >
                Esc
              </kbd>
              <span>{isAr ? "إغلاق" : "Close"}</span>
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-[10.5px] tracking-normal text-slate-400">
            <span className="font-mono tabular-nums text-q-powder/90">{flatItems.length}</span>
            <span>{isAr ? "أمر متاح" : "commands"}</span>
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
