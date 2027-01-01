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
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="q-eyebrow">
              {isAr ? "02 // مختبر بناء الخوارزميات" : "02 // Strategy & Algorithm Lab"}
            </p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-q-obsidian">
              {isAr ? "محرك DSL وبيئة Python SDK المعزولة" : "Dynamic DSL & Sandboxed Python SDK"}
            </h2>
          </div>

          {/* Segmented Mode Pill */}
          <div className="flex rounded-full border border-q-slate bg-q-subtle p-1">
            <button
              onClick={() => {
                setMode("dsl");
                setSelectedStrategy(null);
                setPyValidation(null);
              }}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === "dsl"
                  ? "bg-q-obsidian text-q-surface shadow-sm"
                  : "text-q-inkSecondary hover:text-q-obsidian"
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
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                mode === "python"
                  ? "bg-q-obsidian text-q-surface shadow-sm"
                  : "text-q-inkSecondary hover:text-q-obsidian"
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
                  className="rounded-full border border-q-slate bg-q-surface px-3.5 py-1.5 text-xs font-medium text-q-inkSecondary transition hover:border-q-azure hover:bg-q-subtle hover:text-q-obsidian"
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
                  className="rounded-full border border-q-slate bg-q-surface px-3.5 py-1.5 text-xs font-medium text-q-inkSecondary transition hover:border-q-azure hover:bg-q-subtle hover:text-q-obsidian"
                >
                  {tpl.name}
                </button>
              ))}
        </div>

        {/* Authoring Card */}
        <div className="q-card space-y-5 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="q-eyebrow mb-1.5 block">
                {isAr ? "اسم الخوارزمية" : "Strategy Name"}
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isAr ? "مثلاً: تاسي ارتداد RSI(10)" : "e.g., TASI RSI(10) Reversion"}
                className="q-input w-full text-xs"
              />
            </div>
            <div>
              <label className="q-eyebrow mb-1.5 block">
                {isAr ? "التصنيف البحثي" : "Research Category"}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="q-input w-full text-xs"
              >
                <option value="mean_reversion">Mean Reversion</option>
                <option value="momentum">Momentum</option>
                <option value="trend">Trend Following</option>
                <option value="macro">Macro / Regime</option>
              </select>
            </div>
          </div>

          <div>
            <label className="q-eyebrow mb-1.5 block">
              {isAr ? "الفرضية أو الوصف" : "Hypothesis / Research Notes"}
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isAr ? "وصف مختصر لسلوك الخوارزمية..." : "Brief research hypothesis..."}
              className="q-input w-full text-xs"
            />
          </div>

          {/* Recessed Deep Obsidian Code Instrument Bay (DESIGN.md §7.5) */}
          {mode === "dsl" ? (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 flex items-center justify-between font-mono text-xs font-medium text-q-positive">
                  <span>{isAr ? "شرط الدخول (Entry DSL)" : "ENTRY SIGNAL // DSL"}</span>
                  <span className="text-[10px] text-q-inkMuted">AST VERIFIED</span>
                </label>
                <textarea
                  dir="ltr"
                  rows={2}
                  value={entryDsl}
                  onChange={(e) => setEntryDsl(e.target.value)}
                  className="q-code-bay w-full p-3.5 text-xs text-q-powder focus:border-q-azure focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 flex items-center justify-between font-mono text-xs font-medium text-q-negative">
                  <span>{isAr ? "شرط الخروج (Exit DSL)" : "EXIT SIGNAL // DSL"}</span>
                  <span className="text-[10px] text-q-inkMuted">RISK EXIT</span>
                </label>
                <textarea
                  dir="ltr"
                  rows={2}
                  value={exitDsl}
                  onChange={(e) => setExitDsl(e.target.value)}
                  className="q-code-bay w-full p-3.5 text-xs text-q-surface focus:border-q-azure focus:outline-none"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 flex items-center justify-between font-mono text-xs font-medium text-q-azureDeep">
                  <span>
                    {isAr
                      ? "كود Python المعزول (متاح: pd, np, math, indicators)"
                      : "SANDBOXED PYTHON SDK // pd, np, math, indicators"}
                  </span>
                </label>
                <textarea
                  dir="ltr"
                  rows={12}
                  value={pythonCode}
                  onChange={(e) => setPythonCode(e.target.value)}
                  className="q-code-bay w-full p-4 text-xs leading-relaxed text-[#E2EEFF] focus:border-q-azure focus:outline-none"
                />
              </div>
              <div>
                <label className="q-eyebrow mb-1.5 block">
                  {isAr ? "المعاملات الافتراضية (JSON)" : "Default Parameters (JSON)"}
                </label>
                <input
                  dir="ltr"
                  value={paramsJson}
                  onChange={(e) => setParamsJson(e.target.value)}
                  className="q-input w-full font-mono text-xs"
                />
              </div>
            </div>
          )}

          {dslValidation && mode === "dsl" && (
            <div
              className={`rounded-inner border p-3.5 text-xs ${
                dslValidation.is_valid
                  ? "border-q-positive/30 bg-q-positiveBg text-q-positive"
                  : "border-q-negative/30 bg-q-negativeBg text-q-negative"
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
                <ul className="mt-2 list-disc ps-5 text-q-obsidian">
                  {[...dslValidation.entry.errors, ...dslValidation.exit.errors].map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {pyValidation && mode === "python" && (
            <div
              className={`rounded-inner border p-3.5 text-xs ${
                pyValidation.is_valid
                  ? "border-q-positive/30 bg-q-positiveBg text-q-positive"
                  : "border-q-negative/30 bg-q-negativeBg text-q-negative"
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
                <ul className="mt-2 list-disc ps-5 text-q-obsidian">
                  {pyValidation.errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="rounded-inner border border-q-negative/30 bg-q-negativeBg p-3 text-xs font-medium text-q-negative">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={() => validateMutation.mutate()}
              disabled={validateMutation.isPending}
              className="q-btn-soft flex items-center gap-2 px-4 py-2 text-xs"
            >
              <Code2 className="h-3.5 w-3.5 text-q-azure" />
              {isAr ? "تحقق عبر المحلل (AST)" : "Validate AST"}
            </button>
            <button
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !name.trim()}
              className="q-btn-primary flex items-center gap-2 px-4 py-2 text-xs disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {isAr ? "حفظ كخوارزمية جديدة (v1)" : "Save as New (v1)"}
            </button>
            {selectedStrategy && selectedStrategy.mode === mode && (
              <button
                onClick={() => newVersionMutation.mutate()}
                disabled={newVersionMutation.isPending}
                className="q-btn-obsidian flex items-center gap-2 px-4 py-2 text-xs"
              >
                <GitBranch className="h-3.5 w-3.5 text-q-powder" />
                {isAr
                  ? `حفظ إصدار جديد v${(selectedStrategy.latest_version?.version_number ?? 1) + 1}`
                  : `Commit Version v${(selectedStrategy.latest_version?.version_number ?? 1) + 1}`}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Saved Strategies Vault */}
      <div className="q-card h-fit p-5 lg:col-span-4">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="q-eyebrow">
            {isAr ? "الخوارزميات المحفوظة" : "Saved Strategy Vault"}
          </h3>
          <span className="rounded-full bg-q-subtle px-2.5 py-0.5 font-mono text-[11px] font-medium text-q-azureDeep">
            {strategies.length}
          </span>
        </div>
        <div className="space-y-2.5">
          {strategies.length === 0 ? (
            <p className="py-10 text-center text-xs text-q-inkSecondary">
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
                className={`cursor-pointer rounded-inner border p-3.5 transition ${
                  selectedStrategy?.id === s.id
                    ? "border-q-azure bg-q-subtle shadow-sm"
                    : "border-q-slate bg-q-canvas/60 hover:border-q-powder hover:bg-q-subtle/60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-q-obsidian">{s.name}</p>
                      <span className="rounded-full bg-q-obsidian px-2 py-0.5 font-mono text-[9px] font-medium uppercase text-q-powder">
                        {s.mode}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-q-inkMuted">
                      v{s.latest_version?.version_number ?? 1} · {s.category}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMutation.mutate(s.id);
                    }}
                    className="rounded p-1 text-q-inkMuted hover:bg-q-negativeBg hover:text-q-negative"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {s.mode === "dsl" && s.latest_version?.entry_dsl && (
                  <p dir="ltr" className="mt-2 truncate font-mono text-[10px] text-q-azureDeep">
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
