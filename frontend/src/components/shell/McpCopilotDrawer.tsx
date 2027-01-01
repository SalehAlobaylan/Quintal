import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Cpu,
  Link2,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { api } from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { DEMO_MCP_STATUS } from "@/data/demoSnapshot";

export function McpCopilotDrawer() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();
  const {
    mcpDrawerOpen,
    setMcpDrawerOpen,
    activeTicker,
    activeSnapshotHash,
    activeRunId,
    activeMode,
  } = useWorkspace();

  const [tab, setTab] = useState<"copilot" | "connections">("copilot");
  const [selectedTool, setSelectedTool] = useState("list_assets");
  const [argsJson, setArgsJson] = useState("{}");
  const [toolOutput, setToolOutput] = useState<string | null>(null);
  const [toolErr, setToolErr] = useState<string | null>(null);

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

  const status = liveStatus?.server ? liveStatus : DEMO_MCP_STATUS;
  const tools = status.tools ?? [];
  const callLogs = status.call_logs ?? [];

  const testToolMutation = useMutation({
    mutationFn: () => {
      const parsed = JSON.parse(argsJson || "{}");
      return api.testMcpTool(selectedTool, parsed);
    },
    onSuccess: (res) => {
      setToolOutput(JSON.stringify(res.output, null, 2));
      setToolErr(null);
      qc.invalidateQueries({ queryKey: ["mcp-status"] });
    },
    onError: (e: Error) => {
      setToolErr(e.message);
      setToolOutput(null);
    },
  });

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

  if (!mcpDrawerOpen) return null;

  const quickPresets = [
    {
      label: isAr ? "فحص أصول تاسي المخزنة" : "Inspect Cached TASI Assets",
      tool: "list_assets",
      args: "{}",
    },
    {
      label: isAr ? `تشغيل اختبار لـ ${activeTicker}` : `Backtest ${activeTicker}`,
      tool: "run_backtest",
      args: JSON.stringify({ ticker: activeTicker, timeframe: "1d" }, null, 2),
    },
    {
      label: isAr ? "مقارنة التجارب النشطة" : "Compare Active Runs",
      tool: "compare_runs",
      args: JSON.stringify({ run_ids: activeRunId ? [activeRunId] : [] }, null, 2),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-q-obsidian/35 backdrop-blur-[2px]"
      onClick={() => setMcpDrawerOpen(false)}
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col border-s border-q-slate bg-q-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-q-slate bg-q-canvas/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-q-obsidian text-q-powder">
              <Cpu className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-q-obsidian">
                  {isAr ? "مساعد الأبحاث وأدوات MCP" : "Research Copilot & MCP"}
                </h3>
                <span className="rounded-full bg-q-positiveBg px-2 py-0.5 font-mono text-[10px] font-semibold text-q-positive">
                  v{status.server.version}
                </span>
              </div>
              <p className="font-mono text-[10px] text-q-inkMuted" dir="ltr">
                {status.server.name} · {status.endpoint}
              </p>
            </div>
          </div>
          <button
            onClick={() => setMcpDrawerOpen(false)}
            className="rounded-full p-1.5 text-q-inkSecondary transition hover:bg-q-subtle hover:text-q-obsidian"
            aria-label="Close MCP drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Attached Live Context Strip (OpenBB Copilot Context Footer/Header Pattern) */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-q-slate/70 bg-q-subtle/50 px-5 py-2.5 text-[11px]">
          <span className="font-medium text-q-inkSecondary">
            {isAr ? "السياق المرفق:" : "Attached Context:"}
          </span>
          <span className="rounded-full border border-q-powder bg-q-surface px-2.5 py-0.5 font-mono text-[10px] font-semibold text-q-obsidian">
            <bdi dir="ltr">{activeTicker}</bdi>
          </span>
          <span className="rounded-full border border-q-slate bg-q-surface px-2.5 py-0.5 font-mono text-[10px] text-q-inkSecondary">
            <bdi dir="ltr">#{activeSnapshotHash.slice(0, 8)}</bdi>
          </span>
          <span className="rounded-full border border-q-slate bg-q-surface px-2.5 py-0.5 font-mono text-[10px] text-q-azureDeep">
            {activeMode}
          </span>
        </div>

        {/* Sub-navigation */}
        <div className="flex gap-1 border-b border-q-slate px-5 py-2.5">
          <button
            onClick={() => setTab("copilot")}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === "copilot"
                ? "bg-q-obsidian text-q-surface"
                : "text-q-inkSecondary hover:bg-q-subtle"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {isAr ? "تشغيل أدوات MCP" : "MCP Tool Console"}
          </button>
          <button
            onClick={() => setTab("connections")}
            className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === "connections"
                ? "bg-q-obsidian text-q-surface"
                : "text-q-inkSecondary hover:bg-q-subtle"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            {isAr ? `الخوادم الخارجية (${connections.length})` : `BYO-MCP (${connections.length})`}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {tab === "copilot" ? (
            <>
              {/* One-click context-aware presets */}
              <div className="space-y-2">
                <p className="q-eyebrow">{isAr ? "أوامر بحثية سريعة" : "Context Quick Actions"}</p>
                <div className="flex flex-wrap gap-2">
                  {quickPresets.map((p) => (
                    <button
                      key={p.label}
                      onClick={() => {
                        setSelectedTool(p.tool);
                        setArgsJson(p.args);
                      }}
                      className="rounded-full border border-q-slate bg-q-canvas px-3 py-1.5 text-xs font-medium text-q-obsidian transition hover:border-q-azure hover:bg-q-subtle"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tool selector & JSON payload */}
              <div className="q-card space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <label className="q-eyebrow">
                    {isAr ? "أداة quintal-mcp" : "quintal-mcp Tool"}
                  </label>
                  <span className="font-mono text-[10px] text-q-inkMuted">
                    {tools.length} {isAr ? "أدوات متاحة" : "tools"}
                  </span>
                </div>
                <select
                  dir="ltr"
                  value={selectedTool}
                  onChange={(e) => setSelectedTool(e.target.value)}
                  className="q-input w-full font-mono text-xs"
                >
                  {tools.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} — {t.description}
                    </option>
                  ))}
                </select>

                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-q-inkMuted">
                    Arguments (JSON)
                  </label>
                  <textarea
                    dir="ltr"
                    rows={4}
                    value={argsJson}
                    onChange={(e) => setArgsJson(e.target.value)}
                    className="q-code-bay w-full p-3 font-mono text-xs text-q-powder focus:outline-none"
                  />
                </div>

                <button
                  onClick={() => testToolMutation.mutate()}
                  disabled={testToolMutation.isPending}
                  className="q-btn-primary flex w-full items-center justify-center gap-2 py-2 text-xs"
                >
                  <Play className="h-3.5 w-3.5" />
                  {testToolMutation.isPending
                    ? isAr
                      ? "جارٍ الاستدعاء..."
                      : "Invoking Tool..."
                    : isAr
                      ? "تنفيذ الأداة الآن"
                      : "Invoke MCP Tool"}
                </button>
              </div>

              {toolErr && (
                <div className="rounded-inner border border-q-negative/30 bg-q-negativeBg p-3 text-xs text-q-negative">
                  {toolErr}
                </div>
              )}

              {toolOutput && (
                <div className="q-obsidian-card p-4">
                  <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase text-q-powder">
                    <Terminal className="h-3.5 w-3.5 text-q-azure" />
                    Tool Response
                  </div>
                  <pre
                    dir="ltr"
                    className="max-h-64 overflow-auto font-mono text-[11px] leading-relaxed text-emerald-300"
                  >
                    {toolOutput}
                  </pre>
                </div>
              )}

              {/* Recent MCP Call Trace */}
              <div className="space-y-2">
                <p className="q-eyebrow">{isAr ? "سجل استدعاءات MCP" : "Recent Tool Calls"}</p>
                <div className="space-y-1.5">
                  {callLogs.slice(0, 5).map((log, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-inner border border-q-slate bg-q-canvas/70 px-3 py-2 font-mono text-[11px]"
                      dir="ltr"
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-q-obsidian">
                        <CheckCircle2 className="h-3.5 w-3.5 text-q-positive" />
                        {log.tool}
                      </span>
                      <span className="text-q-inkMuted">{log.duration_ms}ms</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="q-card space-y-3 p-4">
                <p className="q-eyebrow">
                  {isAr ? "ربط خادم MCP خارجي (BYO-MCP)" : "Connect External MCP Server"}
                </p>
                <input
                  value={connName}
                  onChange={(e) => setConnName(e.target.value)}
                  placeholder={isAr ? "اسم الخادم (مثلاً: Bloomberg / SAMA)" : "Server Name"}
                  className="q-input w-full text-xs"
                />
                <input
                  dir="ltr"
                  value={connUrl}
                  onChange={(e) => setConnUrl(e.target.value)}
                  placeholder="/mcp endpoint path"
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
                  onClick={() => addConnMutation.mutate()}
                  disabled={!connName || !connUrl || addConnMutation.isPending}
                  className="q-btn-obsidian flex w-full items-center justify-center gap-1.5 py-2 text-xs disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isAr ? "إضافة اتصال MCP" : "Add MCP Connection"}
                </button>
              </div>

              <div className="space-y-2">
                {connections.length === 0 ? (
                  <p className="rounded-inner border border-dashed border-q-slate p-5 text-center text-xs text-q-inkMuted">
                    {isAr
                      ? "لا توجد خوادم MCP خارجية مرتبطة بعد. خادم quintal-mcp المحلي يعمل وجاهز."
                      : "No external BYO-MCP servers connected yet. Local quintal-mcp is active."}
                  </p>
                ) : (
                  connections.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-inner border border-q-slate bg-q-canvas p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-q-obsidian">{c.name}</p>
                        <p className="truncate font-mono text-[10px] text-q-inkMuted" dir="ltr">
                          {c.endpoint_url}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => syncConnMutation.mutate(c.id)}
                          className="rounded-md p-1.5 text-q-azure hover:bg-q-subtle"
                          title="Sync tools"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => delConnMutation.mutate(c.id)}
                          className="rounded-md p-1.5 text-q-negative hover:bg-q-negativeBg"
                          title="Remove"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
