import { createContext, useContext, useState, type ReactNode } from "react";
import type { AnchorRect } from "@/components/ui/AnchoredSurface";

export type WorkbenchMode = "studio" | "universe" | "vision" | "compare" | "guide";
export type StudioLens = "equity" | "trades" | "robustness" | "macro";
export type UniverseSubView = "assets" | "macro";
export type MarketCanvasLens = "orbital" | "rotation" | "mst" | "beeswarm";
export type EconLabTab =
  | "dossiers"
  | "dsa"
  | "solow"
  | "mundell"
  | "nk"
  | "oil_dsa"
  | "leontief"
  | "reconcile";

export interface MacroBridgeContext {
  entityCode: string;
  entityNameAr: string;
  entityNameEn: string;
  rationaleAr: string;
  rationaleEn: string;
  engineId: string;
}

interface WorkspaceContextValue {
  activeMode: WorkbenchMode;
  setActiveMode: (mode: WorkbenchMode) => void;
  studioLens: StudioLens;
  setStudioLens: (lens: StudioLens) => void;
  universeSubView: UniverseSubView;
  setUniverseSubView: (view: UniverseSubView) => void;
  macroLabTab: EconLabTab;
  setMacroLabTab: (tab: EconLabTab) => void;
  macroBridgeContext: MacroBridgeContext | null;
  clearMacroBridgeContext: () => void;
  openInMacroSimulator: (tab: EconLabTab, context?: MacroBridgeContext | null) => void;
  marketLens: MarketCanvasLens;
  setMarketLens: (lens: MarketCanvasLens) => void;
  activeTicker: string;
  setActiveTicker: (ticker: string) => void;
  activeRunId: string | null;
  setActiveRunId: (id: string | null) => void;
  activeSnapshotHash: string;
  setActiveSnapshotHash: (hash: string) => void;
  compareTray: string[];
  toggleCompareRun: (runId: string) => void;
  clearCompareTray: () => void;
  mcpDrawerOpen: boolean;
  mcpAnchorRect: AnchorRect | null;
  setMcpDrawerOpen: (open: boolean, anchor?: AnchorRect | null) => void;
  ingestDrawerOpen: boolean;
  ingestAnchorRect: AnchorRect | null;
  setIngestDrawerOpen: (open: boolean, anchor?: AnchorRect | null) => void;
  learningModalOpen: boolean;
  setLearningModalOpen: (open: boolean) => void;
  openInStudio: (ticker: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [activeMode, setActiveMode] = useState<WorkbenchMode>("studio");
  const [studioLens, setStudioLens] = useState<StudioLens>("equity");
  const [universeSubView, setUniverseSubView] = useState<UniverseSubView>("assets");
  const [macroLabTab, setMacroLabTab] = useState<EconLabTab>("dossiers");
  const [macroBridgeContext, setMacroBridgeContext] = useState<MacroBridgeContext | null>(null);
  const [marketLens, setMarketLens] = useState<MarketCanvasLens>("orbital");
  const [activeTicker, setActiveTicker] = useState<string>("2222.SR");
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [activeSnapshotHash, setActiveSnapshotHash] = useState<string>("8f4c2b91a0e7");
  const [compareTray, setCompareTray] = useState<string[]>(["demo-run-01", "demo-run-02"]);
  const [mcpDrawerOpen, setMcpOpenState] = useState<boolean>(false);
  const [mcpAnchorRect, setMcpAnchorRect] = useState<AnchorRect | null>(null);
  const [ingestDrawerOpen, setIngestOpenState] = useState<boolean>(false);
  const [ingestAnchorRect, setIngestAnchorRect] = useState<AnchorRect | null>(null);
  const [learningModalOpen, setLearningModalOpen] = useState<boolean>(false);

  const setMcpDrawerOpen = (open: boolean, anchor?: AnchorRect | null) => {
    if (open) {
      setMcpAnchorRect(anchor ?? null);
      setIngestOpenState(false);
    }
    setMcpOpenState(open);
  };

  const setIngestDrawerOpen = (open: boolean, anchor?: AnchorRect | null) => {
    if (open) {
      setIngestAnchorRect(anchor ?? null);
      setMcpOpenState(false);
    }
    setIngestOpenState(open);
  };

  const toggleCompareRun = (runId: string) => {
    setCompareTray((prev) =>
      prev.includes(runId) ? prev.filter((id) => id !== runId) : [...prev.slice(-4), runId]
    );
  };

  const clearCompareTray = () => setCompareTray([]);

  const clearMacroBridgeContext = () => setMacroBridgeContext(null);

  const openInStudio = (ticker: string) => {
    setActiveTicker(ticker);
    setActiveMode("studio");
  };

  const openInMacroSimulator = (tab: EconLabTab, context?: MacroBridgeContext | null) => {
    setMacroLabTab(tab);
    setMacroBridgeContext(context ?? null);
    setUniverseSubView("macro");
    setActiveMode("universe");
  };

  return (
    <WorkspaceContext.Provider
      value={{
        activeMode,
        setActiveMode,
        studioLens,
        setStudioLens,
        universeSubView,
        setUniverseSubView,
        macroLabTab,
        setMacroLabTab,
        macroBridgeContext,
        clearMacroBridgeContext,
        openInMacroSimulator,
        marketLens,
        setMarketLens,
        activeTicker,
        setActiveTicker,
        activeRunId,
        setActiveRunId,
        activeSnapshotHash,
        setActiveSnapshotHash,
        compareTray,
        toggleCompareRun,
        clearCompareTray,
        mcpDrawerOpen,
        mcpAnchorRect,
        setMcpDrawerOpen,
        ingestDrawerOpen,
        ingestAnchorRect,
        setIngestDrawerOpen,
        learningModalOpen,
        setLearningModalOpen,
        openInStudio,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return ctx;
}
