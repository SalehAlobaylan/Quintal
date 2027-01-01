import { createContext, useContext, useState, type ReactNode } from "react";

export type WorkbenchMode = "studio" | "universe" | "compare" | "guide";
export type StudioLens = "equity" | "trades" | "robustness" | "macro";
export type UniverseSubView = "assets" | "macro";
export type MarketCanvasLens = "orbital" | "rotation" | "mst" | "beeswarm";

interface WorkspaceContextValue {
  activeMode: WorkbenchMode;
  setActiveMode: (mode: WorkbenchMode) => void;
  studioLens: StudioLens;
  setStudioLens: (lens: StudioLens) => void;
  universeSubView: UniverseSubView;
  setUniverseSubView: (view: UniverseSubView) => void;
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
  setMcpDrawerOpen: (open: boolean) => void;
  ingestDrawerOpen: boolean;
  setIngestDrawerOpen: (open: boolean) => void;
  learningModalOpen: boolean;
  setLearningModalOpen: (open: boolean) => void;
  openInStudio: (ticker: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [activeMode, setActiveMode] = useState<WorkbenchMode>("studio");
  const [studioLens, setStudioLens] = useState<StudioLens>("equity");
  const [universeSubView, setUniverseSubView] = useState<UniverseSubView>("assets");
  const [marketLens, setMarketLens] = useState<MarketCanvasLens>("orbital");
  const [activeTicker, setActiveTicker] = useState<string>("2222.SR");
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [activeSnapshotHash, setActiveSnapshotHash] = useState<string>("8f4c2b91a0e7");
  const [compareTray, setCompareTray] = useState<string[]>(["demo-run-01", "demo-run-02"]);
  const [mcpDrawerOpen, setMcpDrawerOpen] = useState<boolean>(false);
  const [ingestDrawerOpen, setIngestDrawerOpen] = useState<boolean>(false);
  const [learningModalOpen, setLearningModalOpen] = useState<boolean>(false);

  const toggleCompareRun = (runId: string) => {
    setCompareTray((prev) =>
      prev.includes(runId) ? prev.filter((id) => id !== runId) : [...prev.slice(-4), runId]
    );
  };

  const clearCompareTray = () => setCompareTray([]);

  const openInStudio = (ticker: string) => {
    setActiveTicker(ticker);
    setActiveMode("studio");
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
        setMcpDrawerOpen,
        ingestDrawerOpen,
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
