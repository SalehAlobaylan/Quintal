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

  // BYO-MCP form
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
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">
            {isAr ? "مركز MCP (خادم قنطار وربط الخوادم الخارجية)" : "MCP Hub (quintal-mcp & BYO-MCP Registry)"}
          </h2>
          <p className="text-xs text-slate-400">
            {isAr
              ? "اربط Claude Desktop أو Cursor أو Gemini CLI بخادم قنطار عبر Streamable HTTP (/mcp) أو stdio، وأضف خوادم MCP خارجية."
              : "Connect Claude Desktop, Cursor, or Gemini CLI to quintal-mcp via Streamable HTTP (/mcp) or stdio, and register external MCP servers."}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-profit/40 bg-profit/10 px-3.5 py-1.5 font-mono text-xs text-profit">
          <Cpu className="h-3.5 w-3.5" />
          {status ? `${status.server.name} v${status.server.version} · ${status.tools.length} tools` : "Loading..."}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-loss/40 bg-loss/10 p-3 text-xs text-loss">
          {errorMsg}
        </div>
      )}

      {/* Client Config Snippets */}
      {status && (
        <div className="grid gap-4 lg:grid-cols-3">
          {Object.entries(status.client_configs).map(([clientKey, cfg]) => (
            <div key={clientKey} className="rounded-xl border border-border bg-surface p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase text-accent">
                  {clientKey.replace("_", " ")}
                </span>
                <button
                  onClick={() => copyConfig(clientKey, cfg)}
                  className="flex items-center gap-1 rounded border border-border bg-bg px-2 py-1 text-[10px] text-slate-300 hover:border-accent"
                >
                  {copiedKey === clientKey ? (
                    <>
                      <Check className="h-3 w-3 text-profit" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy JSON
                    </>
                  )}
                </button>
              </div>
              <pre
                dir="ltr"
                className="overflow-x-auto rounded-lg border border-border bg-bg p-3 font-mono text-[10px] leading-relaxed text-slate-300"
              >
                {JSON.stringify(cfg, null, 2)}
              </pre>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Tool Playground + Resources */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5 lg:col-span-2">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Terminal className="h-4 w-4 text-accent" />
            {isAr ? "اختبار أدوات quintal-mcp مباشرة" : "Interactive quintal-mcp Tool Playground"}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Tool</label>
              <select
                value={selectedTool}
                onChange={(e) => {
                  const t = e.target.value;
                  setSelectedTool(t);
                  setToolArgsJson(SAMPLE_ARGS[t] ?? "{}");
                }}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs"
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
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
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
            <label className="mb-1 block font-mono text-[11px] text-slate-400">
              Arguments (JSON)
            </label>
            <textarea
              dir="ltr"
              rows={5}
              value={toolArgsJson}
              onChange={(e) => setToolArgsJson(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg p-3 font-mono text-xs text-slate-100"
            />
          </div>

          {toolOutput && (
            <pre
              dir="ltr"
              className="max-h-64 overflow-auto rounded-lg border border-profit/30 bg-bg p-3 font-mono text-[11px] text-profit"
            >
              {toolOutput}
            </pre>
          )}
        </div>

        {/* Exposed Resources + Tools Summary */}
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Wrench className="h-4 w-4 text-accent" />
            {isAr ? "الموارد المكشوفة (Resources)" : "Exposed MCP Resources"}
          </div>
          <div className="space-y-2">
            {(status?.resources ?? []).map((r) => (
              <div key={r.uri} className="rounded-lg border border-border bg-bg p-2.5">
                <p dir="ltr" className="font-mono text-xs font-semibold text-accent">
                  {r.uri}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">{r.description}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* BYO-MCP Registry */}
      <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center gap-2 text-sm font-bold">
          <Plug className="h-4 w-4 text-accent" />
          {isAr ? "سجل خوادم MCP الخارجية (BYO-MCP)" : "BYO-MCP External Server Registry"}
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <input
            value={connName}
            onChange={(e) => setConnName(e.target.value)}
            placeholder={isAr ? "اسم الخادم (مثلاً: AlphaVantage)" : "Server name (e.g. Custom Econ MCP)"}
            className="rounded-lg border border-border bg-bg px-3 py-2 text-xs"
          />
          <input
            dir="ltr"
            value={connUrl}
            onChange={(e) => setConnUrl(e.target.value)}
            placeholder="http://localhost:9000/mcp"
            className="rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs md:col-span-2"
          />
          <div className="flex gap-2">
            <input
              dir="ltr"
              value={connAuthEnv}
              onChange={(e) => setConnAuthEnv(e.target.value)}
              placeholder="AUTH_ENV_KEY (opt)"
              className="w-full rounded-lg border border-border bg-bg px-2.5 py-2 font-mono text-xs"
            />
            <button
              onClick={() => addConnMutation.mutate()}
              disabled={!connName.trim() || !connUrl.trim() || addConnMutation.isPending}
              className="flex shrink-0 items-center gap-1 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-bg disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              {isAr ? "إضافة" : "Add"}
            </button>
          </div>
        </div>

        {connections.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500">
            {isAr
              ? "لا توجد خوادم MCP خارجية مسجلة بعد."
              : "No external MCP servers registered yet."}
          </p>
        ) : (
          <div className="space-y-2.5">
            {connections.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-bg p-3"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-100">{c.name}</p>
                  <p dir="ltr" className="font-mono text-[10px] text-slate-400">
                    {c.endpoint_url} · {c.discovered_tools.length} discovered tools
                  </p>
                  {c.discovered_tools.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1" dir="ltr">
                      {c.discovered_tools.slice(0, 8).map((dt) => (
                        <span
                          key={dt.name}
                          className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-accent"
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
                    className="flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-slate-200 hover:border-accent"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {isAr ? "اكتشاف الأدوات" : "Discover Tools"}
                  </button>
                  <button
                    onClick={() => deleteConnMutation.mutate(c.id)}
                    className="rounded p-1.5 text-slate-500 hover:text-loss"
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
      <div className="rounded-xl border border-border bg-surface p-5">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
          {isAr ? "سجل استدعاءات MCP المباشر" : "Live MCP Tool Call Audit Log"}
        </h3>
        {!status?.call_logs?.length ? (
          <p className="py-6 text-center text-xs text-slate-500">
            {isAr
              ? "لا توجد استدعاءات MCP مسجلة في هذه الجلسة بعد."
              : "No MCP tool calls recorded in this session yet."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full font-mono text-xs">
              <thead>
                <tr className="border-b border-border text-slate-400">
                  <th className="py-2 text-start">Time</th>
                  <th className="py-2 text-start">Tool</th>
                  <th className="py-2 text-start">Source</th>
                  <th className="py-2 text-end">Duration</th>
                  <th className="py-2 text-end">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {status.call_logs.slice(0, 20).map((log, i) => (
                  <tr key={i}>
                    <td className="py-2 text-slate-400">{log.ts.slice(11, 19)}</td>
                    <td className="py-2 font-semibold text-accent">{log.tool}</td>
                    <td className="py-2 text-slate-400">{log.source}</td>
                    <td className="py-2 text-end text-slate-300">{log.duration_ms} ms</td>
                    <td
                      className={`py-2 text-end font-semibold ${
                        log.status === "ok" ? "text-profit" : "text-loss"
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
