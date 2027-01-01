import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  Code2,
  FolderKanban,
  Play,
  Search,
  Sparkles,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import type { LearningModule, Strategy } from "@/api/client";
import { AnchoredSurface, type AnchorRect } from "@/components/ui/AnchoredSurface";
import {
  StrategySchematic,
  resolveStrategySchematicKey,
} from "@/components/studio/StrategySchematics";

export type PickerTab = "templates" | "vault";
type CategoryFilter = "all" | "trend" | "mean_reversion" | "momentum" | "python";

export interface ResolvedTemplatePayload {
  mode: "dsl" | "python";
  entryDsl: string;
  exitDsl: string;
  pythonCode: string;
  fast?: number;
  slow?: number;
}

/**
 * Resolves a backend LearningModule (DSL template or Python SDK module)
 * into concrete executable rules using its parameter defaults.
 */
export function resolveTemplateRules(mod: LearningModule): ResolvedTemplatePayload {
  const defaults: Record<string, number> = {};
  for (const p of mod.params ?? []) {
    defaults[p.name] = p.default;
  }

  const fmt = (tpl?: string | null) => {
    if (!tpl) return "";
    return tpl.replace(/\{(\w+)\}/g, (_, key: string) =>
      defaults[key] !== undefined ? String(defaults[key]) : `{${key}}`
    );
  };

  if (mod.mode === "python") {
    return {
      mode: "python",
      entryDsl: "",
      exitDsl: "",
      pythonCode:
        mod.python_code ??
        `def generate_signals(df, params):\n    # ${mod.title_en}\n    fast = df['close'].rolling(10).mean()\n    slow = df['close'].rolling(30).mean()\n    return fast > slow, fast < slow`,
      fast: defaults.fast,
      slow: defaults.slow,
    };
  }

  const entryFromTpl = fmt(mod.entry_template);
  const exitFromTpl = fmt(mod.exit_template);

  if (entryFromTpl) {
    return {
      mode: "dsl",
      entryDsl: entryFromTpl,
      exitDsl: exitFromTpl || "SMA(20) < SMA(50)",
      pythonCode: "",
      fast: defaults.fast,
      slow: defaults.slow,
    };
  }

  // Fallback for legacy demo items without entry_template
  if (mod.slug.includes("rsi")) {
    return {
      mode: "dsl",
      entryDsl: "RSI(14) < 30 AND CLOSE > SMA(100)",
      exitDsl: "RSI(14) > 68",
      pythonCode: "",
    };
  }
  if (mod.slug.includes("bollinger")) {
    return {
      mode: "dsl",
      entryDsl: "CLOSE < BB_LOWER(20, 2.0)",
      exitDsl: "CLOSE > BB_MIDDLE(20, 2.0)",
      pythonCode: "",
    };
  }
  return {
    mode: "dsl",
    entryDsl: `SMA(${defaults.fast ?? 20}) > SMA(${defaults.slow ?? 50})`,
    exitDsl: `SMA(${defaults.fast ?? 20}) < SMA(${defaults.slow ?? 50})`,
    pythonCode: "",
    fast: defaults.fast ?? 20,
    slow: defaults.slow ?? 50,
  };
}

interface StrategyPickerPopoverProps {
  open: boolean;
  initialTab: PickerTab;
  onClose: () => void;
  anchorRect: AnchorRect | null;
  triggerEl: HTMLElement | null;
  isAr: boolean;
  modules: LearningModule[];
  strategies: Strategy[];
  activeTicker: string;
  activeStrategyName: string;
  activeTemplateSlug: string | null;
  isStale: boolean;
  onSelectTemplate: (mod: LearningModule, useSuggestedTicker: boolean) => void;
  onSelectStrategy: (strat: Strategy) => void;
}

export function StrategyPickerPopover({
  open,
  initialTab,
  onClose,
  anchorRect,
  triggerEl,
  isAr,
  modules,
  strategies,
  activeTicker,
  activeStrategyName,
  activeTemplateSlug,
  isStale,
  onSelectTemplate,
  onSelectStrategy,
}: StrategyPickerPopoverProps) {
  const [tab, setTab] = useState<PickerTab>(initialTab);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);

  // Sync tab & reset search each time the popover opens
  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setQuery("");
    setCategory("all");
    setSelectedIdx(0);
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, initialTab]);

  // Filter templates
  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return modules.filter((m) => {
      if (category === "python" && m.mode !== "python") return false;
      if (
        category !== "all" &&
        category !== "python" &&
        m.category !== category
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        m.title_ar,
        m.title_en,
        m.slug,
        m.default_ticker,
        m.category,
        m.mode,
        m.summary_ar,
        m.summary_en,
        m.entry_template ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [modules, query, category]);

  // Filter saved vault strategies
  const filteredStrategies = useMemo(() => {
    const q = query.trim().toLowerCase();
    return strategies.filter((s) => {
      if (category === "python" && s.mode !== "python") return false;
      if (
        category !== "all" &&
        category !== "python" &&
        s.category !== category
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        s.name,
        s.description ?? "",
        s.category,
        s.mode,
        ...(s.tags ?? []),
        s.latest_version?.entry_dsl ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [strategies, query, category]);

  const activeListLength =
    tab === "templates" ? filteredModules.length : filteredStrategies.length;

  // Keep selectedIdx clamped when filters change
  useEffect(() => {
    if (selectedIdx >= activeListLength) {
      setSelectedIdx(Math.max(0, activeListLength - 1));
    }
  }, [activeListLength, selectedIdx]);

  // Keyboard navigation (Up / Down / Enter)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIdx((i) =>
          activeListLength > 0 ? (i + 1) % activeListLength : 0
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIdx((i) =>
          activeListLength > 0
            ? (i - 1 + activeListLength) % activeListLength
            : 0
        );
      } else if (e.key === "Enter") {
        // Don't hijack Enter if user explicitly focused a button inside footer
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "BUTTON") return;
        e.preventDefault();
        if (tab === "templates" && filteredModules[selectedIdx]) {
          onSelectTemplate(filteredModules[selectedIdx], false);
          onClose();
        } else if (tab === "vault" && filteredStrategies[selectedIdx]) {
          onSelectStrategy(filteredStrategies[selectedIdx]);
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    open,
    tab,
    activeListLength,
    selectedIdx,
    filteredModules,
    filteredStrategies,
    onSelectTemplate,
    onSelectStrategy,
    onClose,
  ]);

  // Scroll highlighted row into view
  useEffect(() => {
    if (!open || !listContainerRef.current) return;
    const row = listContainerRef.current.querySelector<HTMLElement>(
      `[data-picker-idx="${selectedIdx}"]`
    );
    row?.scrollIntoView({ block: "nearest" });
  }, [open, selectedIdx, tab]);

  const inspectedModule =
    tab === "templates" ? filteredModules[selectedIdx] ?? null : null;
  const inspectedStrategy =
    tab === "vault" ? filteredStrategies[selectedIdx] ?? null : null;

  const categories: { id: CategoryFilter; ar: string; en: string }[] = [
    { id: "all", ar: "الكل", en: "All" },
    { id: "trend", ar: "اتجاه", en: "Trend" },
    { id: "mean_reversion", ar: "ارتداد للمتوسط", en: "Mean-Rev" },
    { id: "momentum", ar: "زخم", en: "Momentum" },
    { id: "python", ar: "Python SDK", en: "Python SDK" },
  ];

  const difficultyMeta = (diff: string) => {
    if (diff === "advanced") {
      return {
        dot: "bg-amber-400",
        label: isAr ? "متقدم" : "Advanced",
        pill: "bg-amber-500/15 text-amber-700 border-amber-500/30",
      };
    }
    if (diff === "intermediate") {
      return {
        dot: "bg-q-azure",
        label: isAr ? "متوسط" : "Intermediate",
        pill: "bg-q-subtle text-q-azureDeep border-q-powder",
      };
    }
    return {
      dot: "bg-emerald-500",
      label: isAr ? "مبتدئ" : "Beginner",
      pill: "bg-q-positiveBg text-q-positive border-emerald-500/25",
    };
  };

  return (
    <AnchoredSurface
      open={open}
      onClose={onClose}
      anchorRect={anchorRect}
      triggerEl={triggerEl}
      width={756}
      maxHeight={590}
      backdrop="none"
      dir={isAr ? "rtl" : "ltr"}
      ariaLabel={
        isAr
          ? "مكتبة القوالب الكمّية وخزينة الاستراتيجيات"
          : "Quant Templates & Strategy Vault Picker"
      }
    >
      {/* SOLID OBSIDIAN HEADER */}
      <div
        className="shrink-0 border-b border-white/[0.08] px-4 pb-3 pt-3.5 text-q-surface"
        style={{
          backgroundColor: "#0B0F14",
          backgroundImage:
            "linear-gradient(135deg, #0B0F14 0%, #101925 65%, #0D1624 100%)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Segmented Source Switch */}
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] p-0.5">
            <button
              type="button"
              onClick={() => {
                setTab("templates");
                setSelectedIdx(0);
              }}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                tab === "templates"
                  ? "bg-q-azure text-white shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>
                {isAr
                  ? `القوالب الكمّية (${modules.length})`
                  : `Quant Templates (${modules.length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("vault");
                setSelectedIdx(0);
              }}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                tab === "vault"
                  ? "bg-q-azure text-white shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5" />
              <span>
                {isAr
                  ? `خزينة استراتيجياتي (${strategies.length})`
                  : `My Vault (${strategies.length})`}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300 sm:inline-flex">
              <Zap className="h-2.5 w-2.5" />
              {isAr ? "تشغيل تلقائي فوري" : "Auto-Run Active"}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white"
              aria-label={isAr ? "إغلاق" : "Close"}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Search Input + Category Pills */}
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400 start-3" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIdx(0);
              }}
              placeholder={
                isAr
                  ? "ابحث بالاسم أو المؤشر (RSI, MACD, ADX, Python, 2222.SR)..."
                  : "Filter by name, indicator (RSI, MACD, ADX), or ticker..."
              }
              className="w-full rounded-full border border-white/12 bg-white/[0.06] py-1.5 pe-3 ps-8 text-xs text-white placeholder:text-slate-400 focus:border-q-azure focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {categories.map((c) => {
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCategory(c.id);
                    setSelectedIdx(0);
                  }}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    active
                      ? "bg-q-powder text-q-obsidian"
                      : "bg-white/[0.06] text-slate-300 hover:bg-white/12 hover:text-white"
                  }`}
                >
                  {isAr ? c.ar : c.en}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* MASTER–DETAIL SPLIT STAGE */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-q-slate/80 overflow-hidden sm:grid-cols-12 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse">
        {/* START PANE: Scannable Strategy List (5 cols) */}
        <div
          ref={listContainerRef}
          className="flex max-h-[220px] flex-col gap-1 overflow-y-auto bg-q-canvas/75 p-2.5 sm:col-span-5 sm:max-h-none"
        >
          {tab === "templates" ? (
            filteredModules.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-xs text-q-inkMuted">
                <Search className="mb-2 h-5 w-5 opacity-40" />
                {isAr
                  ? "لا توجد قوالب مطابقة للبحث"
                  : "No matching quant templates"}
              </div>
            ) : (
              filteredModules.map((mod, idx) => {
                const isHighlighted = idx === selectedIdx;
                const isLoaded = activeTemplateSlug === mod.slug;
                const diff = difficultyMeta(mod.difficulty);
                return (
                  <div
                    key={mod.slug}
                    data-picker-idx={idx}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => setSelectedIdx(idx)}
                    onDoubleClick={() => {
                      onSelectTemplate(mod, false);
                      onClose();
                    }}
                    className={`group relative flex cursor-pointer items-start justify-between gap-2 rounded-2xl border p-2.5 text-start transition ${
                      isHighlighted
                        ? "border-q-azure bg-q-surface shadow-sm ring-1 ring-q-azure/20"
                        : "border-transparent bg-transparent hover:border-q-slate hover:bg-q-surface/70"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                            mod.mode === "python"
                              ? "bg-amber-500/15 text-amber-700"
                              : "bg-q-subtle text-q-azureDeep"
                          }`}
                        >
                          {mod.mode === "python" ? (
                            <Terminal className="h-2.5 w-2.5" />
                          ) : (
                            <Code2 className="h-2.5 w-2.5" />
                          )}
                          {mod.mode === "python" ? "PY" : "DSL"}
                        </span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${diff.dot}`}
                          title={diff.label}
                        />
                        <span
                          dir="ltr"
                          className="font-mono text-[10px] font-medium text-q-inkMuted"
                        >
                          {mod.default_ticker}
                        </span>
                        {isLoaded && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-q-positiveBg px-1.5 py-0.5 text-[9px] font-semibold text-q-positive">
                            <Check className="h-2.5 w-2.5" />
                            {isAr ? "نشط" : "Active"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs font-semibold text-q-obsidian">
                        {isAr ? mod.title_ar : mod.title_en}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-q-inkSecondary">
                        {isAr ? mod.summary_ar : mod.summary_en}
                      </p>
                    </div>

                    {/* 1-Click Quick Load & Run Trigger */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTemplate(mod, false);
                        onClose();
                      }}
                      title={
                        isAr
                          ? `تحميل وتشغيل على ${activeTicker}`
                          : `Load & Run on ${activeTicker}`
                      }
                      className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                        isHighlighted
                          ? "border-q-azure bg-q-azure text-white shadow-sm hover:bg-q-azureDeep"
                          : "border-q-slate bg-q-surface text-q-inkMuted opacity-0 group-hover:opacity-100 hover:border-q-azure hover:text-q-azure"
                      }`}
                    >
                      <Play className="h-3 w-3 fill-current" />
                    </button>
                  </div>
                );
              })
            )
          ) : filteredStrategies.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-xs text-q-inkMuted">
              <FolderKanban className="mb-2 h-5 w-5 opacity-40" />
              {isAr
                ? "لا توجد استراتيجيات محفوظة مطابقة"
                : "No matching saved strategies"}
            </div>
          ) : (
            filteredStrategies.map((strat, idx) => {
              const isHighlighted = idx === selectedIdx;
              const isLoaded = activeStrategyName === strat.name;
              const verNum =
                strat.latest_version?.version_number ??
                strat.version_count ??
                1;
              return (
                <div
                  key={strat.id}
                  data-picker-idx={idx}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => setSelectedIdx(idx)}
                  onDoubleClick={() => {
                    onSelectStrategy(strat);
                    onClose();
                  }}
                  className={`group relative flex cursor-pointer items-start justify-between gap-2 rounded-2xl border p-2.5 text-start transition ${
                    isHighlighted
                      ? "border-q-azure bg-q-surface shadow-sm ring-1 ring-q-azure/20"
                      : "border-transparent bg-transparent hover:border-q-slate hover:bg-q-surface/70"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                          strat.mode === "python"
                            ? "bg-amber-500/15 text-amber-700"
                            : "bg-q-subtle text-q-azureDeep"
                        }`}
                      >
                        {strat.mode === "python" ? "PY" : "DSL"}
                      </span>
                      <span
                        dir="ltr"
                        className="rounded bg-q-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-q-inkSecondary"
                      >
                        v{verNum}
                      </span>
                      {isLoaded && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-q-positiveBg px-1.5 py-0.5 text-[9px] font-semibold text-q-positive">
                          <Check className="h-2.5 w-2.5" />
                          {isAr ? "نشط" : "Active"}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-q-obsidian">
                      {strat.name}
                    </p>
                    {strat.description && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-q-inkSecondary">
                        {strat.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectStrategy(strat);
                      onClose();
                    }}
                    title={
                      isAr
                        ? `تحميل وتشغيل على ${activeTicker}`
                        : `Load & Run on ${activeTicker}`
                    }
                    className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition ${
                      isHighlighted
                        ? "border-q-azure bg-q-azure text-white shadow-sm hover:bg-q-azureDeep"
                        : "border-q-slate bg-q-surface text-q-inkMuted opacity-0 group-hover:opacity-100 hover:border-q-azure hover:text-q-azure"
                    }`}
                  >
                    <Play className="h-3 w-3 fill-current" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* END PANE: Live Signal Inspector (7 cols) */}
        <div className="flex min-h-0 flex-col bg-q-surface sm:col-span-7">
          {inspectedModule ? (
            <TemplateInspectorPane
              mod={inspectedModule}
              isAr={isAr}
              activeTicker={activeTicker}
              isStale={isStale}
              difficulty={difficultyMeta(inspectedModule.difficulty)}
              onLoad={(useSuggested) => {
                onSelectTemplate(inspectedModule, useSuggested);
                onClose();
              }}
            />
          ) : inspectedStrategy ? (
            <VaultInspectorPane
              strat={inspectedStrategy}
              isAr={isAr}
              activeTicker={activeTicker}
              isStale={isStale}
              onLoad={() => {
                onSelectStrategy(inspectedStrategy);
                onClose();
              }}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-xs text-q-inkMuted">
              <Sparkles className="mb-2 h-6 w-6 text-q-azure/50" />
              {isAr
                ? "اختر استراتيجية من القائمة لمعاينة مخطط الإشارات والكود"
                : "Select a strategy from the list to inspect its signal schematic and rules"}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Keyboard Hint Footer */}
      <div className="hidden shrink-0 items-center justify-between border-t border-q-slate/70 bg-q-canvas/80 px-4 py-1.5 text-[10px] text-q-inkMuted sm:flex">
        <div className="flex items-center gap-3">
          <span>
            <kbd className="rounded border border-q-slate bg-q-surface px-1 py-0.5 font-mono text-[9px]">
              ↑↓
            </kbd>{" "}
            {isAr ? "معاينة" : "Inspect"}
          </span>
          <span>
            <kbd className="rounded border border-q-slate bg-q-surface px-1 py-0.5 font-mono text-[9px]">
              Enter
            </kbd>{" "}
            {isAr ? "تحميل وتشغيل فوري" : "Load & Auto-Run"}
          </span>
          <span>
            <kbd className="rounded border border-q-slate bg-q-surface px-1 py-0.5 font-mono text-[9px]">
              Esc
            </kbd>{" "}
            {isAr ? "إغلاق" : "Close"}
          </span>
        </div>
        <span className="font-mono text-[10px]" dir="ltr">
          {activeTicker} · {isAr ? "الرمز النشط" : "Active Symbol"}
        </span>
      </div>
    </AnchoredSurface>
  );
}

/* ---------- Template Inspector Pane ---------- */
function TemplateInspectorPane({
  mod,
  isAr,
  activeTicker,
  isStale,
  difficulty,
  onLoad,
}: {
  mod: LearningModule;
  isAr: boolean;
  activeTicker: string;
  isStale: boolean;
  difficulty: { dot: string; label: string; pill: string };
  onLoad: (useSuggestedTicker: boolean) => void;
}) {
  const resolved = useMemo(() => resolveTemplateRules(mod), [mod]);
  const schematicKey = resolveStrategySchematicKey({
    slug: mod.slug,
    name: mod.title_en,
    category: mod.category,
    mode: mod.mode,
    code: resolved.entryDsl || resolved.pythonCode,
  });
  const hasDifferentDefaultTicker =
    Boolean(mod.default_ticker) && mod.default_ticker !== activeTicker;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {/* Title + Badges */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-q-obsidian">
              {isAr ? mod.title_ar : mod.title_en}
            </h3>
            <p className="mt-0.5 text-[11px] leading-relaxed text-q-inkSecondary">
              {isAr ? mod.intuition_ar : mod.intuition_en}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${difficulty.pill}`}
            >
              {difficulty.label}
            </span>
            <span
              dir="ltr"
              className="rounded-full border border-q-slate bg-q-canvas px-2 py-0.5 font-mono text-[10px] font-semibold text-q-obsidian"
            >
              {mod.params.length}p
            </span>
          </div>
        </div>

        {/* Live Micro-SVG Signal Schematic */}
        <StrategySchematic schematicKey={schematicKey} isAr={isAr} />

        {/* Recessed Obsidian Rule / Code Preview */}
        {resolved.mode === "dsl" ? (
          <div className="q-code-bay space-y-1.5 p-3 font-mono text-[11px]" dir="ltr">
            <div className="flex items-start gap-2">
              <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                ENTRY
              </span>
              <code className="break-words text-q-surface">
                {resolved.entryDsl}
              </code>
            </div>
            <div className="flex items-start gap-2 border-t border-white/[0.06] pt-1.5">
              <span className="shrink-0 rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-300">
                EXIT
              </span>
              <code className="break-words text-slate-300">
                {resolved.exitDsl}
              </code>
            </div>
          </div>
        ) : (
          <div className="q-code-bay p-3 font-mono text-[10.5px]" dir="ltr">
            <div className="mb-1.5 flex items-center justify-between text-[9px] text-amber-300">
              <span>PYTHON SDK // generate_signals(df, params)</span>
              <span className="text-slate-400">SANDBOXED</span>
            </div>
            <pre className="max-h-[96px] overflow-auto whitespace-pre-wrap leading-relaxed text-q-powder q-dark-scroll">
              {resolved.pythonCode}
            </pre>
          </div>
        )}

        {/* Amber Pitfall Callout */}
        <div className="flex items-start gap-2 rounded-inner border border-amber-500/25 bg-q-warningBg/70 px-3 py-2 text-[11px] leading-relaxed text-amber-950">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-q-warning" />
          <div>
            <span className="font-semibold">
              {isAr ? "انتبه للمخاطر: " : "Watch out: "}
            </span>
            {isAr ? mod.pitfalls_ar : mod.pitfalls_en}
          </div>
        </div>
      </div>

      {/* Sticky Action Footer */}
      <div className="shrink-0 border-t border-q-slate bg-q-canvas/70 px-4 py-3">
        {isStale && (
          <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-medium text-q-warning">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            {isAr
              ? "لديك تعديلات غير محفوظة في المحرر — التحميل سيستبدلها."
              : "Unsaved editor changes will be replaced on load."}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onLoad(false)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-q-azure px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-q-azureDeep"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>
              {isAr ? (
                <>
                  تحميل وتشغيل على <bdi dir="ltr">{activeTicker}</bdi>
                </>
              ) : (
                <>
                  Load &amp; Run on <bdi dir="ltr">{activeTicker}</bdi>
                </>
              )}
            </span>
          </button>

          {hasDifferentDefaultTicker && (
            <button
              type="button"
              onClick={() => onLoad(true)}
              className="flex items-center gap-1.5 rounded-full border border-q-slate bg-q-surface px-3.5 py-2 text-xs font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle hover:text-q-azureDeep"
              title={
                isAr
                  ? `تحميل القالب وتبديل السهم إلى الرمز المقترح ${mod.default_ticker}`
                  : `Load template and switch symbol to suggested ${mod.default_ticker}`
              }
            >
              <span>{isAr ? "مع الرمز المقترح" : "With"}</span>
              <span dir="ltr" className="font-mono font-semibold text-q-azureDeep">
                {mod.default_ticker}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Saved Vault Strategy Inspector Pane ---------- */
function VaultInspectorPane({
  strat,
  isAr,
  activeTicker,
  isStale,
  onLoad,
}: {
  strat: Strategy;
  isAr: boolean;
  activeTicker: string;
  isStale: boolean;
  onLoad: () => void;
}) {
  const ver = strat.latest_version;
  const schematicKey = resolveStrategySchematicKey({
    name: strat.name,
    category: strat.category,
    mode: strat.mode,
    code: ver?.entry_dsl || ver?.python_code,
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-q-obsidian">{strat.name}</h3>
            {strat.description && (
              <p className="mt-0.5 text-[11px] leading-relaxed text-q-inkSecondary">
                {strat.description}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              dir="ltr"
              className="rounded-full border border-q-powder bg-q-subtle px-2 py-0.5 font-mono text-[10px] font-semibold text-q-azureDeep"
            >
              v{ver?.version_number ?? strat.version_count ?? 1}
            </span>
            <span className="rounded-full border border-q-slate bg-q-canvas px-2 py-0.5 font-mono text-[10px] uppercase text-q-inkSecondary">
              {strat.mode}
            </span>
          </div>
        </div>

        <StrategySchematic schematicKey={schematicKey} isAr={isAr} />

        {strat.mode === "python" && ver?.python_code ? (
          <div className="q-code-bay p-3 font-mono text-[10.5px]" dir="ltr">
            <pre className="max-h-[110px] overflow-auto whitespace-pre-wrap leading-relaxed text-q-powder q-dark-scroll">
              {ver.python_code}
            </pre>
          </div>
        ) : (
          <div className="q-code-bay space-y-1.5 p-3 font-mono text-[11px]" dir="ltr">
            <div className="flex items-start gap-2">
              <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                ENTRY
              </span>
              <code className="break-words text-q-surface">
                {ver?.entry_dsl ?? "—"}
              </code>
            </div>
            <div className="flex items-start gap-2 border-t border-white/[0.06] pt-1.5">
              <span className="shrink-0 rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-rose-300">
                EXIT
              </span>
              <code className="break-words text-slate-300">
                {ver?.exit_dsl ?? "—"}
              </code>
            </div>
          </div>
        )}

        {strat.tags && strat.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {strat.tags.map((t) => (
              <span
                key={t}
                className="rounded-full border border-q-slate bg-q-canvas px-2.5 py-0.5 font-mono text-[10px] text-q-inkSecondary"
              >
                #{t}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-q-slate bg-q-canvas/70 px-4 py-3">
        {isStale && (
          <p className="mb-2 flex items-center gap-1.5 text-[10.5px] font-medium text-q-warning">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            {isAr
              ? "لديك تعديلات غير محفوظة في المحرر — التحميل سيستبدلها."
              : "Unsaved editor changes will be replaced on load."}
          </p>
        )}
        <button
          type="button"
          onClick={onLoad}
          className="flex w-full items-center justify-center gap-1.5 rounded-full bg-q-azure px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-q-azureDeep"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>
            {isAr ? (
              <>
                تحميل من الخزينة وتشغيل على <bdi dir="ltr">{activeTicker}</bdi>
              </>
            ) : (
              <>
                Load from Vault &amp; Run on <bdi dir="ltr">{activeTicker}</bdi>
              </>
            )}
          </span>
        </button>
      </div>
    </div>
  );
}
