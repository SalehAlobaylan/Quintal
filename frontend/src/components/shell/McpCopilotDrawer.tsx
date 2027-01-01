import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  Database,
  Globe2,
  Link2,
  Loader2,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { api } from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { DEMO_MCP_STATUS } from "@/data/demoSnapshot";

type ModalTab = "workbench" | "agents" | "connections";
type InputMode = "form" | "json";
type AgentClient = "cursor" | "claude_desktop" | "gemini_cli";

interface SchemaProp {
  type?: string;
  description?: string;
  default?: any;
  enum?: string[];
  items?: { type?: string };
}

function inferToolCategory(name: string): "market" | "quant" | "macro" | "system" {
  const n = name.toLowerCase();
  if (n.includes("econ") || n.includes("macro") || n.includes("dsa") || n.includes("solow") || n.includes("dossier")) {
    return "macro";
  }
  if (n.includes("backtest") || n.includes("run") || n.includes("strategy") || n.includes("walk") || n.includes("compare")) {
    return "quant";
  }
  if (n.includes("asset") || n.includes("market") || n.includes("candle") || n.includes("sync") || n.includes("quote")) {
    return "market";
  }
  return "system";
}

function humanizeToolName(name: string): string {
  return name
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function buildSmartDefaults(
  schema: Record<string, any> | undefined,
  activeTicker: string,
  activeRunId: string | null
): Record<string, any> {
  const props: Record<string, SchemaProp> = schema?.properties ?? {};
  const out: Record<string, any> = {};
  for (const [key, def] of Object.entries(props)) {
    if (def.default !== undefined) {
      out[key] = def.default;
    } else if (key === "ticker" || key === "symbol") {
      out[key] = activeTicker || "2222.SR";
    } else if (key === "tickers") {
      out[key] = [activeTicker || "2222.SR"];
    } else if (key === "run_id" && activeRunId) {
      out[key] = activeRunId;
    } else if (key === "run_ids") {
      out[key] = activeRunId ? [activeRunId] : [];
    } else if (key === "timeframe") {
      out[key] = "1d";
    } else if (def.enum && def.enum.length > 0) {
      out[key] = def.enum[0];
    } else if (def.type === "boolean") {
      out[key] = false;
    } else if (def.type === "number" || def.type === "integer") {
      out[key] = 0;
    } else if (def.type === "array") {
      out[key] = [];
    } else {
      out[key] = "";
    }
  }
  return out;
}

export function McpCopilotDrawer() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();
  const searchRef = useRef<HTMLInputElement>(null);

  const {
    mcpDrawerOpen,
    setMcpDrawerOpen,
    activeTicker,
    activeSnapshotHash,
    activeRunId,
    activeMode,
  } = useWorkspace();

  const [tab, setTab] = useState<ModalTab>("workbench");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTool, setSelectedTool] = useState("list_assets");
  const [inputMode, setInputMode] = useState<InputMode>("form");
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [argsJson, setArgsJson] = useState("{}");
  const [toolOutput, setToolOutput] = useState<any>(null);
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);
  const [toolErr, setToolErr] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeAgent, setActiveAgent] = useState<AgentClient>("cursor");

  // BYO-MCP form
  const [connName, setConnName] = useState("");
  const [connUrl, setConnUrl] = useState("");
  const [connEnvKey, setConnEnvKey] = useState("");

  const { data: liveStatus } = useQuery({
    queryKey: ["mcp-status"],
    queryFn: api.getMcpStatus,
    retry: false,
    enabled: mcpDrawerOpen,
  });

  const { data: connections = [] } = useQuery({
    queryKey: ["mcp-connections"],
    queryFn: api.listMcpConnections,
    retry: false,
    enabled: mcpDrawerOpen,
  });

  const isLiveServer = Boolean(liveStatus?.server);
  const status = isLiveServer ? liveStatus! : DEMO_MCP_STATUS;
  const tools = status.tools ?? [];
  const callLogs = status.call_logs ?? [];

  const activeToolObj = useMemo(
    () => tools.find((t) => t.name === selectedTool) ?? tools[0],
    [tools, selectedTool]
  );

  // Sync defaults when selecting a tool
  useEffect(() => {
    if (!activeToolObj) return;
    const defaults = buildSmartDefaults(
      activeToolObj.inputSchema as Record<string, any> | undefined,
      activeTicker,
      activeRunId
    );
    setFormValues(defaults);
    setArgsJson(JSON.stringify(defaults, null, 2));
    setToolErr(null);
  }, [activeToolObj?.name, activeTicker, activeRunId]);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tools;
    return tools.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
    );
  }, [tools, searchQuery]);

  const testToolMutation = useMutation({
    mutationFn: async () => {
      const start = performance.now();
      let payload: Record<string, any> = {};
      if (inputMode === "json") {
        payload = JSON.parse(argsJson || "{}");
      } else {
        // Strip empty optional strings so backend defaults work cleanly
        for (const [k, v] of Object.entries(formValues)) {
          if (v !== "" && v !== undefined) payload[k] = v;
        }
      }
      const res = await api.testMcpTool(selectedTool, payload);
      return { res, elapsed: Math.round(performance.now() - start) };
    },
    onSuccess: ({ res, elapsed }) => {
      setToolOutput(res.output);
      setLastDurationMs(elapsed);
      setToolErr(null);
      qc.invalidateQueries({ queryKey: ["mcp-status"] });
    },
    onError: (e: Error) => {
      setToolErr(e.message);
      setToolOutput(null);
    },
  });

  // Keyboard shortcuts: Esc to close, Cmd/Ctrl+Enter to run, / to focus search
  useEffect(() => {
    if (!mcpDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMcpDrawerOpen(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && tab === "workbench") {
        e.preventDefault();
        testToolMutation.mutate();
      } else if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mcpDrawerOpen, tab, testToolMutation, setMcpDrawerOpen]);

  const addConnMutation = useMutation({
    mutationFn: () =>
      api.addMcpConnection({
        name: connName,
        endpoint_url: connUrl,
        transport: "streamable-http",
        auth_header_env_key: connEnvKey || undefined,
      }),
    onSuccess: () => {
      setConnName("");
      setConnUrl("");
      setConnEnvKey("");
      qc.invalidateQueries({ queryKey: ["mcp-connections"] });
    },
  });

  const syncConnMutation = useMutation({
    mutationFn: (id: string) => api.syncMcpConnection(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mcp-connections"] }),
  });

  const delConnMutation = useMutation({
    mutationFn: (id: string) => api.deleteMcpConnection(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mcp-connections"] }),
  });

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  if (!mcpDrawerOpen) return null;

  const schemaProps: Record<string, SchemaProp> =
    ((activeToolObj?.inputSchema as Record<string, any>)?.properties as Record<string, SchemaProp>) ?? {};
  const requiredFields: string[] =
    ((activeToolObj?.inputSchema as Record<string, any>)?.required as string[]) ?? [];
  const schemaEntries = Object.entries(schemaProps);

  const quickRecipes = [
    {
      label: isAr ? "أصول تاسي المخزنة" : "Cached TASI Assets",
      tool: "list_assets",
      args: {},
    },
    {
      label: isAr ? `اختبار ${activeTicker}` : `Backtest ${activeTicker}`,
      tool: "run_backtest",
      args: { ticker: activeTicker, timeframe: "1d" },
    },
    {
      label: isAr ? "مقارنة التجارب" : "Compare Runs",
      tool: "compare_runs",
      args: { run_ids: activeRunId ? [activeRunId] : [] },
    },
  ];

  const categoryIcon = (cat: ReturnType<typeof inferToolCategory>) => {
    if (cat === "macro") return Globe2;
    if (cat === "quant") return BarChart3;
    if (cat === "market") return Database;
    return Cpu;
  };

  const agentConfigs: Record<AgentClient, { label: string; badge: string; config: any }> = {
    cursor: {
      label: "Cursor",
      badge: "Streamable HTTP",
      config: status.client_configs?.cursor ?? {
        mcpServers: { quintal: { url: "http://localhost:3501/mcp" } },
      },
    },
    claude_desktop: {
      label: "Claude Desktop",
      badge: "STDIO",
      config: status.client_configs?.claude_desktop ?? {
        mcpServers: {
          quintal: {
            command: "python3",
            args: ["-m", "app.mcp.stdio_entry"],
          },
        },
      },
    },
    gemini_cli: {
      label: "Gemini CLI",
      badge: "HTTP",
      config: status.client_configs?.gemini_cli ?? {
        mcpServers: { quintal: { httpUrl: "http://localhost:3501/mcp" } },
      },
    },
  };

  const updateFormField = (key: string, value: any) => {
    const next = { ...formValues, [key]: value };
    setFormValues(next);
    setArgsJson(JSON.stringify(next, null, 2));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-q-obsidian/45 p-3 backdrop-blur-md sm:p-6"
      onClick={() => setMcpDrawerOpen(false)}
    >
      {/* Centered Floating Command Center (Raycast x Linear x Quintal) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? "مركز أوامر وأدوات MCP" : "MCP Command Center"}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[min(86vh,740px)] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-q-slate/90 bg-q-surface shadow-[0_28px_90px_-20px_rgba(11,15,20,0.45)]"
      >
        {/* TOP COMMAND HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-q-slate bg-q-canvas/90 px-5 py-3.5">
          {/* Identity & Live Status */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-q-obsidian text-q-powder shadow-sm">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-q-obsidian">
                  {isAr ? "مركز أوامر MCP" : "MCP Command Center"}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    isLiveServer
                      ? "bg-q-positiveBg text-q-positive"
                      : "bg-q-subtle text-q-azureDeep"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isLiveServer ? "bg-q-positive" : "bg-q-azure"
                    }`}
                  />
                  {isLiveServer ? `v${status.server.version} · LIVE` : "Preview"}
                </span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px] text-q-inkMuted">
                <span dir="ltr" className="font-mono">
                  {status.server.name} · {status.endpoint}
                </span>
                <span>•</span>
                <span className="rounded bg-q-surface px-1.5 py-0.2 font-mono text-[10px] font-semibold text-q-obsidian">
                  <bdi dir="ltr">{activeTicker}</bdi>
                </span>
                <span className="rounded bg-q-surface px-1.5 py-0.2 font-mono text-[10px] text-q-azureDeep">
                  {activeMode}
                </span>
              </div>
            </div>
          </div>

          {/* 3-Mode Segmented Pill Switcher */}
          <div className="flex items-center gap-2">
            <div className="flex rounded-full border border-q-slate bg-q-surface p-0.5 text-xs">
              {(
                [
                  ["workbench", Sparkles, isAr ? "تشغيل الأدوات" : "Workbench"],
                  ["agents", Plug, isAr ? "ربط الوكلاء" : "Connect Agents"],
                  [
                    "connections",
                    Link2,
                    isAr ? `خارجي (${connections.length})` : `External (${connections.length})`,
                  ],
                ] as const
              ).map(([id, Icon, label]) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11.5px] font-medium transition ${
                      active
                        ? "bg-q-obsidian text-q-surface shadow-sm"
                        : "text-q-inkSecondary hover:text-q-obsidian"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setMcpDrawerOpen(false)}
              className="rounded-full border border-q-slate bg-q-surface p-2 text-q-inkSecondary transition hover:border-q-obsidian hover:text-q-obsidian"
              aria-label="Close MCP Command Center"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ============================================================
            MODE 1: 2-PANE INTERACTIVE TOOL WORKBENCH
           ============================================================ */}
        {tab === "workbench" && (
          <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-12">
            {/* START RAIL (4 cols): Search + Quick Recipes + Visual Tool Catalog */}
            <div className="flex min-h-0 flex-col border-b border-q-slate bg-q-canvas/60 md:col-span-4 md:border-b-0 md:border-e">
              {/* Search Bar */}
              <div className="border-b border-q-slate/80 p-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-q-inkMuted" />
                  <input
                    ref={searchRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      isAr
                        ? `ابحث في ${tools.length} أداة MCP... (اضغط /)`
                        : `Search ${tools.length} MCP tools... (press /)`
                    }
                    className="w-full rounded-xl border border-q-slate bg-q-surface py-2 pe-3 ps-8 text-xs text-q-obsidian placeholder:text-q-inkMuted focus:border-q-azure focus:outline-none"
                  />
                </div>

                {/* 1-Click Context Recipes */}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {quickRecipes.map((rec) => (
                    <button
                      key={rec.label}
                      type="button"
                      onClick={() => {
                        setSelectedTool(rec.tool);
                        setFormValues(rec.args);
                        setArgsJson(JSON.stringify(rec.args, null, 2));
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-q-powder bg-q-surface px-2.5 py-1 text-[10.5px] font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
                    >
                      <Zap className="h-3 w-3 text-q-azure" />
                      <span>{rec.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Scrollable Tool List */}
              <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
                {filteredTools.length === 0 ? (
                  <p className="py-8 text-center text-xs text-q-inkMuted">
                    {isAr ? "لا توجد أداة مطابقة للبحث." : "No matching tools found."}
                  </p>
                ) : (
                  filteredTools.map((t) => {
                    const active = activeToolObj?.name === t.name;
                    const cat = inferToolCategory(t.name);
                    const CatIcon = categoryIcon(cat);
                    const paramCount = Object.keys(
                      ((t.inputSchema as Record<string, any>)?.properties as Record<string, any>) ?? {}
                    ).length;

                    return (
                      <button
                        key={t.name}
                        type="button"
                        onClick={() => setSelectedTool(t.name)}
                        className={`group flex w-full items-start gap-2.5 rounded-2xl border p-2.5 text-start transition ${
                          active
                            ? "border-q-obsidian bg-q-obsidian text-q-surface shadow-sm"
                            : "border-transparent bg-transparent text-q-obsidian hover:border-q-slate hover:bg-q-surface"
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                            active
                              ? "bg-white/10 text-q-powder"
                              : "bg-q-subtle text-q-azureDeep group-hover:bg-q-azure/15"
                          }`}
                        >
                          <CatIcon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span dir="ltr" className="truncate font-mono text-[11.5px] font-semibold">
                              {t.name}
                            </span>
                            {paramCount > 0 && (
                              <span
                                className={`shrink-0 rounded-full px-1.5 py-0.2 font-mono text-[9.5px] ${
                                  active
                                    ? "bg-white/15 text-q-powder"
                                    : "bg-q-canvas text-q-inkMuted"
                                }`}
                              >
                                {paramCount}
                              </span>
                            )}
                          </div>
                          <p
                            className={`mt-0.5 line-clamp-2 text-[10.5px] leading-snug ${
                              active ? "text-q-powder/90" : "text-q-inkSecondary"
                            }`}
                          >
                            {t.description}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* MAIN STAGE (8 cols): Smart Form + Run Bar + Rich Output / Live Traces */}
            <div className="flex min-h-0 flex-col bg-q-surface md:col-span-8">
              <div className="flex-1 space-y-4 overflow-y-auto p-5">
                {/* Active Tool Header */}
                {activeToolObj && (
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-q-slate/80 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-q-obsidian">
                          {humanizeToolName(activeToolObj.name)}
                        </span>
                        <code
                          dir="ltr"
                          className="rounded-lg bg-q-canvas px-2 py-0.5 font-mono text-[11px] text-q-azureDeep"
                        >
                          {activeToolObj.name}
                        </code>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-q-inkSecondary">
                        {activeToolObj.description}
                      </p>
                    </div>

                    {/* Smart Form vs Raw JSON Toggle */}
                    <div className="flex rounded-full border border-q-slate bg-q-canvas p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setInputMode("form")}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                          inputMode === "form"
                            ? "bg-q-obsidian text-q-surface"
                            : "text-q-inkSecondary"
                        }`}
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>{isAr ? "نموذج ذكي" : "Smart Form"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInputMode("json")}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                          inputMode === "json"
                            ? "bg-q-obsidian text-q-surface"
                            : "text-q-inkSecondary"
                        }`}
                      >
                        <Code2 className="h-3 w-3" />
                        <span>JSON</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Parameters Area */}
                {inputMode === "form" ? (
                  schemaEntries.length === 0 ? (
                    <div className="flex items-center justify-between rounded-2xl border border-dashed border-q-powder bg-q-subtle/40 px-4 py-3 text-xs text-q-obsidian">
                      <span className="inline-flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-q-positive" />
                        {isAr
                          ? "هذه الأداة جاهزة للتشغيل مباشرة ولا تحتاج أي معاملات."
                          : "Zero arguments required — ready to invoke immediately."}
                      </span>
                      <span dir="ltr" className="font-mono text-[10.5px] text-q-inkMuted">
                        {"{}"}
                      </span>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {schemaEntries.map(([key, prop]) => {
                        const isReq = requiredFields.includes(key);
                        const val = formValues[key];
                        return (
                          <div
                            key={key}
                            className={`rounded-2xl border border-q-slate bg-q-canvas/60 p-3 ${
                              prop.type === "array" || prop.type === "object" ? "sm:col-span-2" : ""
                            }`}
                          >
                            <div className="mb-1 flex items-center justify-between">
                              <label dir="ltr" className="font-mono text-[11px] font-semibold text-q-obsidian">
                                {key}
                                {isReq && <span className="ms-1 text-q-negative">*</span>}
                              </label>
                              <span className="font-mono text-[9.5px] text-q-inkMuted">
                                {prop.type ?? "any"}
                              </span>
                            </div>

                            {prop.enum ? (
                              <select
                                dir="ltr"
                                value={val ?? ""}
                                onChange={(e) => updateFormField(key, e.target.value)}
                                className="q-input w-full py-1.5 font-mono text-xs"
                              >
                                {prop.enum.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : prop.type === "boolean" ? (
                              <button
                                type="button"
                                onClick={() => updateFormField(key, !val)}
                                className={`rounded-full px-3 py-1 font-mono text-xs font-semibold transition ${
                                  val
                                    ? "bg-q-positiveBg text-q-positive"
                                    : "bg-q-surface text-q-inkSecondary"
                                }`}
                              >
                                {val ? "true" : "false"}
                              </button>
                            ) : prop.type === "number" || prop.type === "integer" ? (
                              <input
                                dir="ltr"
                                type="number"
                                value={val ?? 0}
                                onChange={(e) => updateFormField(key, Number(e.target.value))}
                                className="q-input w-full py-1.5 font-mono text-xs"
                              />
                            ) : prop.type === "array" ? (
                              <input
                                dir="ltr"
                                type="text"
                                value={Array.isArray(val) ? val.join(", ") : String(val ?? "")}
                                onChange={(e) =>
                                  updateFormField(
                                    key,
                                    e.target.value
                                      .split(",")
                                      .map((s) => s.trim())
                                      .filter(Boolean)
                                  )
                                }
                                placeholder="comma, separated, values"
                                className="q-input w-full py-1.5 font-mono text-xs"
                              />
                            ) : (
                              <input
                                dir="ltr"
                                type="text"
                                value={val ?? ""}
                                onChange={(e) => updateFormField(key, e.target.value)}
                                placeholder={prop.description ?? key}
                                className="q-input w-full py-1.5 font-mono text-xs"
                              />
                            )}

                            {prop.description && (
                              <p className="mt-1 text-[10px] leading-snug text-q-inkMuted">
                                {prop.description}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10.5px] text-q-inkMuted">
                      <span className="font-mono uppercase">JSON Payload</span>
                      <span className="font-mono">⌘↵ {isAr ? "للتشغيل" : "to run"}</span>
                    </div>
                    <textarea
                      dir="ltr"
                      rows={5}
                      value={argsJson}
                      onChange={(e) => setArgsJson(e.target.value)}
                      className="q-code-bay w-full rounded-2xl p-3.5 font-mono text-xs text-q-powder focus:outline-none"
                    />
                  </div>
                )}

                {/* Error Banner */}
                {toolErr && (
                  <div className="rounded-2xl border border-q-negative/30 bg-q-negativeBg p-3.5 text-xs text-q-negative">
                    {toolErr}
                  </div>
                )}

                {/* Output Viewer OR Recent Live Traces */}
                {toolOutput !== null ? (
                  <div className="overflow-hidden rounded-2xl border border-q-obsidian/20 bg-[#0B0F14] text-q-surface">
                    <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-[11px]">
                      <span className="inline-flex items-center gap-2 font-mono text-q-powder">
                        <Terminal className="h-3.5 w-3.5 text-q-azure" />
                        <span>{isAr ? "نتيجة التنفيذ" : "Execution Output"}</span>
                        {lastDurationMs !== null && (
                          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-300">
                            {lastDurationMs}ms
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText("output", JSON.stringify(toolOutput, null, 2))
                        }
                        className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] text-q-powder transition hover:bg-white/20"
                      >
                        {copiedKey === "output" ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedKey === "output" ? (isAr ? "تم النسخ" : "Copied") : isAr ? "نسخ JSON" : "Copy"}</span>
                      </button>
                    </div>
                    <pre
                      dir="ltr"
                      className="max-h-72 overflow-auto p-4 font-mono text-[11.5px] leading-relaxed text-emerald-300"
                    >
                      {JSON.stringify(toolOutput, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-q-slate bg-q-canvas/50 p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-q-obsidian">
                        <Activity className="h-3.5 w-3.5 text-q-azure" />
                        {isAr ? "آخر استدعاءات خادم MCP" : "Recent MCP Execution Trace"}
                      </span>
                      <span className="font-mono text-[10px] text-q-inkMuted">
                        {callLogs.length} {isAr ? "سجل" : "calls"}
                      </span>
                    </div>

                    {callLogs.length === 0 ? (
                      <p className="py-4 text-center text-xs text-q-inkMuted">
                        {isAr
                          ? "اضغط «تشغيل الأداة» بالأسفل لرؤية الاستجابة الحيّة هنا."
                          : "Click Run Tool below to inspect live JSON-RPC responses here."}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {callLogs.slice(0, 5).map((log, idx) => (
                          <div
                            key={idx}
                            dir="ltr"
                            className="flex items-center justify-between rounded-xl border border-q-slate/80 bg-q-surface px-3 py-2 font-mono text-[11px]"
                          >
                            <span className="flex items-center gap-2 font-semibold text-q-obsidian">
                              <CheckCircle2 className="h-3.5 w-3.5 text-q-positive" />
                              {log.tool}
                            </span>
                            <span className="text-[10.5px] text-q-inkMuted">
                              {log.duration_ms}ms
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Sticky Footer Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-q-slate bg-q-canvas/80 px-5 py-3">
                <div className="flex items-center gap-2 text-[11px] text-q-inkMuted">
                  <kbd className="rounded border border-q-slate bg-q-surface px-1.5 py-0.5 font-mono text-[10px]">
                    Esc
                  </kbd>
                  <span>{isAr ? "إغلاق" : "Close"}</span>
                  <span>·</span>
                  <kbd className="rounded border border-q-slate bg-q-surface px-1.5 py-0.5 font-mono text-[10px]">
                    ⌘↵
                  </kbd>
                  <span>{isAr ? "تشغيل فوري" : "Run"}</span>
                </div>

                <button
                  type="button"
                  onClick={() => testToolMutation.mutate()}
                  disabled={testToolMutation.isPending}
                  className="q-btn-primary inline-flex items-center gap-2 px-5 py-2 text-xs shadow-sm"
                >
                  {testToolMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {testToolMutation.isPending
                      ? isAr
                        ? "جارٍ التنفيذ..."
                        : "Running..."
                      : isAr
                        ? "تشغيل الأداة الآن"
                        : "Run Tool"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            MODE 2: 1-CLICK AI AGENT SETUP (CURSOR / CLAUDE / GEMINI CLI)
           ============================================================ */}
        {tab === "agents" && (
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-q-obsidian">
                  {isAr
                    ? "اربط قنطار مباشرة مع وكيل الذكاء الاصطناعي المفضل لديك"
                    : "Connect Quintal Directly to Your AI Agent"}
                </h3>
                <p className="mt-1 text-xs text-q-inkSecondary">
                  {isAr
                    ? "انسخ الإعداد التالي ليتمكن Cursor أو Claude Desktop أو Gemini CLI من استدعاء محركات السوق والاقتصاد في قنطار مباشرة."
                    : "Paste this config into Cursor, Claude Desktop, or Gemini CLI to invoke Quintal's market and economics engines natively."}
                </p>
              </div>

              <button
                type="button"
                onClick={() => copyText("endpoint", "http://localhost:3501/mcp")}
                className="inline-flex items-center gap-2 rounded-full border border-q-slate bg-q-canvas px-3.5 py-1.5 font-mono text-xs text-q-obsidian transition hover:border-q-azure"
              >
                <span dir="ltr">http://localhost:3501/mcp</span>
                {copiedKey === "endpoint" ? (
                  <Check className="h-3.5 w-3.5 text-q-positive" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-q-azure" />
                )}
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {(["cursor", "claude_desktop", "gemini_cli"] as AgentClient[]).map((client) => {
                const cfg = agentConfigs[client];
                const active = activeAgent === client;
                return (
                  <button
                    key={client}
                    type="button"
                    onClick={() => setActiveAgent(client)}
                    className={`rounded-2xl border p-4 text-start transition ${
                      active
                        ? "border-q-obsidian bg-q-obsidian text-q-surface shadow-sm"
                        : "border-q-slate bg-q-canvas/70 text-q-obsidian hover:border-q-azure"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{cfg.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          active
                            ? "bg-white/15 text-q-powder"
                            : "bg-q-surface text-q-azureDeep"
                        }`}
                      >
                        {cfg.badge}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="overflow-hidden rounded-2xl border border-q-obsidian/20 bg-[#0B0F14]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs text-q-powder">
                <span className="font-mono">{agentConfigs[activeAgent].label} · mcp.json</span>
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      "agent_cfg",
                      JSON.stringify(agentConfigs[activeAgent].config, null, 2)
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] transition hover:bg-white/20"
                >
                  {copiedKey === "agent_cfg" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedKey === "agent_cfg" ? (isAr ? "تم النسخ!" : "Copied!") : isAr ? "نسخ الإعداد" : "Copy Config"}</span>
                </button>
              </div>
              <pre dir="ltr" className="overflow-auto p-4 font-mono text-xs leading-relaxed text-q-powder">
                {JSON.stringify(agentConfigs[activeAgent].config, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {/* ============================================================
            MODE 3: EXTERNAL BYO-MCP SERVERS
           ============================================================ */}
        {tab === "connections" && (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 md:grid-cols-12">
            <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 md:col-span-5">
              <div className="text-sm font-bold text-q-obsidian">
                {isAr ? "إضافة خادم MCP خارجي" : "Add External MCP Server"}
              </div>
              <p className="text-[11.5px] text-q-inkSecondary">
                {isAr
                  ? "اربط أي خادم Streamable HTTP خارجي لاستيراد أدواته داخل بيئة أبحاث قنطار."
                  : "Connect any external Streamable HTTP MCP server to discover and invoke its tools inside Quintal."}
              </p>
              <input
                value={connName}
                onChange={(e) => setConnName(e.target.value)}
                placeholder={isAr ? "اسم الخادم (مثلاً: SAMA / FRED / Saleh-Home)" : "Server Name"}
                className="q-input w-full text-xs"
              />
              <input
                dir="ltr"
                value={connUrl}
                onChange={(e) => setConnUrl(e.target.value)}
                placeholder="https://example.com/api/mcp"
                className="q-input w-full font-mono text-xs"
              />
              <input
                dir="ltr"
                value={connEnvKey}
                onChange={(e) => setConnEnvKey(e.target.value)}
                placeholder="Optional ENV key for Bearer Auth"
                className="q-input w-full font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => addConnMutation.mutate()}
                disabled={!connName || !connUrl || addConnMutation.isPending}
                className="q-btn-obsidian flex w-full items-center justify-center gap-1.5 py-2.5 text-xs disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {isAr ? "حفظ وربط الخادم" : "Connect MCP Server"}
              </button>
            </div>

            <div className="space-y-3 md:col-span-7">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-q-obsidian">
                  {isAr ? "الخوادم المرتبطة" : "Connected Servers"}
                </span>
                <span className="font-mono text-xs text-q-inkMuted">
                  {connections.length} {isAr ? "خادم" : "servers"}
                </span>
              </div>

              {connections.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-q-slate bg-q-canvas/40 p-10 text-center">
                  <Link2 className="h-7 w-7 text-q-azure/60" />
                  <p className="mt-2.5 text-xs font-semibold text-q-obsidian">
                    {isAr ? "لا توجد خوادم خارجية مرتبطة بعد" : "No external servers connected yet"}
                  </p>
                  <p className="mt-1 max-w-xs text-[11px] text-q-inkMuted">
                    {isAr
                      ? "خادم quintal-mcp المحلي نشط وجاهز. يمكنك إضافة أي خادم خارجي من البطاقة المجاورة."
                      : "Local quintal-mcp is active. Add any external Streamable HTTP endpoint from the panel."}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {connections.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-2xl border border-q-slate bg-q-canvas/70 p-3.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-q-obsidian">{c.name}</p>
                        <p className="truncate font-mono text-[10.5px] text-q-inkMuted" dir="ltr">
                          {c.endpoint_url}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => syncConnMutation.mutate(c.id)}
                          className="rounded-lg p-2 text-q-azure transition hover:bg-q-subtle"
                          title="Sync tools"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => delConnMutation.mutate(c.id)}
                          className="rounded-lg p-2 text-q-negative transition hover:bg-q-negativeBg"
                          title="Remove"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
