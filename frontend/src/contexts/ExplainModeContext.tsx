import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const STORAGE_EXPLAIN_KEY = "quintal:explainMode:v1";
const STORAGE_TOUR_DONE_KEY = "quintal:tourDone:v1";

interface ExplainModeContextValue {
  explainMode: boolean;
  setExplainMode: (enabled: boolean) => void;
  toggleExplainMode: () => void;
  playbookOpen: boolean;
  setPlaybookOpen: (open: boolean) => void;
  tourActive: boolean;
  tourStep: number;
  tourCompleted: boolean;
  startTour: () => void;
  nextTourStep: () => void;
  prevTourStep: () => void;
  endTour: (markDone?: boolean) => void;
  /** Singleton active Explainable concept card key */
  activeConceptKey: string | null;
  /** True when switching directly from another open concept card (instant transition) */
  instantConceptSwitch: boolean;
  openConceptCard: (key: string) => void;
  closeConceptCard: (key?: string) => void;
}

const ExplainModeContext = createContext<ExplainModeContextValue | null>(null);

export const TOTAL_TOUR_STEPS = 4;

export function ExplainModeProvider({ children }: { children: ReactNode }) {
  const [explainMode, setExplainModeState] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_EXPLAIN_KEY) === "1";
    } catch {
      return false;
    }
  });

  const [tourCompleted, setTourCompleted] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_TOUR_DONE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const [playbookOpen, setPlaybookOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [activeConceptKey, setActiveConceptKey] = useState<string | null>(null);
  const [instantConceptSwitch, setInstantConceptSwitch] = useState(false);
  const lastClosedAtRef = useRef<number>(0);

  const openConceptCard = useCallback((key: string) => {
    setActiveConceptKey((prev) => {
      const switchingFromOpen = prev !== null && prev !== key;
      const recentlyClosed = Date.now() - lastClosedAtRef.current < 320;
      setInstantConceptSwitch(switchingFromOpen || recentlyClosed);
      return key;
    });
  }, []);

  const closeConceptCard = useCallback((key?: string) => {
    setActiveConceptKey((prev) => {
      if (key && prev !== key) return prev;
      if (prev !== null) {
        lastClosedAtRef.current = Date.now();
      }
      return null;
    });
  }, []);

  const setExplainMode = useCallback((enabled: boolean) => {
    setExplainModeState(enabled);
    if (!enabled) setActiveConceptKey(null);
    try {
      window.localStorage.setItem(STORAGE_EXPLAIN_KEY, enabled ? "1" : "0");
    } catch {
      // Ignore storage quota / private mode errors
    }
  }, []);

  const toggleExplainMode = useCallback(() => {
    setExplainModeState((prev) => {
      const next = !prev;
      if (!next) setActiveConceptKey(null);
      try {
        window.localStorage.setItem(STORAGE_EXPLAIN_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const startTour = useCallback(() => {
    setPlaybookOpen(false);
    setActiveConceptKey(null);
    setTourStep(0);
    setTourActive(true);
  }, []);

  const endTour = useCallback((markDone = true) => {
    setTourActive(false);
    if (markDone) {
      setTourCompleted(true);
      try {
        window.localStorage.setItem(STORAGE_TOUR_DONE_KEY, "1");
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const nextTourStep = useCallback(() => {
    setTourStep((prev) => {
      if (prev >= TOTAL_TOUR_STEPS - 1) {
        endTour(true);
        return 0;
      }
      return prev + 1;
    });
  }, [endTour]);

  const prevTourStep = useCallback(() => {
    setTourStep((prev) => Math.max(0, prev - 1));
  }, []);

  // Global Shift+? shortcut to toggle Explain Mode cleanly (ignoring inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const inInput = tag === "input" || tag === "textarea" || tag === "select";
      if (!inInput && e.key === "?" && e.shiftKey) {
        e.preventDefault();
        toggleExplainMode();
      } else if (e.key === "Escape") {
        if (tourActive) endTour(false);
        if (playbookOpen) setPlaybookOpen(false);
        if (activeConceptKey) closeConceptCard();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleExplainMode, tourActive, endTour, playbookOpen, activeConceptKey, closeConceptCard]);

  return (
    <ExplainModeContext.Provider
      value={{
        explainMode,
        setExplainMode,
        toggleExplainMode,
        playbookOpen,
        setPlaybookOpen,
        tourActive,
        tourStep,
        tourCompleted,
        startTour,
        nextTourStep,
        prevTourStep,
        endTour,
        activeConceptKey,
        instantConceptSwitch,
        openConceptCard,
        closeConceptCard,
      }}
    >
      {children}
    </ExplainModeContext.Provider>
  );
}

export function useExplainMode() {
  const ctx = useContext(ExplainModeContext);
  if (!ctx) throw new Error("useExplainMode must be used within ExplainModeProvider");
  return ctx;
}
