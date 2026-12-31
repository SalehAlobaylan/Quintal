import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Code2, GitBranch, Save, Terminal, Trash2, XCircle } from "lucide-react";
import {
  api,
  type PythonValidationResponse,
  type Strategy,
  type StrategyValidationResponse,
} from "@/api/client";
import { useLanguage } from "@/contexts/LanguageContext";

const DSL_TEMPLATES = [
  {
    name: "RSI Mean Reversion (10)",
    category: "mean_reversion",
    entry: "RSI(10) < 30 AND CLOSE > SMA(100)",
    exit: "RSI(10) > 68",
  },
  {
    name: "Dynamic Golden Cross (20/60)",
    category: "trend",
    entry: "SMA(20) > SMA(60) AND ADX(14) > 20",
    exit: "SMA(20) < SMA(60)",
  },
  {
    name: "Bollinger Bounce (20, 2)",
    category: "mean_reversion",
    entry: "CLOSE < BB_LOWER(20, 2)",
    exit: "CLOSE > BB_MIDDLE(20, 2)",
  },
  {
    name: "MACD Momentum (12, 26, 9)",
    category: "momentum",
    entry: "MACD(12, 26, 9) > MACD_SIGNAL(12, 26, 9)",
    exit: "MACD(12, 26, 9) < MACD_SIGNAL(12, 26, 9)",
  },
];

const PYTHON_TEMPLATES = [
  {
    name: "Python EMA + Volatility Filter",
    category: "trend",
    params: '{"fast": 10, "slow": 30, "vol_cap": 0.35}',
    code: `def generate_signals(df, params):
    fast = int(params.get("fast", 10))
    slow = int(params.get("slow", 30))
    vol_cap = float(params.get("vol_cap", 0.35))

    ema_fast = indicators.ema(df["close"], fast)
    ema_slow = indicators.ema(df["close"], slow)
    ann_vol = df["close"].pct_change().rolling(20).std() * math.sqrt(252)

    entry = (ema_fast > ema_slow) & (ann_vol < vol_cap)
    exit_ = ema_fast < ema_slow
    return entry, exit_`,
  },
  {
    name: "Python RSI Z-Score Reversion",
    category: "mean_reversion",
    params: '{"rsi_period": 12, "z_window": 40}',
    code: `def generate_signals(df, params):
    rsi_p = int(params.get("rsi_period", 12))
    z_win = int(params.get("z_window", 40))

    rsi = indicators.rsi(df["close"], rsi_p)
    mean = df["close"].rolling(z_win).mean()
    std = df["close"].rolling(z_win).std()
    zscore = (df["close"] - mean) / std.replace(0, np.nan)

    entry = (rsi < 35) & (zscore < -1.2)
    exit_ = (rsi > 62) | (zscore > 0.8)
    return entry, exit_`,
  },
];

export function StrategyLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const qc = useQueryClient();

  const [mode, setMode] = useState<"dsl" | "python">("dsl");
  const [selectedStrategy, setSelectedStrategy] = useState<Strategy | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("mean_reversion");
  const [entryDsl, setEntryDsl] = useState("RSI(10) < 30 AND CLOSE > SMA(100)");
  const [exitDsl, setExitDsl] = useState("RSI(10) > 68");
  const [pythonCode, setPythonCode] = useState(PYTHON_TEMPLATES[0].code);
  const [paramsJson, setParamsJson] = useState(PYTHON_TEMPLATES[0].params);

  const [dslValidation, setDslValidation] = useState<StrategyValidationResponse | null>(null);
  const [pyValidation, setPyValidation] = useState<PythonValidationResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: strategies = [] } = useQuery({
    queryKey: ["strategies"],
    queryFn: api.listStrategies,
  });

  const validateMutation = useMutation({
    mutationFn: async () => {
      if (mode === "dsl") {
        const res = await api.validateStrategy(entryDsl, exitDsl);
        setDslValidation(res);
        setPyValidation(null);
      } else {
        const res = await api.validatePythonStrategy(pythonCode);
        setPyValidation(res);
        setDslValidation(null);
      }
    },
    onSuccess: () => setErrorMsg(null),
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const parseParams = (): Record<string, unknown> => {
    if (!paramsJson.trim()) return {};
    return JSON.parse(paramsJson);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsedParams = mode === "python" ? parseParams() : {};
      return api.createStrategy({
        name: name.trim(),
        description: description.trim() || undefined,
        mode,
        category,
        entry_dsl: mode === "dsl" ? entryDsl : undefined,
        exit_dsl: mode === "dsl" ? exitDsl : undefined,
        python_code: mode === "python" ? pythonCode : undefined,
        default_params: parsedParams,
      });
    },
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ["strategies"] });
      setSelectedStrategy(created);
      setErrorMsg(null);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const newVersionMutation = useMutation({
    mutationFn: async () => {
      if (!selectedStrategy) throw new Error("No strategy selected");
      const parsedParams = mode === "python" ? parseParams() : {};
      return api.createStrategyVersion(selectedStrategy.id, {
        entry_dsl: mode === "dsl" ? entryDsl : undefined,
        exit_dsl: mode === "dsl" ? exitDsl : undefined,
        python_code: mode === "python" ? pythonCode : undefined,
        default_params: parsedParams,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["strategies"] });
      setErrorMsg(null);
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteStrategy,
    onSuccess: (_, deletedId) => {
      qc.invalidateQueries({ queryKey: ["strategies"] });
      if (selectedStrategy?.id === deletedId) setSelectedStrategy(null);
    },
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold">
              {isAr ? "مختبر الخوارزميات (DSL & Python SDK)" : "Algorithm & Strategy Lab"}
            </h2>
            <p className="text-xs text-slate-400">
              {isAr
                ? "صمم استراتيجياتك بمعادلات DSL ديناميكية أو عبر Python SDK المعزول مع إصدارات غير قابلة للتعديل."
                : "Author strategies in Dynamic DSL or sandboxed Python SDK with immutable version history."}
            </p>
          </div>

          <div className="flex rounded-lg border border-border bg-bg p-1">
            <button
              onClick={() => {
                setMode("dsl");
                setSelectedStrategy(null);
                setPyValidation(null);
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                mode === "dsl" ? "bg-accent/15 text-accent" : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              DSL
            </button>
            <button
              onClick={() => {
                setMode("python");
                setSelectedStrategy(null);
                setDslValidation(null);
              }}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                mode === "python"
                  ? "bg-accent/15 text-accent"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Terminal className="h-3.5 w-3.5" />
              Python SDK
            </button>
          </div>
        </div>

        {/* Templates */}
        <div className="flex flex-wrap gap-2">
          {mode === "dsl"
            ? DSL_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  onClick={() => {
                    setSelectedStrategy(null);
                    setName(tpl.name);
                    setCategory(tpl.category);
                    setEntryDsl(tpl.entry);
                    setExitDsl(tpl.exit);
                    setDslValidation(null);
                  }}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-slate-300 transition hover:border-accent/50"
                >
                  {tpl.name}
                </button>
              ))
            : PYTHON_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  onClick={() => {
                    setSelectedStrategy(null);
                    setName(tpl.name);
                    setCategory(tpl.category);
                    setPythonCode(tpl.code);
                    setParamsJson(tpl.params);
                    setPyValidation(null);
                  }}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-slate-300 transition hover:border-accent/50"
                >
                  {tpl.name}
                </button>
              ))}
        </div>

        {/* Authoring Card */}
        <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                {isAr ? "اسم الخوارزمية" : "Strategy Name"}
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isAr ? "مثلاً: تاسي ارتداد RSI(10)" : "e.g., TASI RSI(10) Reversion"}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">
                {isAr ? "التصنيف البحثي" : "Category"}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs"
              >
                <option value="mean_reversion">Mean Reversion</option>
                <option value="momentum">Momentum</option>
                <option value="trend">Trend Following</option>
                <option value="macro">Macro / Regime</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">
              {isAr ? "الفرضية أو الوصف" : "Hypothesis / Notes"}
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isAr ? "وصف مختصر لسلوك الخوارزمية..." : "Brief research hypothesis..."}
              className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs"
            />
          </div>

          {mode === "dsl" ? (
            <>
              <div>
                <label className="mb-1 block font-mono text-xs text-profit">
                  {isAr ? "شرط الدخول (Entry DSL)" : "Entry Signal (DSL)"}
                </label>
                <textarea
                  dir="ltr"
                  rows={2}
                  value={entryDsl}
                  onChange={(e) => setEntryDsl(e.target.value)}
                  className="w-full rounded-lg border border-border bg-bg p-3 font-mono text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-xs text-loss">
                  {isAr ? "شرط الخروج (Exit DSL)" : "Exit Signal (DSL)"}
                </label>
                <textarea
                  dir="ltr"
                  rows={2}
                  value={exitDsl}
                  onChange={(e) => setExitDsl(e.target.value)}
                  className="w-full rounded-lg border border-border bg-bg p-3 font-mono text-xs text-slate-100"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="mb-1 block font-mono text-xs text-accent">
                  {isAr
                    ? "كود Python المعزول (متاح: pd, np, math, indicators)"
                    : "Sandboxed Python SDK (pre-injected: pd, np, math, indicators)"}
                </label>
                <textarea
                  dir="ltr"
                  rows={12}
                  value={pythonCode}
                  onChange={(e) => setPythonCode(e.target.value)}
                  className="w-full rounded-lg border border-border bg-bg p-3 font-mono text-xs leading-relaxed text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-xs text-slate-400">
                  {isAr ? "المعاملات الافتراضية (JSON)" : "Default Parameters (JSON)"}
                </label>
                <input
                  dir="ltr"
                  value={paramsJson}
                  onChange={(e) => setParamsJson(e.target.value)}
                  className="w-full rounded-lg border border-border bg-bg px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </>
          )}

          {dslValidation && mode === "dsl" && (
            <div
              className={`rounded-lg border p-3 text-xs ${
                dslValidation.is_valid
                  ? "border-profit/40 bg-profit/10 text-profit"
                  : "border-loss/40 bg-loss/10 text-loss"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {dslValidation.is_valid ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                {dslValidation.is_valid
                  ? isAr
                    ? `المعادلات صالحة · فترة التهيئة: ${dslValidation.warmup_bars} شمعة`
                    : `Valid AST · Warm-up: ${dslValidation.warmup_bars} bars`
                  : isAr
                    ? "يوجد أخطاء نحوية في المعادلة"
                    : "DSL Validation Failed"}
              </div>
              {!dslValidation.is_valid && (
                <ul className="mt-2 list-disc ps-5 text-slate-200">
                  {[...dslValidation.entry.errors, ...dslValidation.exit.errors].map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {pyValidation && mode === "python" && (
            <div
              className={`rounded-lg border p-3 text-xs ${
                pyValidation.is_valid
                  ? "border-profit/40 bg-profit/10 text-profit"
                  : "border-loss/40 bg-loss/10 text-loss"
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                {pyValidation.is_valid ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                {pyValidation.is_valid
                  ? isAr
                    ? "كود Python آمن وصالح للتشغيل في بيئة العزل"
                    : "Python AST Security Check Passed"
                  : isAr
                    ? "فشل فحص الأمان/النحو لكود Python"
                    : "Python Sandbox Validation Failed"}
              </div>
              {!pyValidation.is_valid && (
                <ul className="mt-2 list-disc ps-5 text-slate-200">
                  {pyValidation.errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-loss/40 bg-loss/10 p-3 text-xs text-loss">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => validateMutation.mutate()}
              disabled={validateMutation.isPending}
              className="flex items-center gap-2 rounded-lg border border-border bg-bg px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-accent/50"
            >
              <Code2 className="h-3.5 w-3.5 text-accent" />
              {isAr ? "تحقق عبر المحلل (AST)" : "Validate AST"}
            </button>
            <button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !name.trim()}
              className="flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {isAr ? "حفظ كخوارزمية جديدة (v1)" : "Save as New (v1)"}
            </button>
            {selectedStrategy && selectedStrategy.mode === mode && (
              <button
                onClick={() => newVersionMutation.mutate()}
                disabled={newVersionMutation.isPending}
                className="flex items-center gap-2 rounded-lg border border-accent/50 bg-accent/10 px-4 py-2 text-xs font-semibold text-accent transition hover:bg-accent/20"
              >
                <GitBranch className="h-3.5 w-3.5" />
                {isAr
                  ? `حفظ إصدار جديد v${(selectedStrategy.latest_version?.version_number ?? 1) + 1}`
                  : `Commit Version v${(selectedStrategy.latest_version?.version_number ?? 1) + 1}`}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Saved Strategies */}
      <div className="rounded-xl border border-border bg-surface p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-300">
          {isAr
            ? `الخوارزميات المحفوظة (${strategies.length})`
            : `Saved Strategies (${strategies.length})`}
        </h3>
        <div className="space-y-2.5">
          {strategies.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              {isAr ? "لا توجد خوارزميات محفوظة بعد." : "No strategies saved yet."}
            </p>
          ) : (
            strategies.map((s) => (
              <div
                key={s.id}
                onClick={() => {
                  setSelectedStrategy(s);
                  setMode(s.mode === "python" ? "python" : "dsl");
                  setName(s.name);
                  setDescription(s.description || "");
                  setCategory(s.category);
                  if (s.mode === "python") {
                    setPythonCode(s.latest_version?.python_code || "");
                    setParamsJson(JSON.stringify(s.latest_version?.default_params || {}));
                  } else {
                    setEntryDsl(s.latest_version?.entry_dsl || "");
                    setExitDsl(s.latest_version?.exit_dsl || "");
                  }
                }}
                className={`cursor-pointer rounded-lg border bg-bg p-3 transition ${
                  selectedStrategy?.id === s.id
                    ? "border-accent"
                    : "border-border hover:border-accent/40"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-slate-100">{s.name}</p>
                      <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[9px] uppercase text-accent">
                        {s.mode}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                      v{s.latest_version?.version_number ?? 1} · {s.category}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMutation.mutate(s.id);
                    }}
                    className="rounded p-1 text-slate-500 hover:text-loss"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {s.mode === "dsl" && s.latest_version?.entry_dsl && (
                  <p dir="ltr" className="mt-2 truncate font-mono text-[10px] text-profit">
                    IN: {s.latest_version.entry_dsl}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
