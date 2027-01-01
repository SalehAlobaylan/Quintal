import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { LearningTrack } from "@/pages/LearningTrack";

export function LearningLabModal() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const { learningModalOpen, setLearningModalOpen } = useWorkspace();

  const [mounted, setMounted] = useState(learningModalOpen);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (learningModalOpen) {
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
  }, [learningModalOpen, mounted]);

  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLearningModalOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mounted, setLearningModalOpen]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      dir={isAr ? "rtl" : "ltr"}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-q-obsidian/45 p-3 backdrop-blur-[4px] sm:p-5 ${
        closing ? "q-backdrop-exit" : "q-backdrop-enter"
      }`}
      onClick={() => setLearningModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? "المختبر التعليمي الكمّي — قنطار" : "Quintal Quantitative Learning Lab"}
        className={`flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-q-obsidianBorder/60 bg-q-canvas shadow-[0_32px_90px_-20px_rgba(11,15,20,0.55)] ${
          closing ? "q-pop-exit" : "q-pop-enter"
        }`}
        style={
          {
            transformOrigin: "50% 45%",
            "--q-pop-y": "10px",
          } as React.CSSProperties
        }
        onClick={(e) => e.stopPropagation()}
      >
        {/* Solid Deep Obsidian Header Band */}
        <div
          className="flex shrink-0 items-center justify-between gap-3 border-b border-q-obsidianBorder px-5 py-3.5 text-q-surface"
          style={{
            backgroundColor: "#0B0F14",
            backgroundImage:
              "radial-gradient(ellipse 52% 90% at 88% 0%, rgba(37, 132, 245, 0.2) 0%, rgba(11, 15, 20, 0) 72%)",
          }}
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-q-azure/20 text-q-powder">
              <BookOpen className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-white">
                {isAr
                  ? "المختبر التعليمي الكمّي — قنطار"
                  : "Quintal Quantitative Learning Lab"}
              </h2>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? "8 استراتيجيات مرجعية بالمعادلات الرياضية ومنزلقات الاختبار الحي"
                  : "8 canonical strategies with mathematical formulas & live parameter lab"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <kbd
              dir="ltr"
              className="hidden rounded border border-q-obsidianBorder bg-q-obsidianSurface px-1.5 py-0.5 font-mono text-[10px] text-q-powder/80 sm:inline-block"
            >
              Esc
            </kbd>
            <button
              type="button"
              onClick={() => setLearningModalOpen(false)}
              className="rounded-full p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              aria-label={isAr ? "إغلاق" : "Close"}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Learning Track Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          <LearningTrack />
        </div>
      </div>
    </div>,
    document.body
  );
}
