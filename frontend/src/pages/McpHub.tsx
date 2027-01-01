import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Cpu,
  Play,
  Plug,
  Plus,
  RefreshCw,
  Terminal,
  Trash2,
  Wrench,
} from "lucide-react";
import { api } from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";

const SAMPLE_ARGS: Record<string, string> = {
  validate_strategy: JSON.stringify(
    { mode: "dsl", entry_dsl: "RSI(10) < 30 AND CLOSE > SMA(100)", exit_dsl: "RSI(10) > 68" },
    null,
    2
  ),
  query_series: JSON.stringify(
    { series_type: "market", symbol: "2222.SR", limit: 5 },
    null,
    2
  ),
  sync_market_data: JSON.stringify(
    { ticker: "2222.SR", start_date: "2024-01-01", end_date: "2025-12-31" },
    null,
    2
  ),
  sync_macro_series: JSON.stringify({ code: "FRED:DCOILBRENTEU" }, null, 2),
};

export function McpHub() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedTool, setSelectedTool] = useState("validate_strategy");
  const [toolArgsJson, setToolArgsJson] = useState(SAMPLE_ARGS.validate_strategy);
  const [toolOutput, setToolOutput] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [connName, setConnName] = useState("");
  const [connUrl, setConnUrl] = useState("");
  const [connAuthEnv, setConnAuthEnv] = useState("");

  const { data: status } = useQuery({
    queryKey: ["mcp-status"],
    queryFn: api.getMcpStatus,
    refetchInterval: 8000,
  });

  const { data: connections = [] } = useQuery({
    queryKey: ["mcp-connections"],
    queryFn: api.listMcpConnections,
  });

  const testToolMutation = useMutation({
    mutationFn: async () => {
      const parsed = toolArgsJson.trim() ? JSON.parse(toolArgsJson) : {};
      return api.testMcpTool(selectedTool, parsed);
    },
    onSuccess: (res) => {
      setToolOutput(JSON.stringify(res.output, null, 2));
      setErrorMsg(null);
      qc.invalidateQueries({ queryKey: ["mcp-status"] });
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const addConnMutation = useMutation({
    mutationFn: () =>
      api.addMcpConnection({
        name: connName,
        endpoint_url: connUrl,
        transport: "streamable_http",
        auth_header_env_key: connAuthEnv.trim() || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mcp-connections"] });
      setConnName("");
      setConnUrl("");
      setConnAuthEnv("");
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const syncConnMutation = useMutation({
    mutationFn: api.syncMcpConnection,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["mcp-connections"] });
      setErrorMsg(null);
    },
    onError: (e: Error) => setErrorMsg(e.message),
  });

  const deleteConnMutation = useMutation({
    mutationFn: api.deleteMcpConnection,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["mcp-connections"] }),
  });

  const copyConfig = (key: string, obj: unknown) => {
    navigator.clipboard?.writeText(JSON.stringify(obj, null, 2));
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Header + Deep Obsidian Live MCP Runtime Anchor */}
      <div className="q-obsidian-card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-q-powder/80">
            {isAr ? "07 // بروتوكول سياق النماذج (MCP)" : "07 // Model Context Protocol Runtime"}
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-q-surface">
            {isAr ? "مركز quintal-mcp وسجل الخوادم الخارجية" : "quintal-mcp Server & BYO-MCP Registry"}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {isAr
              ? "اربط Claude Desktop أو Cursor أو Gemini CLI بخادم قنطار عبر Streamable HTTP (/mcp) أو stdio."
              : "Connect Claude Desktop, Cursor, or Gemini CLI via Streamable HTTP (/mcp) or stdio."}
          </p>
        </div>

        <div className="flex items-center gap-2.5 rounded-full border border-q-obsidianBorder bg-q-obsidianSurface px-4 py-2 font-mono text-xs text-q-powder">
          <span className="h-2 w-2 rounded-full bg-q-positive" />
          <Cpu className="h-3.5 w-3.5 text-q-azure" />
          {status
            ? `${status.server.name} v${status.server.version} · ${status.tools.length} tools`
            : "Syncing..."}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-inner border border-q-negative/30 bg-q-negativeBg p-3.5 text-xs font-medium text-q-negative">
          {errorMsg}
        </div>
      )}

      {/* Client Config Snippets */}
      {status && (
        <div className="grid gap-5 lg:grid-cols-3">
          {Object.entries(status.client_configs).map(([clientKey, cfg]) => (
            <div key={clientKey} className="q-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-xs font-semibold uppercase text-q-obsidian">
                  {clientKey.replace("_", " ")}
                </span>
                <button
                  onClick={() => copyConfig(clientKey, cfg)}
                  className="q-btn-soft flex items-center gap-1 px-2.5 py-1 text-[10px]"
                >
                  {copiedKey === clientKey ? (
                    <>
                      <Check className="h-3 w-3 text-q-positive" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3 text-q-azure" /> Copy JSON
                    </>
                  )}
                </button>
              </div>
              <pre
                dir="ltr"
                className="q-code-bay overflow-x-auto p-3.5 text-[10px] leading-relaxed text-q-powder"
              >
                {JSON.stringify(cfg, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Tool Playground + Numbered Exposed Resources */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="q-card space-y-4 p-6 lg:col-span-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-q-obsidian">
            <Terminal className="h-4 w-4 text-q-azure" />
            {isAr ? "اختبار أدوات quintal-mcp مباشرة" : "Interactive quintal-mcp Tool Playground"}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="q-eyebrow mb-1.5 block">Tool</label>
              <select
                value={selectedTool}
                onChange={(e) => {
                  const t = e.target.value;
                  setSelectedTool(t);
                  setToolArgsJson(SAMPLE_ARGS[t] ?? "{}");
                }}
                className="q-input w-full font-mono text-xs"
              >
                {(status?.tools ?? []).map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={() => testToolMutation.mutate()}
                disabled={testToolMutation.isPending}
                className="q-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {testToolMutation.isPending
                  ? isAr
                    ? "جاري التنفيذ..."
                    : "Executing..."
                  : isAr
                    ? "تنفيذ الأداة"
                    : "Invoke Tool"}
              </button>
            </div>
          </div>

          <div>
            <label className="q-eyebrow mb-1.5 block">Arguments (JSON)</label>
            <textarea
              dir="ltr"
              rows={5}
              value={toolArgsJson}
              onChange={(e) => setToolArgsJson(e.target.value)}
              className="q-code-bay w-full p-3.5 text-xs text-q-powder focus:border-q-azure focus:outline-none"
            />
          </div>

          {toolOutput && (
            <pre
              dir="ltr"
              className="q-code-bay max-h-64 overflow-auto p-4 text-[11px] text-emerald-300"
            >
              {toolOutput}
            </pre>
          )}
        </div>

        {/* Numbered Exposed Resources (Scientific Index Style) */}
        <div className="q-card space-y-4 p-6 lg:col-span-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-q-obsidian">
            <Wrench className="h-4 w-4 text-q-azure" />
            {isAr ? "الموارد المكشوفة (Resources)" : "Exposed MCP Resources"}
          </div>
          <div className="divide-y divide-q-subtle">
            {(status?.resources ?? []).map((r, i) => (
              <div key={r.uri} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                <span className="font-mono text-[10px] font-semibold text-q-azure">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <p dir="ltr" className="font-mono text-xs font-semibold text-q-obsidian">
                    {r.uri}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-q-inkSecondary">
                    {r.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* BYO-MCP Registry */}
      <div className="q-card space-y-4 p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-q-obsidian">
          <Plug className="h-4 w-4 text-q-azure" />
          {isAr ? "سجل خوادم MCP الخارجية (BYO-MCP)" : "BYO-MCP External Server Registry"}
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <input
            value={connName}
            onChange={(e) => setConnName(e.target.value)}
            placeholder={isAr ? "اسم الخادم (مثلاً: AlphaVantage)" : "Server name (e.g. Custom Econ MCP)"}
            className="q-input text-xs"
          />
          <input
            dir="ltr"
            value={connUrl}
            onChange={(e) => setConnUrl(e.target.value)}
            placeholder="http://localhost:9000/mcp"
            className="q-input font-mono text-xs md:col-span-2"
          />
          <div className="flex gap-2">
            <input
              dir="ltr"
              value={connAuthEnv}
              onChange={(e) => setConnAuthEnv(e.target.value)}
              placeholder="AUTH_ENV_KEY (opt)"
              className="q-input w-full font-mono text-xs"
            />
            <button
              onClick={() => addConnMutation.mutate()}
              disabled={!connName.trim() || !connUrl.trim() || addConnMutation.isPending}
              className="q-btn-primary flex shrink-0 items-center gap-1 px-3.5 py-2 text-xs disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              {isAr ? "إضافة" : "Add"}
            </button>
          </div>
        </div>

        {connections.length === 0 ? (
          <p className="py-4 text-center text-xs text-q-inkSecondary">
            {isAr
              ? "لا توجد خوادم MCP خارجية مسجلة بعد."
              : "No external MCP servers registered yet."}
          </p>
        ) : (
          <div className="space-y-2.5">
            {connections.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-inner border border-q-slate bg-q-canvas/70 p-3.5"
              >
                <div>
                  <p className="text-xs font-semibold text-q-obsidian">{c.name}</p>
                  <p dir="ltr" className="font-mono text-[10px] text-q-inkMuted">
                    {c.endpoint_url} · {c.discovered_tools.length} discovered tools
                  </p>
                  {c.discovered_tools.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1" dir="ltr">
                      {c.discovered_tools.slice(0, 8).map((dt) => (
                        <span
                          key={dt.name}
                          className="rounded-full bg-q-subtle px-2 py-0.5 font-mono text-[10px] text-q-azureDeep"
                        >
                          {dt.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => syncConnMutation.mutate(c.id)}
                    disabled={syncConnMutation.isPending}
                    className="q-btn-soft flex items-center gap-1 px-3 py-1.5 text-xs"
                  >
                    <RefreshCw className="h-3 w-3 text-q-azure" />
                    {isAr ? "اكتشاف الأدوات" : "Discover Tools"}
                  </button>
                  <button
                    onClick={() => deleteConnMutation.mutate(c.id)}
                    className="rounded p-1.5 text-q-inkMuted hover:bg-q-negativeBg hover:text-q-negative"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live MCP Tool Call Audit Log */}
      <div className="q-card overflow-hidden">
        <div className="border-b border-q-slate px-5 py-3.5">
          <h3 className="q-eyebrow">
            {isAr ? "سجل استدعاءات MCP المباشر" : "Live MCP Tool Call Audit Log"}
          </h3>
        </div>
        {!status?.call_logs?.length ? (
          <p className="py-8 text-center text-xs text-q-inkSecondary">
            {isAr
              ? "لا توجد استدعاءات MCP مسجلة في هذه الجلسة بعد."
              : "No MCP tool calls recorded in this session yet."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full font-mono text-xs tabular-nums">
              <thead>
                <tr className="border-b border-q-slate bg-q-canvas/80 text-[11px] uppercase tracking-wider text-q-inkMuted">
                  <th className="px-5 py-2.5 text-start">Time</th>
                  <th className="px-4 py-2.5 text-start">Tool</th>
                  <th className="px-4 py-2.5 text-start">Source</th>
                  <th className="px-4 py-2.5 text-end">Duration</th>
                  <th className="px-5 py-2.5 text-end">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-q-subtle">
                {status.call_logs.slice(0, 20).map((log, i) => (
                  <tr key={i} className="hover:bg-q-subtle/40">
                    <td className="px-5 py-2.5 text-q-inkMuted">{log.ts.slice(11, 19)}</td>
                    <td className="px-4 py-2.5 font-semibold text-q-azureDeep">{log.tool}</td>
                    <td className="px-4 py-2.5 text-q-inkSecondary">{log.source}</td>
                    <td className="px-4 py-2.5 text-end text-q-obsidian">{log.duration_ms} ms</td>
                    <td
                      className={`px-5 py-2.5 text-end font-semibold ${
                        log.status === "ok" ? "text-q-positive" : "text-q-negative"
                      }`}
                    >
                      {log.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
