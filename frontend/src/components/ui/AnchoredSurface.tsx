import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export interface AnchorRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export function captureAnchorRect(
  el: EventTarget | HTMLElement | null | undefined
): AnchorRect | null {
  if (!el || !(el instanceof HTMLElement)) return null;
  const r = el.getBoundingClientRect();
  return {
    top: r.top,
    left: r.left,
    right: r.right,
    bottom: r.bottom,
    width: r.width,
    height: r.height,
  };
}

interface AnchoredSurfaceProps {
  open: boolean;
  onClose: () => void;
  anchorRect: AnchorRect | null;
  width?: number;
  maxHeight?: number;
  ariaLabel: string;
  /** "dim" = modal backdrop with blur (default); "none" = non-blocking inspector popover */
  backdrop?: "dim" | "none";
  /** Skip full bloom + origin ripple when switching immediately between adjacent triggers */
  instant?: boolean;
  /** Optional live trigger element for non-blocking click-outside & live scroll tracking */
  triggerEl?: HTMLElement | null;
  /** Optional text direction on the portaled dialog */
  dir?: "rtl" | "ltr";
  /** Optional z-index Tailwind class (default "z-50") */
  zIndexClass?: string;
  children: ReactNode;
}

/**
 * Origin-Aware Spatial Surface (Quintal Popover Engine).
 *
 * Replaces full-height side drawers and crude hand-rolled portals across the workbench:
 * - Portals to document.body so ancestor overflow/transform never clips it
 * - Computes exact placement from the clicked trigger's DOMRect (with measured height auto-flip)
 * - Clamps cleanly inside the viewport (RTL & LTR safe)
 * - Supports both dimmed modal surfaces ("dim") and non-blocking inline inspectors ("none")
 * - Animates GPU transform/opacity from the exact trigger `transform-origin`
 * - Renders a precision SVG vector caret tethering the surface to the trigger
 */
export function AnchoredSurface({
  open,
  onClose,
  anchorRect,
  width = 520,
  maxHeight = 680,
  ariaLabel,
  backdrop = "dim",
  instant = false,
  triggerEl = null,
  dir,
  zIndexClass = "z-50",
  children,
}: AnchoredSurfaceProps) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [liveRect, setLiveRect] = useState<AnchorRect | null>(anchorRect);
  const [measuredHeight, setMeasuredHeight] = useState<number | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1440,
    h: typeof window !== "undefined" ? window.innerHeight : 900,
  }));
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (anchorRect) setLiveRect(anchorRect);
    else if (!triggerEl) setLiveRect(null);
  }, [anchorRect, triggerEl]);

  // Smooth enter/exit lifecycle so exit spring animation completes before unmount
  useEffect(() => {
    if (open) {
      setMounted(true);
      setClosing(false);
    } else if (mounted) {
      setClosing(true);
      const timer = window.setTimeout(() => {
        setMounted(false);
        setClosing(false);
      }, 155);
      return () => window.clearTimeout(timer);
    }
  }, [open, mounted]);

  // Keep viewport metrics and live trigger position synced on resize / scroll
  useLayoutEffect(() => {
    if (!mounted) return;
    const syncLayout = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (triggerEl) {
        const next = captureAnchorRect(triggerEl);
        if (next) setLiveRect(next);
      }
    };
    syncLayout();
    window.addEventListener("resize", syncLayout);
    if (backdrop === "none" && triggerEl) {
      window.addEventListener("scroll", syncLayout, true);
    }
    return () => {
      window.removeEventListener("resize", syncLayout);
      if (backdrop === "none" && triggerEl) {
        window.removeEventListener("scroll", syncLayout, true);
      }
    };
  }, [mounted, backdrop, triggerEl]);

  // Measure actual rendered panel height so auto-flip above sits flush with the trigger
  useLayoutEffect(() => {
    if (!mounted || !panelRef.current) return;
    const el = panelRef.current;
    const updateHeight = () => {
      const h = el.offsetHeight;
      if (h > 0) setMeasuredHeight(h);
    };
    updateHeight();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(updateHeight);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [mounted, children]);

  // Escape to close
  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mounted, onClose]);

  // Click-outside dismissal for non-blocking inspector mode (backdrop="none")
  useEffect(() => {
    if (!mounted || backdrop !== "none") return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (triggerEl?.contains(target)) return;
      onClose();
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [mounted, backdrop, triggerEl, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  const MARGIN = 14;
  const GAP = 11;
  const resolvedWidth = Math.min(width, viewport.w - MARGIN * 2);
  const resolvedMaxHeight = Math.min(maxHeight, viewport.h - MARGIN * 2);
  const effectiveAnchor = liveRect ?? anchorRect;

  let top = Math.max(MARGIN, Math.round((viewport.h - resolvedMaxHeight) / 2));
  let left = Math.round((viewport.w - resolvedWidth) / 2);
  let originX = resolvedWidth / 2;
  let originY = 0;
  let placement: "below" | "above" | "center" = "center";

  if (effectiveAnchor) {
    const cx = effectiveAnchor.left + effectiveAnchor.width / 2;
    const spaceBelow = viewport.h - effectiveAnchor.bottom - MARGIN - GAP;
    const spaceAbove = effectiveAnchor.top - MARGIN - GAP;
    const neededHeight = measuredHeight ?? Math.min(resolvedMaxHeight, 340);

    // Open below if it fits or if below has more room than above
    const openBelow = spaceBelow >= neededHeight || spaceBelow >= spaceAbove;
    placement = openBelow ? "below" : "above";

    // Horizontal positioning: align centered to trigger, then clamp inside viewport
    const idealLeft = cx - resolvedWidth / 2;
    left = Math.max(MARGIN, Math.min(viewport.w - resolvedWidth - MARGIN, idealLeft));

    // Exact origin inside panel for spring bloom + SVG caret position
    originX = Math.max(24, Math.min(resolvedWidth - 24, cx - left));

    if (openBelow) {
      top = Math.max(
        MARGIN,
        Math.min(viewport.h - Math.min(neededHeight, 260) - MARGIN, effectiveAnchor.bottom + GAP)
      );
      originY = 0;
    } else {
      const clampedH = Math.min(neededHeight, Math.max(220, spaceAbove));
      top = Math.max(MARGIN, effectiveAnchor.top - GAP - clampedH);
      originY = clampedH;
    }
  }

  const maxAvailableHeight =
    placement === "below"
      ? Math.max(220, Math.min(resolvedMaxHeight, viewport.h - top - MARGIN))
      : placement === "above" && effectiveAnchor
        ? Math.max(220, Math.min(resolvedMaxHeight, effectiveAnchor.top - GAP - MARGIN))
        : resolvedMaxHeight;

  const enterOffsetY = placement === "above" ? "8px" : "-8px";
  const animClass = closing
    ? "q-pop-exit"
    : instant
      ? "q-pop-enter-instant"
      : "q-pop-enter";

  const panelNode = (
    <div
      ref={panelRef}
      dir={dir}
      role="dialog"
      aria-modal={backdrop === "dim" ? "true" : "false"}
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      className={`fixed ${zIndexClass} flex flex-col rounded-3xl border border-q-slate/95 bg-q-surface shadow-[0_24px_70px_-18px_rgba(11,15,20,0.32),0_2px_6px_rgba(11,15,20,0.06)] ring-1 ring-q-obsidian/[0.04] ${animClass}`}
      style={
        {
          top,
          left,
          width: resolvedWidth,
          maxHeight: maxAvailableHeight,
          transformOrigin: `${Math.round(originX)}px ${Math.round(originY)}px`,
          "--q-pop-y": enterOffsetY,
        } as React.CSSProperties
      }
    >
      {/* Precision SVG Vector Caret tethered to the exact clicked trigger */}
      {placement !== "center" && (
        <svg
          aria-hidden="true"
          width="22"
          height="11"
          viewBox="0 0 22 11"
          className={`pointer-events-none absolute z-10 ${
            placement === "below" ? "-top-[10px]" : "-bottom-[10px] rotate-180"
          }`}
          style={{ left: Math.round(originX - 11) }}
        >
          <path
            d="M1 11 L9.2 2.2 C10.2 1.1 11.8 1.1 12.8 2.2 L21 11 Z"
            fill={backdrop === "none" ? "#EAF4FF" : "#F4F9FF"}
          />
          <path
            d="M1 10.5 L9.2 2.1 C10.2 1.1 11.8 1.1 12.8 2.1 L21 10.5"
            fill="none"
            stroke="#CDDCE8"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Inner clipped content container */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl">
        {children}
      </div>
    </div>
  );

  if (backdrop === "none") {
    return createPortal(panelNode, document.body);
  }

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} ${
        closing ? "q-backdrop-exit" : "q-backdrop-enter"
      } bg-q-obsidian/28 backdrop-blur-[3px]`}
      onClick={onClose}
    >
      {/* Subtle origin pulse halo at the clicked button */}
      {effectiveAnchor && !closing && !instant && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-full bg-q-azure/25 q-origin-ripple"
          style={{
            left: effectiveAnchor.left + effectiveAnchor.width / 2 - 18,
            top: effectiveAnchor.top + effectiveAnchor.height / 2 - 18,
            width: 36,
            height: 36,
          }}
        />
      )}
      {panelNode}
    </div>,
    document.body
  );
}
