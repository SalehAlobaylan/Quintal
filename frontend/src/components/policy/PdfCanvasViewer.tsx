import { useCallback, useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  FileText,
  Highlighter,
  History,
  Layers,
  Loader2,
  Maximize2,
  PanelLeftClose,
  PanelRightClose,
  StickyNote,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { DocCitation, PolicyDocumentMeta } from "@/api/policyDocs";
import { policyDocsApi } from "@/api/policyDocs";

// Single-line new URL(..., import.meta.url) worker binding (Vite 6 safe)
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export interface PdfHitStepper {
  current: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
}

interface PdfCanvasViewerProps {
  docMeta: PolicyDocumentMeta | null;
  pageNumber: number;
  onPageChange: (page: number) => void;
  activeCitation: DocCitation | null;
  pageText?: string;
  pageVerdict?: string;
  isAr: boolean;
  fitWidthTrigger?: number;
  hitStepper?: PdfHitStepper | null;
  onToggleLanguagePair?: () => void;
  onToggleVintagePair?: () => void;
  onSaveSelection?: (quote: string, mode: "highlight" | "note") => void;
  onCollapsePreview?: () => void;
}

const KIND_BADGE: Record<string, { label: string; color: string }> = {
  target: { label: "TGT", color: "bg-q-azure text-white" },
  actual: { label: "ACT", color: "bg-q-positive text-white" },
  baseline: { label: "BASE", color: "bg-q-obsidian text-q-surface" },
  user_note: { label: "NOTE", color: "bg-q-warning text-white" },
  search: { label: "HIT", color: "bg-q-azureDeep text-white" },
  policy: { label: "POL", color: "bg-q-azure text-white" },
};

interface SelectionMenu {
  text: string;
  x: number;
  y: number;
}

export function PdfCanvasViewer({
  docMeta,
  pageNumber,
  onPageChange,
  activeCitation,
  pageText,
  pageVerdict,
  isAr,
  fitWidthTrigger = 0,
  hitStepper,
  onToggleLanguagePair,
  onToggleVintagePair,
  onSaveSelection,
  onCollapsePreview,
}: PdfCanvasViewerProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);
  const textLayerTaskRef = useRef<pdfjsLib.TextLayer | null>(null);

  const [fitMode, setFitMode] = useState<"width" | "manual">("width");
  const [manualScale, setManualScale] = useState<number>(1.0);
  const [computedScale, setComputedScale] = useState<number>(1.0);
  const [containerWidth, setContainerWidth] = useState<number>(640);
  const [basePageWidth, setBasePageWidth] = useState<number>(595);

  const [totalPages, setTotalPages] = useState<number>(docMeta?.page_count ?? 1);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(false);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showHighlights, setShowHighlights] = useState<boolean>(true);
  const [showTextDrawer, setShowTextDrawer] = useState<boolean>(false);
  const [pulseKey, setPulseKey] = useState<number>(0);
  const [pageInput, setPageInput] = useState<string>(String(pageNumber));
  const [selectionMenu, setSelectionMenu] = useState<SelectionMenu | null>(null);
  const [copiedQuote, setCopiedQuote] = useState<boolean>(false);

  const effectiveScale =
    fitMode === "width"
      ? Math.max(0.55, Math.min(2.0, Number(((containerWidth - 36) / Math.max(200, basePageWidth)).toFixed(3))))
      : manualScale;

  // Toggle fit-to-width when triggered by keyboard shortcut 'f'
  useEffect(() => {
    if (fitWidthTrigger > 0) {
      setFitMode("width");
    }
  }, [fitWidthTrigger]);

  // Measure PDF viewport container width via ResizeObserver (works seamlessly with resizable panes)
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 120) setContainerWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setPageInput(String(pageNumber));
    setSelectionMenu(null);
  }, [pageNumber, docMeta?.slug]);

  useEffect(() => {
    if (activeCitation) {
      setPulseKey((k) => k + 1);
    }
  }, [activeCitation?.id, activeCitation?.page]);

  // Load PDF document via HTTP Byte-Range streaming
  useEffect(() => {
    if (!docMeta) return;
    let cancelled = false;
    setLoadingDoc(true);
    setLoadError(null);

    const url = policyDocsApi.pdfFileUrl(docMeta.slug);
    const loadingTask = pdfjsLib.getDocument({
      url,
      cMapUrl: "/pdfjs/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/pdfjs/standard_fonts/",
      rangeChunkSize: 256 * 1024,
      disableAutoFetch: true,
      disableStream: false,
    });

    loadingTask.promise
      .then((pdf) => {
        if (cancelled) {
          void pdf.cleanup();
          return;
        }
        if (pdfDocRef.current) {
          void pdfDocRef.current.cleanup();
        }
        pdfDocRef.current = pdf;
        setTotalPages(pdf.numPages);
        setLoadingDoc(false);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err?.message || "Failed to load PDF stream");
          setLoadingDoc(false);
        }
      });

    return () => {
      cancelled = true;
      void loadingTask.destroy();
    };
  }, [docMeta?.slug]);

  // Render active page + selectable PDF.js TextLayer with DPR cap (<= 2)
  useEffect(() => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    const textLayerEl = textLayerRef.current;
    if (!pdf || !canvas || loadingDoc) return;

    let cancelled = false;
    const safePage = Math.max(1, Math.min(pageNumber, pdf.numPages));
    setRenderingPage(true);

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore cancellation
      }
      renderTaskRef.current = null;
    }
    if (textLayerTaskRef.current) {
      try {
        textLayerTaskRef.current.cancel();
      } catch {
        // ignore cancellation
      }
      textLayerTaskRef.current = null;
    }

    pdf
      .getPage(safePage)
      .then(async (page) => {
        if (cancelled) return;
        const baseVp = page.getViewport({ scale: 1 });
        if (Math.abs(baseVp.width - basePageWidth) > 2) {
          setBasePageWidth(baseVp.width);
        }

        const scaleToUse =
          fitMode === "width"
            ? Math.max(0.55, Math.min(2.0, Number(((containerWidth - 36) / Math.max(200, baseVp.width)).toFixed(3))))
            : manualScale;
        setComputedScale(scaleToUse);

        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = page.getViewport({ scale: scaleToUse });
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const transform = outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;
        const renderTask = page.render({
          canvas,
          canvasContext: ctx,
          viewport,
          transform,
        });
        renderTaskRef.current = renderTask;
        await renderTask.promise;

        if (cancelled) return;

        // Mount selectable TextLayer over the canvas
        if (textLayerEl) {
          textLayerEl.innerHTML = "";
          textLayerEl.style.width = `${Math.floor(viewport.width)}px`;
          textLayerEl.style.height = `${Math.floor(viewport.height)}px`;
          textLayerEl.style.setProperty("--scale-factor", String(scaleToUse));
          try {
            const textContent = await page.getTextContent();
            if (cancelled) return;
            const tl = new pdfjsLib.TextLayer({
              textContentSource: textContent,
              container: textLayerEl,
              viewport,
            });
            textLayerTaskRef.current = tl;
            await tl.render();
          } catch {
            // Non-fatal: scanned/cover pages may have empty text layers
          }
        }
      })
      .then(() => {
        if (!cancelled) setRenderingPage(false);
      })
      .catch((err) => {
        if (!cancelled && err?.name !== "RenderingCancelledException") {
          setRenderingPage(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [docMeta?.slug, pageNumber, effectiveScale, loadingDoc]);

  const activeOverlays =
    showHighlights &&
    activeCitation &&
    docMeta &&
    activeCitation.doc_slug === docMeta.slug &&
    activeCitation.page === pageNumber
      ? activeCitation.rects
      : [];

  // Auto-scroll smoothly to active citation y1 once page finishes rendering
  useEffect(() => {
    if (renderingPage || loadingDoc || activeOverlays.length === 0) return;
    const scroller = viewportRef.current;
    const pageBox = pageContainerRef.current;
    if (!scroller || !pageBox) return;

    const firstRect = activeOverlays[0];
    const targetY = Math.max(0, firstRect.y1 * pageBox.clientHeight - scroller.clientHeight * 0.28);
    scroller.scrollTo({ top: targetY, behavior: "smooth" });
  }, [pulseKey, renderingPage, loadingDoc, activeOverlays.length]);

  const handleTextMouseUp = useCallback(() => {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? "";
    const pageEl = pageContainerRef.current;
    if (!text || text.length < 3 || !sel || sel.rangeCount === 0 || !pageEl) {
      setSelectionMenu(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!pageEl.contains(range.commonAncestorContainer)) {
      setSelectionMenu(null);
      return;
    }
    const rect = range.getBoundingClientRect();
    const pageRect = pageEl.getBoundingClientRect();
    const x = Math.max(72, Math.min(pageRect.width - 72, rect.left - pageRect.left + rect.width / 2));
    const y = Math.max(44, rect.top - pageRect.top - 8);
    setSelectionMenu({ text, x, y });
  }, []);

  const handleCopyCited = () => {
    if (!selectionMenu || !docMeta) return;
    const cited = `"${selectionMenu.text}" — [${docMeta.slug}, p.${pageNumber}]`;
    void navigator.clipboard.writeText(cited);
    setCopiedQuote(true);
    window.setTimeout(() => {
      setCopiedQuote(false);
      setSelectionMenu(null);
      window.getSelection()?.removeAllRanges();
    }, 900);
  };

  const handleSaveSelected = (mode: "highlight" | "note") => {
    if (!selectionMenu) return;
    onSaveSelection?.(selectionMenu.text, mode);
    setSelectionMenu(null);
    window.getSelection()?.removeAllRanges();
  };

  const badgeInfo = activeCitation
    ? KIND_BADGE[activeCitation.kind] || KIND_BADGE.policy
    : KIND_BADGE.policy;

  const commitPageJump = () => {
    const parsed = parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      onPageChange(Math.max(1, Math.min(parsed, totalPages)));
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-q-slate bg-q-canvas shadow-sm">
      {/* Slim Sticky PDF Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-q-slate bg-q-surface/95 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
            disabled={pageNumber <= 1}
            className="rounded-lg border border-q-slate bg-q-canvas p-1.5 text-q-obsidian transition hover:border-q-azure disabled:opacity-35"
            title={isAr ? "الصفحة السابقة ([)" : "Previous page ([)"}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-q-slate bg-q-canvas px-2 py-1 font-mono text-xs tabular-nums">
            <input
              dir="ltr"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={commitPageJump}
              onKeyDown={(e) => e.key === "Enter" && commitPageJump()}
              className="w-10 bg-transparent text-center font-semibold text-q-obsidian focus:outline-none"
              aria-label="Page number"
            />
            <span className="text-q-inkMuted">/ {totalPages}</span>
          </div>

          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, pageNumber + 1))}
            disabled={pageNumber >= totalPages}
            className="rounded-lg border border-q-slate bg-q-canvas p-1.5 text-q-obsidian transition hover:border-q-azure disabled:opacity-35"
            title={isAr ? "الصفحة التالية (])" : "Next page (])"}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>

          {pageVerdict && (
            <span
              className={`ms-0.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                pageVerdict === "ok"
                  ? "bg-q-positiveBg text-q-positive"
                  : "bg-q-warningBg text-q-warning"
              }`}
            >
              {pageVerdict === "ok" ? (isAr ? "مفهرس" : "INDEXED") : "OCR/IMG"}
            </span>
          )}
        </div>

        {/* Quick Vintage (2016↔2025) & Language (AR↔EN) Pair Toggles + Zoom */}
        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleVintagePair && (
            <button
              type="button"
              onClick={onToggleVintagePair}
              className="flex items-center gap-1 rounded-lg border border-q-slate bg-q-canvas px-2 py-1 font-mono text-[10.5px] font-semibold text-q-obsidian transition hover:border-q-azure hover:text-q-azureDeep"
              title={isAr ? "تبديل سريع بين 2016 و 2025 مع حفظ رقم الصفحة" : "Toggle 2016 ↔ 2025 preserving last page"}
            >
              <History className="h-3 w-3 text-q-azure" />
              <span>{docMeta?.slug.includes("2025") ? "2025 → 2016" : "2016 → 2025"}</span>
            </button>
          )}

          {onToggleLanguagePair && (
            <button
              type="button"
              onClick={onToggleLanguagePair}
              className="flex items-center gap-1 rounded-lg border border-q-slate bg-q-canvas px-2 py-1 font-mono text-[10.5px] font-semibold text-q-obsidian transition hover:border-q-azure hover:text-q-azureDeep"
              title={isAr ? "تبديل النسخة بين العربية والإنجليزية" : "Toggle AR ↔ EN pair"}
            >
              <ArrowLeftRight className="h-3 w-3 text-q-azure" />
              <span>{docMeta?.language === "ar" ? "AR → EN" : "EN → AR"}</span>
            </button>
          )}

          <span className="mx-0.5 hidden h-4 w-px bg-q-slate sm:inline-block" />

          <button
            type="button"
            onClick={() => {
              setFitMode("manual");
              setManualScale(Math.max(0.55, Number((computedScale - 0.15).toFixed(2))));
            }}
            className="rounded-lg border border-q-slate bg-q-canvas p-1.5 text-q-inkSecondary hover:border-q-azure hover:text-q-obsidian"
            title={isAr ? "تصغير" : "Zoom out"}
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setFitMode("width")}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10.5px] font-semibold transition ${
              fitMode === "width"
                ? "border-q-azure bg-q-subtle text-q-azureDeep"
                : "border-q-slate bg-q-canvas text-q-obsidian hover:border-q-azure"
            }`}
            title={isAr ? "ملاءمة العرض (f)" : "Fit to width (f)"}
          >
            <Maximize2 className="h-3 w-3" />
            <span dir="ltr">{Math.round(computedScale * 100)}%</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFitMode("manual");
              setManualScale(Math.min(2.0, Number((computedScale + 0.15).toFixed(2))));
            }}
            className="rounded-lg border border-q-slate bg-q-canvas p-1.5 text-q-inkSecondary hover:border-q-azure hover:text-q-obsidian"
            title={isAr ? "تكبير" : "Zoom in"}
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowHighlights((v) => !v)}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
              showHighlights
                ? "border-q-azure bg-q-subtle text-q-azureDeep"
                : "border-q-slate bg-q-canvas text-q-inkSecondary"
            }`}
            title={isAr ? "إظهار/إخفاء تظليل الاستشهادات" : "Toggle citation overlays"}
          >
            <Layers className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowTextDrawer((v) => !v)}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition ${
              showTextDrawer
                ? "border-q-obsidian bg-q-obsidian text-q-surface"
                : "border-q-slate bg-q-canvas text-q-inkSecondary"
            }`}
            title={isAr ? "عرض النص المستخرج للصفحة" : "View extracted page text"}
          >
            <FileText className="h-3.5 w-3.5" />
          </button>

          {onCollapsePreview && (
            <button
              type="button"
              onClick={onCollapsePreview}
              className="flex items-center gap-1 rounded-lg border border-q-slate bg-q-canvas px-2 py-1 text-[11px] font-semibold text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle hover:text-q-azureDeep"
              title={isAr ? "طي معاينة الوثيقة للتركيز على النتائج (d)" : "Collapse document preview to focus on results (d)"}
            >
              {isAr ? (
                <PanelLeftClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightClose className="h-3.5 w-3.5" />
              )}
              <span className="hidden xl:inline">{isAr ? "طي" : "Hide"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Citation Banner + Optional Hit Stepper */}
      {activeCitation && docMeta && activeCitation.doc_slug === docMeta.slug && activeCitation.page === pageNumber && (
        <div className="flex items-center justify-between gap-2 border-b border-q-azure/30 bg-q-subtle/90 px-3.5 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <span className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${badgeInfo.color}`}>
              {badgeInfo.label}
            </span>
            <p className="truncate font-medium text-q-obsidian">
              “{activeCitation.exact_quote}”
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {hitStepper && hitStepper.total > 1 && (
              <div className="flex items-center gap-1 rounded-full border border-q-powder bg-q-surface px-1.5 py-0.5 font-mono text-[10px] text-q-obsidian">
                <button
                  type="button"
                  onClick={hitStepper.onPrev}
                  className="rounded p-0.5 hover:bg-q-subtle"
                  title={isAr ? "النتيجة السابقة (p)" : "Prev hit (p)"}
                >
                  <ChevronLeft className="h-3 w-3" />
                </button>
                <span className="tabular-nums">
                  {hitStepper.current}/{hitStepper.total}
                </span>
                <button
                  type="button"
                  onClick={hitStepper.onNext}
                  className="rounded p-0.5 hover:bg-q-subtle"
                  title={isAr ? "النتيجة التالية (n)" : "Next hit (n)"}
                >
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            )}
            {activeCitation.vintage && (
              <span className="rounded-full bg-q-obsidian px-2 py-0.5 font-mono text-[10px] text-q-powder">
                {activeCitation.vintage}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Recessed Ice Mist PDF Canvas Viewport — strictly dir="ltr" inside .pdf-page */}
      <div
        ref={viewportRef}
        className="relative flex-1 overflow-auto bg-[#DCEBF9]/60 p-4"
        onMouseDown={() => setSelectionMenu(null)}
      >
        {loadError ? (
          <div className="flex h-96 flex-col items-center justify-center gap-2 text-center text-xs text-q-negative">
            <p className="font-semibold">{isAr ? "تعذر تحميل تدفق ملف PDF" : "Unable to stream PDF"}</p>
            <p className="font-mono text-[11px]">{loadError}</p>
          </div>
        ) : (
          <div className="flex min-h-[500px] items-start justify-center">
            <div
              ref={pageContainerRef}
              dir="ltr"
              onMouseUp={handleTextMouseUp}
              className="pdf-page relative inline-block overflow-visible rounded-lg bg-white shadow-lg ring-1 ring-q-slate/80"
            >
              {(loadingDoc || renderingPage) && (
                <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg bg-white/75 backdrop-blur-[1px]">
                  <div className="flex items-center gap-2 rounded-full bg-q-obsidian px-3.5 py-1.5 text-xs font-medium text-q-surface shadow-md">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-q-azure" />
                    <span>
                      {loadingDoc
                        ? isAr
                          ? "جاري بث وثيقة رؤية 2030..."
                          : "Streaming Vision 2030 PDF..."
                        : isAr
                          ? `رسم الصفحة ${pageNumber}...`
                          : `Rendering p.${pageNumber}...`}
                    </span>
                  </div>
                </div>
              )}

              <canvas ref={canvasRef} className="block rounded-lg" />

              {/* Native Selectable PDF.js TextLayer */}
              <div ref={textLayerRef} className="pdf-text-layer" />

              {/* Normalized [0..1] TOPLEFT Click-to-Cite Highlight Overlays */}
              {activeOverlays.map((rect, idx) => (
                <div
                  key={`${pulseKey}-${idx}`}
                  className="q-citation-pulse pointer-events-none absolute z-10 rounded-md border-2 border-q-azure bg-q-azure/15"
                  style={{
                    left: `${rect.x1 * 100}%`,
                    top: `${rect.y1 * 100}%`,
                    width: `${Math.max(4, (rect.x2 - rect.x1) * 100)}%`,
                    height: `${Math.max(3, (rect.y2 - rect.y1) * 100)}%`,
                  }}
                >
                  <span
                    className={`absolute -top-5 left-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold shadow-sm ${badgeInfo.color}`}
                  >
                    {badgeInfo.label} · p.{pageNumber}
                  </span>
                </div>
              ))}

              {/* Floating Selection Action Pill (Highlight · Note · Copy Cited) */}
              {selectionMenu && (
                <div
                  onMouseDown={(e) => e.stopPropagation()}
                  className="absolute z-30 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-full border border-q-obsidianBorder bg-q-obsidian px-2 py-1 text-[11px] font-medium text-q-surface shadow-xl"
                  style={{ left: selectionMenu.x, top: selectionMenu.y }}
                >
                  {onSaveSelection && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSaveSelected("highlight")}
                        className="flex items-center gap-1 rounded-full px-2 py-0.5 transition hover:bg-q-azure hover:text-white"
                      >
                        <Highlighter className="h-3 w-3 text-q-powder" />
                        <span>{isAr ? "تظليل" : "Highlight"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveSelected("note")}
                        className="flex items-center gap-1 rounded-full px-2 py-0.5 transition hover:bg-q-obsidianSurface"
                      >
                        <StickyNote className="h-3 w-3 text-q-powder" />
                        <span>{isAr ? "ملاحظة" : "Note"}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyCited}
                    className="flex items-center gap-1 rounded-full px-2 py-0.5 transition hover:bg-q-obsidianSurface"
                  >
                    {copiedQuote ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3 text-slate-300" />
                    )}
                    <span>{copiedQuote ? (isAr ? "نُسخ" : "Copied") : isAr ? "نسخ موثّق" : "Copy Cited"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Extracted Text Drawer */}
      {showTextDrawer && (
        <div className="max-h-48 overflow-y-auto border-t border-q-slate bg-q-surface p-3.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-q-obsidian">
            <span className="flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5 text-q-azure" />
              {isAr ? `النص المستخرج — صفحة ${pageNumber}` : `Extracted Text — Page ${pageNumber}`}
            </span>
            <span className="font-mono text-[10px] text-q-inkMuted">pypdfium2</span>
          </div>
          <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-q-inkSecondary">
            {pageText?.trim() || (isAr ? "صفحة مصوّرة / غلاف بدون نص رقمي." : "Image/spread page with no digital text.")}
          </pre>
        </div>
      )}
    </div>
  );
}
