import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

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
  children: ReactNode;
}

/**
 * Origin-Aware Spatial Surface (Quintal Popover Engine).
 *
 * Replaces full-height side drawers across the entire workbench:
 * - Computes exact placement from the clicked trigger's DOMRect
 * - Clamps cleanly inside the viewport (RTL & LTR safe)
 * - Auto-flips above/below when near screen edges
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
  children,
}: AnchoredSurfaceProps) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== "undefined" ? window.innerWidth : 1440,
    h: typeof window !== "undefined" ? window.innerHeight : 900,
  }));
  const panelRef = useRef<HTMLDivElement>(null);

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

  // Keep viewport metrics live on resize
  useLayoutEffect(() => {
    if (!mounted) return;
    const onResize = () =>
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [mounted]);

  // Escape to close
  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mounted, onClose]);

  if (!mounted) return null;

  const MARGIN = 16;
  const GAP = 12;
  const resolvedWidth = Math.min(width, viewport.w - MARGIN * 2);
  const resolvedMaxHeight = Math.min(maxHeight, viewport.h - MARGIN * 2);

  let top = Math.max(MARGIN, Math.round((viewport.h - resolvedMaxHeight) / 2));
  let left = Math.round((viewport.w - resolvedWidth) / 2);
  let originX = resolvedWidth / 2;
  let originY = 0;
  let placement: "below" | "above" | "center" = "center";

  if (anchorRect) {
    const cx = anchorRect.left + anchorRect.width / 2;
    const spaceBelow = viewport.h - anchorRect.bottom - MARGIN - GAP;
    const spaceAbove = anchorRect.top - MARGIN - GAP;

    // Prefer opening below unless top has significantly more room and bottom is tight
    const openBelow = spaceBelow >= 340 || spaceBelow >= spaceAbove;
    placement = openBelow ? "below" : "above";

    // Horizontal positioning: align centered to trigger, then clamp inside viewport
    const idealLeft = cx - resolvedWidth / 2;
    left = Math.max(MARGIN, Math.min(viewport.w - resolvedWidth - MARGIN, idealLeft));

    // Exact origin inside panel for spring bloom + SVG caret position
    originX = Math.max(28, Math.min(resolvedWidth - 28, cx - left));

    if (openBelow) {
      top = Math.min(
        viewport.h - Math.min(resolvedMaxHeight, 320) - MARGIN,
        anchorRect.bottom + GAP
      );
      originY = 0;
    } else {
      const estHeight = Math.min(resolvedMaxHeight, spaceAbove);
      top = Math.max(MARGIN, anchorRect.top - GAP - estHeight);
      originY = estHeight;
    }
  }

  const maxAvailableHeight =
    placement === "below"
      ? Math.max(280, Math.min(resolvedMaxHeight, viewport.h - top - MARGIN))
      : placement === "above" && anchorRect
        ? Math.max(280, Math.min(resolvedMaxHeight, anchorRect.top - GAP - MARGIN))
        : resolvedMaxHeight;

  const enterOffsetY = placement === "above" ? "10px" : "-10px";

  return (
    <div
      className={`fixed inset-0 z-50 ${
        closing ? "q-backdrop-exit" : "q-backdrop-enter"
      } bg-q-obsidian/28 backdrop-blur-[3px]`}
      onClick={onClose}
    >
      {/* Subtle origin pulse halo at the clicked button */}
      {anchorRect && !closing && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-full bg-q-azure/25 q-origin-ripple"
          style={{
            left: anchorRect.left + anchorRect.width / 2 - 18,
            top: anchorRect.top + anchorRect.height / 2 - 18,
            width: 36,
            height: 36,
          }}
        />
      )}

      {/* Origin-Anchored Floating Surface */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        onClick={(e) => e.stopPropagation()}
        className={`fixed flex flex-col rounded-3xl border border-q-slate/95 bg-q-surface shadow-[0_28px_80px_-18px_rgba(11,15,20,0.34),0_2px_6px_rgba(11,15,20,0.06)] ${
          closing ? "q-pop-exit" : "q-pop-enter"
        }`}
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
              fill="#F4F9FF"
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
    </div>
  );
}
