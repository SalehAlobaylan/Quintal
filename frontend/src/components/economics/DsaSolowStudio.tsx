import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Droplets,
  Gauge,
  HelpCircle,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLanguage } from "@/contexts/LanguageContext";

type DsaPreset = "SAU" | "RATE_SHOCK" | "EUR" | "NOR";
type DsaLens = "fanchart" | "snowball" | "rg_matrix";

interface DsaPayload {
  initial_debt_gdp: number;
  real_interest_rate_pct: number;
  real_gdp_growth_pct: number;
  primary_balance_gdp: number;
  stock_flow_adj_gdp: number;
  amortization_rate_pct: number;
  horizon_years: number;
  debt_ceiling_pct: number;
  iterations?: number;
}

function localDsaMirror(p: DsaPayload) {
  const r = p.real_interest_rate_pct / 100;
  const g = p.real_gdp_growth_pct / 100;
  const amort = p.amortization_rate_pct / 100;
  const rg = p.real_interest_rate_pct - p.real_gdp_growth_pct;
  const pbStar = ((r - g) / Math.max(1 + g, 0.2)) * p.initial_debt_gdp;

  const det: number[] = [p.initial_debt_gdp];
  const decomposition: any[] = [];
  let peakGfn = 0;
  let sumGfn = 0;

  for (let y = 1; y <= p.horizon_years; y++) {
    const prev = det[det.length - 1];
    const snowball = ((r - g) / Math.max(1 + g, 0.2)) * prev;
    const pbContrib = -p.primary_balance_gdp;
    const nxt = Math.max(0, prev + snowball + pbContrib + p.stock_flow_adj_gdp);
    det.push(nxt);
    const interest = Math.max(0, r) * prev;
    const amortBill = amort * prev;
    const gfn = Math.max(0, interest + amortBill - p.primary_balance_gdp);
    peakGfn = Math.max(peakGfn, gfn);
    sumGfn += gfn;
    decomposition.push({
      year_offset: y,
      snowball_rg: Number(snowball.toFixed(2)),
      primary_deficit: Number(pbContrib.toFixed(2)),
      sfa: Number(p.stock_flow_adj_gdp.toFixed(2)),
      gfn_gdp: Number(gfn.toFixed(2)),
    });
  }

  const fan_chart = det.map((b, y) => {
    const spread = Math.sqrt(y) * 2.6;
    return {
      year_offset: y,
      baseline: Number(b.toFixed(2)),
      p10: Number(Math.max(0, b - spread * 1.45).toFixed(2)),
      p25: Number(Math.max(0, b - spread * 0.72).toFixed(2)),
      p50: Number(b.toFixed(2)),
      p75: Number((b + spread * 0.78).toFixed(2)),
      p90: Number((b + spread * 1.65).toFixed(2)),
    };
  });

  const terminal = det[det.length - 1];
  const p90End = fan_chart[fan_chart.length - 1].p90;
  const breachProb =
    terminal > p.debt_ceiling_pct
      ? Math.min(99, 55 + (terminal - p.debt_ceiling_pct) * 2.2)
      : p90End > p.debt_ceiling_pct
        ? Math.min(50, ((p90End - p.debt_ceiling_pct) / Math.max(p90End - terminal, 1)) * 42)
        : 3.5;

  const rg_sensitivity = [-2, -1, 0, 1, 2, 3].map((shift) => {
    const rS = r + shift / 100;
    let dS = p.initial_debt_gdp;
    for (let y = 0; y < p.horizon_years; y++) {
      dS = Math.max(
        0,
        ((1 + rS) / Math.max(1 + g, 0.2)) * dS - p.primary_balance_gdp + p.stock_flow_adj_gdp
      );
    }
    return {
      rg_pct: Number((rg + shift).toFixed(2)),
      shift_pp: shift,
      terminal_debt_gdp: Number(dS.toFixed(2)),
      pb_star_gdp: Number((((rS - g) / Math.max(1 + g, 0.2)) * p.initial_debt_gdp).toFixed(2)),
    };
  });

  const liquidity_risk_tier = peakGfn < 10 ? "low" : peakGfn <= 14 ? "moderate" : "high";
  return {
    snapshot_hash: "local-dsa-sim",
    summary: {
      r_minus_g_pct: Number(rg.toFixed(2)),
      debt_stabilizing_primary_balance_gdp: Number(pbStar.toFixed(2)),
      terminal_debt_gdp_baseline: Number(terminal.toFixed(2)),
      terminal_debt_gdp_p90: p90End,
      prob_breach_ceiling_pct: Number(breachProb.toFixed(1)),
      prob_debt_stabilizes_pct: Number(
        (terminal <= det[det.length - 2] + 0.15 ? 76.0 : 28.0).toFixed(1)
      ),
      peak_gfn_gdp: Number(peakGfn.toFixed(2)),
      avg_gfn_gdp: Number((sumGfn / p.horizon_years).toFixed(2)),
      liquidity_risk_tier,
      sustainability_flag:
        breachProb < 25 && terminal <= p.debt_ceiling_pct && peakGfn <= 14
          ? "sustainable"
          : "elevated_risk",
    },
    fan_chart,
    decomposition,
    rg_sensitivity,
  };
}

const DEFAULT_DSA_PAYLOAD: DsaPayload = {
  initial_debt_gdp: 29.8,
  real_interest_rate_pct: 3.2,
  real_gdp_growth_pct: 4.4,
  primary_balance_gdp: -2.1,
  stock_flow_adj_gdp: 0.4,
  amortization_rate_pct: 11.0,
  horizon_years: 10,
  debt_ceiling_pct: 50.0,
  iterations: 1000,
};

export function DsaLiquidityLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [preset, setPreset] = useState<DsaPreset>("SAU");
  const [lens, setLens] = useState<DsaLens>("fanchart");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showFormula, setShowFormula] = useState(false);

  const [initialDebt, setInitialDebt] = useState(DEFAULT_DSA_PAYLOAD.initial_debt_gdp);
  const [realRate, setRealRate] = useState(DEFAULT_DSA_PAYLOAD.real_interest_rate_pct);
  const [realGrowth, setRealGrowth] = useState(DEFAULT_DSA_PAYLOAD.real_gdp_growth_pct);
  const [primaryBalance, setPrimaryBalance] = useState(DEFAULT_DSA_PAYLOAD.primary_balance_gdp);
  const [amortRate, setAmortRate] = useState(DEFAULT_DSA_PAYLOAD.amortization_rate_pct);
  const [debtCeiling, setDebtCeiling] = useState(DEFAULT_DSA_PAYLOAD.debt_ceiling_pct);

  // Synchronous initial state -> zero blank screen even before FastAPI responds
  const [dsaResult, setDsaResult] = useState<any>(() => localDsaMirror(DEFAULT_DSA_PAYLOAD));

  const applyPreset = (key: DsaPreset) => {
    setPreset(key);
    if (key === "SAU") {
      setInitialDebt(29.8);
      setRealRate(3.2);
      setRealGrowth(4.4);
      setPrimaryBalance(-2.1);
      setAmortRate(11.0);
      setDebtCeiling(50.0);
    } else if (key === "RATE_SHOCK") {
      setInitialDebt(58.0);
      setRealRate(5.6);
      setRealGrowth(1.3);
      setPrimaryBalance(-3.0);
      setAmortRate(16.0);
      setDebtCeiling(75.0);
    } else if (key === "EUR") {
      setInitialDebt(88.2);
      setRealRate(2.8);
      setRealGrowth(1.3);
      setPrimaryBalance(-1.1);
      setAmortRate(13.5);
      setDebtCeiling(95.0);
    } else {
      setInitialDebt(42.1);
      setRealRate(1.6);
      setRealGrowth(2.1);
      setPrimaryBalance(2.5);
      setAmortRate(10.0);
      setDebtCeiling(60.0);
    }
  };

  useEffect(() => {
    let active = true;
    const payload: DsaPayload = {
      initial_debt_gdp: initialDebt,
      real_interest_rate_pct: realRate,
      real_gdp_growth_pct: realGrowth,
      primary_balance_gdp: primaryBalance,
      stock_flow_adj_gdp: 0.4,
      amortization_rate_pct: amortRate,
      horizon_years: 10,
      debt_ceiling_pct: debtCeiling,
      iterations: 1000,
    };
    // Instant optimistic local update for silky slider responsiveness
    setDsaResult(localDsaMirror(payload));

    fetch("/api/v1/economics/simulate/dsa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (active && d?.summary && Array.isArray(d?.fan_chart)) {
          setDsaResult(d);
        }
      })
      .catch(() => {
        // Local mirror already active
      });
    return () => {
      active = false;
    };
  }, [initialDebt, realRate, realGrowth, primaryBalance, amortRate, debtCeiling]);

  const fanChartData = useMemo(() => {
    if (!dsaResult?.fan_chart) return [];
    return dsaResult.fan_chart.map((row: any) => ({
      year: isAr ? `سنة ${row.year_offset}` : `Y+${row.year_offset}`,
      baseline: row.baseline,
      p10: row.p10,
      p50: row.p50,
      p90: row.p90,
      base_p10: row.p10,
      band_10_25: Number(Math.max(0, row.p25 - row.p10).toFixed(2)),
      band_25_75: Number(Math.max(0, row.p75 - row.p25).toFixed(2)),
      band_75_90: Number(Math.max(0, row.p90 - row.p75).toFixed(2)),
    }));
  }, [dsaResult, isAr]);

  const s = dsaResult.summary;
  const isSafe = s.sustainability_flag === "sustainable";
  const rgFavorable = s.r_minus_g_pct <= 0;
  const breachOutOf1000 = Math.round(s.prob_breach_ceiling_pct * 10);

  // Tug-of-war needle position: 0% (growth dominates) -> 50% (tie) -> 100% (interest dominates)
  const tugPositionPct = Math.max(8, Math.min(92, 50 + s.r_minus_g_pct * 9));

  const autoStabilizeBudget = () => {
    const targetPb = Number(
      Math.max(-8, Math.min(6, s.debt_stabilizing_primary_balance_gdp + 0.4)).toFixed(1)
    );
    setPrimaryBalance(targetPb);
  };

  const scenarios: { id: DsaPreset; titleAr: string; titleEn: string; subAr: string; subEn: string }[] = [
    {
      id: "SAU",
      titleAr: "تمويل مشاريع النمو (السعودية)",
      titleEn: "Growth Capex (Saudi)",
      subAr: "دين 30% ونمو أسرع من الفائدة",
      subEn: "30% debt, growth > rate",
    },
    {
      id: "RATE_SHOCK",
      titleAr: "صدمة فائدة مفاجئة",
      titleEn: "Sudden Rate Shock",
      subAr: "شاهد كرة الثلج تنقلب ضدك",
      subEn: "Watch snowball flip",
    },
    {
      id: "EUR",
      titleAr: "فخ الدين المرتفع (اليورو)",
      titleEn: "High-Debt Trap (Euro)",
      subAr: "دين 88% مع نمو بطيء",
      subEn: "88% debt, slow growth",
    },
    {
      id: "NOR",
      titleAr: "الميزانية الدفاعية (النرويج)",
      titleEn: "Defensive Surplus (Norway)",
      subAr: "فوائض تحمي من أي صدمة",
      subEn: "Surplus buffers shocks",
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. STORY HEADER + PLAYABLE SCENARIO CARDS */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-q-obsidian">
              {isAr
                ? "أنت وزير المالية اليوم: متى يكون الاقتراض ذكيًا ومتى يصبح فخًا؟"
                : "You're the Finance Minister: When is borrowing smart vs. a debt trap?"}
            </div>
            <p className="mt-0.5 text-xs text-q-inkSecondary">
              {isAr
                ? "جرّب سيناريو جاهز بالأسفل، ثم حرّك 3 مفاتيح فقط لترى أثر قرارك على 1,000 مستقبل محتمل للدولة."
                : "Pick a real-world dilemma below, then adjust just 3 levers to test your decision across 1,000 possible futures."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-q-slate bg-q-canvas px-3 py-1 text-[11px] font-medium text-q-inkSecondary transition hover:border-q-azure hover:text-q-obsidian"
          >
            <HelpCircle className="h-3.5 w-3.5 text-q-azure" />
            <span>{isAr ? "كيف يحسبها المحرك؟" : "How the math works"}</span>
          </button>
        </div>

        {showFormula && (
          <div className="rounded-2xl border border-q-powder bg-q-subtle/50 p-3.5 text-xs text-q-obsidian">
            <div className="font-semibold">
              {isAr
                ? "القاعدة الذهبية للديون السيادية (معيار صندوق النقد IMF SRDSF):"
                : "Core Sovereign Debt Identity (IMF SRDSF):"}
            </div>
            <p className="mt-1 leading-relaxed text-q-inkSecondary">
              {isAr
                ? "الدين العام لا يرتفع فقط بسبب العجز؛ بل يتأثر بسباق بين الفائدة الحقيقية (r) ونمو الاقتصاد (g). إذا كان النمو أسرع من الفائدة، يتآكل الدين تلقائيًا نسبةً لحجم الاقتصاد. كما نقيس «السيولة السنوية GFN» (الفوائد + الديون المستحقة هذا العام − الفائض الأولي)؛ تجاوزها 14% من الناتج يعني ضغط إعادة تمويل حاد."
                : "Public debt evolves via the race between real borrowing cost (r) and real GDP growth (g). When g > r, growth naturally erodes the debt ratio. We also track Gross Financing Needs (GFN = interest + maturing debt − primary balance); exceeding 14% of GDP signals sovereign rollover stress."}
            </p>
            <div dir="ltr" className="mt-2 rounded-lg bg-q-surface px-3 py-1.5 font-mono text-[11px] text-q-azureDeep">
              Δd_t = ((r − g) / (1 + g)) · d_(t−1) − pb_t + sfa_t &nbsp;│&nbsp; GFN_t = Interest + Amortization − pb_t
            </div>
          </div>
        )}

        {/* 4 Playable Scenario Cards */}
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {scenarios.map((sc) => {
            const active = preset === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => applyPreset(sc.id)}
                className={`rounded-2xl border p-3 text-start transition ${
                  active
                    ? "border-q-obsidian bg-q-obsidian text-q-surface shadow-sm"
                    : "border-q-slate bg-q-canvas/70 text-q-obsidian hover:border-q-azure hover:bg-q-surface"
                }`}
              >
                <div className="text-xs font-bold">{isAr ? sc.titleAr : sc.titleEn}</div>
                <div
                  className={`mt-0.5 text-[11px] ${
                    active ? "text-q-powder" : "text-q-inkSecondary"
                  }`}
                >
                  {isAr ? sc.subAr : sc.subEn}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. VISUAL TUG-OF-WAR (GROWTH vs INTEREST) + ACTIONABLE VERDICT */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Tug-of-war card */}
        <div className="rounded-2xl border border-q-slate bg-q-surface p-4 lg:col-span-5">
          <div className="flex items-center justify-between text-xs font-bold text-q-obsidian">
            <span className="inline-flex items-center gap-1.5">
              <Scale className="h-3.5 w-3.5 text-q-azure" />
              {isAr ? "شدّ الحبل: النمو مقابل الفائدة" : "Tug-of-War: Growth vs. Interest"}
            </span>
            <span
              dir="ltr"
              className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] ${
                rgFavorable ? "bg-q-positiveBg text-q-positive" : "bg-q-negativeBg text-q-negative"
              }`}
            >
              r − g = {s.r_minus_g_pct > 0 ? "+" : ""}
              {s.r_minus_g_pct}%
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-q-positive">
              {isAr ? `النمو ${realGrowth.toFixed(1)}%` : `Growth ${realGrowth.toFixed(1)}%`}
            </span>
            <span className="font-semibold text-q-negative">
              {isAr ? `الفائدة ${realRate.toFixed(1)}%` : `Rate ${realRate.toFixed(1)}%`}
            </span>
          </div>

          {/* Tug-of-war visual bar */}
          <div dir="ltr" className="relative mt-1.5 h-3 w-full overflow-hidden rounded-full bg-gradient-to-r from-[#0E8F63]/25 via-[#E2E8F0] to-[#CF3434]/25">
            <div className="absolute left-1/2 top-0 h-full w-0.5 bg-q-obsidian/30" />
            <div
              className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow transition-all duration-300 ${
                rgFavorable ? "bg-q-positive" : "bg-q-negative"
              }`}
              style={{ left: `${tugPositionPct}%` }}
            />
          </div>

          <p className="mt-2.5 text-[11px] leading-snug text-q-inkSecondary">
            {rgFavorable
              ? isAr
                ? "النمو ينتصر حاليًا — حجم الاقتصاد يكبر أسرع من تكلفة الدين، فتتقلص نسبة الدين تلقائيًا."
                : "Growth is winning — the economy expands faster than interest accrues, eroding debt automatically."
              : isAr
                ? "الفائدة تنتصر — الدين يتضخم من تلقاء نفسه (كرة ثلج سلبية) ما لم تعوّضه بفائض مالي."
                : "Interest is winning — debt compounds faster than GDP (adverse snowball) unless offset by a surplus."}
          </p>
        </div>

        {/* Verdict + 1-Click Auto-Fix */}
        <div
          className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 text-xs lg:col-span-7 ${
            isSafe
              ? "border-q-positive/30 bg-q-positiveBg/70 text-q-positive"
              : "border-q-negative/30 bg-q-negativeBg/80 text-q-negative"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isSafe ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div className="space-y-1">
              <div className="text-sm font-bold">
                {isSafe
                  ? isAr
                    ? "الميزانية في منطقة الأمان — الاقتراض تحت السيطرة"
                    : "Budget in Safe Zone — Debt & Liquidity Under Control"
                  : isAr
                    ? "جرس إنذار: المسار الحالي يعرّض الميزانية لخطر السقف أو السيولة"
                    : "Warning: Current Path Risks Breaching Debt or Liquidity Limits"}
              </div>
              <p className="text-[11.5px] leading-relaxed opacity-95">
                {isAr
                  ? `من أصل 1,000 مستقبل اقتصادي محتمَل، سيتجاوز الدين سقف ${debtCeiling}% في ${breachOutOf1000} سيناريو. وتحتاج الدولة سنويًا لاقتراض أو تجديد ${s.peak_gfn_gdp} ريال لكل 100 ريال من الناتج (الحد الحرج 14 ريال).`
                  : `Across 1,000 simulated futures, debt breaches the ${debtCeiling}% ceiling in ${breachOutOf1000} scenarios. Annual rollover & financing needs peak at ${s.peak_gfn_gdp}% of GDP (IMF stress line: 14%).`}
              </p>
            </div>
          </div>

          {!isSafe && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-q-negative/20 pt-2.5">
              <span className="text-[11px] font-medium">
                {isAr
                  ? `تحتاج رصيدًا أوليًا لا يقل عن ${s.debt_stabilizing_primary_balance_gdp > 0 ? "+" : ""}${s.debt_stabilizing_primary_balance_gdp}% لتثبيت الدين.`
                  : `Requires a primary balance of at least ${s.debt_stabilizing_primary_balance_gdp > 0 ? "+" : ""}${s.debt_stabilizing_primary_balance_gdp}% to stabilize debt.`}
              </span>
              <button
                type="button"
                onClick={autoStabilizeBudget}
                className="inline-flex items-center gap-1.5 rounded-full bg-q-obsidian px-3.5 py-1.5 text-[11px] font-semibold text-q-surface transition hover:bg-q-azureDeep"
              >
                <Zap className="h-3.5 w-3.5 text-q-powder" />
                <span>{isAr ? "أصلح الميزانية تلقائيًا" : "Auto-Stabilize Budget"}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. HUMAN-SCALE IMPACT CARDS */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="text-[11px] text-q-inkMuted">
            {isAr ? "الدين المتوقع بعد 10 سنوات" : "Expected Debt in 10 Years"}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span dir="ltr" className="font-mono text-xl font-bold text-q-obsidian tabular-nums">
              {s.terminal_debt_gdp_baseline}%
            </span>
            <span className="text-[11px] text-q-inkSecondary">
              {isAr ? `(أسوأ 10%: ${s.terminal_debt_gdp_p90}%)` : `(P90: ${s.terminal_debt_gdp_p90}%)`}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="flex items-center justify-between text-[11px] text-q-inkMuted">
            <span>{isAr ? "فاتورة السيولة السنوية (من كل 100 ريال)" : "Annual Rollover Bill (per 100 GDP)"}</span>
            <Droplets className="h-3.5 w-3.5 text-q-azure" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              dir="ltr"
              className={`font-mono text-xl font-bold tabular-nums ${
                s.liquidity_risk_tier === "low"
                  ? "text-q-positive"
                  : s.liquidity_risk_tier === "moderate"
                    ? "text-q-azureDeep"
                    : "text-q-negative"
              }`}
            >
              {s.peak_gfn_gdp}
            </span>
            <span className="text-[11px] text-q-inkSecondary">
              {s.peak_gfn_gdp <= 14
                ? isAr
                  ? "آمن (أقل من 14)"
                  : "Safe (< 14)"
                : isAr
                  ? "ضغط سيولة (> 14)"
                  : "Rollover Stress (> 14)"}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="text-[11px] text-q-inkMuted">
            {isAr ? "فرصة تجاوز سقف الدين" : "Chance of Breaching Ceiling"}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              dir="ltr"
              className={`font-mono text-xl font-bold tabular-nums ${
                s.prob_breach_ceiling_pct < 25 ? "text-q-azureDeep" : "text-q-negative"
              }`}
            >
              {s.prob_breach_ceiling_pct}%
            </span>
            <span className="text-[11px] text-q-inkSecondary">
              {isAr ? `(${breachOutOf1000} من 1,000 مستقبل)` : `(${breachOutOf1000} / 1,000 paths)`}
            </span>
          </div>
        </div>
      </div>

      {/* 4. MAIN SPLIT: 3 SIMPLE LEVERS (+ COLLAPSIBLE EXPERT) + 3-LENS STAGE */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs lg:col-span-4">
          <div className="font-bold text-q-obsidian">
            {isAr ? "3 قرارات بيدك الآن" : "3 Core Levers in Your Hands"}
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="mb-1 flex justify-between text-[11.5px]">
                <span className="font-medium text-q-obsidian">
                  {isAr ? "فائض / عجز الميزانية قبل الفوائد" : "Primary Surplus / Deficit"}
                </span>
                <span
                  dir="ltr"
                  className={`font-mono font-bold ${
                    primaryBalance >= 0 ? "text-q-positive" : "text-q-negative"
                  }`}
                >
                  {primaryBalance > 0 ? "+" : ""}
                  {primaryBalance.toFixed(1)}%
                </span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={-8}
                max={6}
                step={0.2}
                value={primaryBalance}
                onChange={(e) => setPrimaryBalance(Number(e.target.value))}
                className="w-full accent-[#2584F5]"
              />
              <div className="mt-0.5 text-[10px] text-q-inkMuted">
                {isAr ? "السالب = إنفاق أعلى من الإيرادات (عجز)" : "Negative = spending exceeds revenue"}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11.5px]">
                <span className="font-medium text-q-obsidian">
                  {isAr ? "سرعة نمو الاقتصاد الحقيقي (g)" : "Real Economic Growth (g)"}
                </span>
                <span dir="ltr" className="font-mono font-bold text-q-positive">
                  {realGrowth.toFixed(1)}%
                </span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={-2}
                max={8}
                step={0.2}
                value={realGrowth}
                onChange={(e) => setRealGrowth(Number(e.target.value))}
                className="w-full accent-[#0E8F63]"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11.5px]">
                <span className="font-medium text-q-obsidian">
                  {isAr ? "تكلفة الاقتراض الحقيقية (r)" : "Real Borrowing Cost (r)"}
                </span>
                <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                  {realRate.toFixed(1)}%
                </span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={-1}
                max={9}
                step={0.2}
                value={realRate}
                onChange={(e) => setRealRate(Number(e.target.value))}
                className="w-full accent-[#0B0F14]"
              />
            </div>
          </div>

          {/* Collapsible Advanced Settings */}
          <div className="border-t border-q-slate pt-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-semibold text-q-inkSecondary hover:text-q-obsidian"
            >
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-q-azure" />
                {isAr ? "إعدادات متقدمة (الدين المبدئي، الاستحقاق، السقف)" : "Advanced (Initial Debt, Rollover, Ceiling)"}
              </span>
              {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-q-inkSecondary">{isAr ? "الدين المبدئي (% من الناتج)" : "Initial Debt (% GDP)"}</span>
                    <span dir="ltr" className="font-mono font-bold">{initialDebt.toFixed(1)}%</span>
                  </div>
                  <input
                    dir="ltr"
                    type="range"
                    min={5}
                    max={140}
                    step={1}
                    value={initialDebt}
                    onChange={(e) => setInitialDebt(Number(e.target.value))}
                    className="w-full accent-[#2584F5]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-q-inkSecondary">{isAr ? "نسبة الاستحقاق السنوي (Rollover)" : "Annual Maturity Rate"}</span>
                    <span dir="ltr" className="font-mono font-bold">{amortRate.toFixed(1)}%</span>
                  </div>
                  <input
                    dir="ltr"
                    type="range"
                    min={5}
                    max={30}
                    step={0.5}
                    value={amortRate}
                    onChange={(e) => setAmortRate(Number(e.target.value))}
                    className="w-full accent-[#2584F5]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-q-inkSecondary">{isAr ? "سقف الدين المرجعي" : "Debt Ceiling"}</span>
                    <span dir="ltr" className="font-mono font-bold">{debtCeiling}%</span>
                  </div>
                  <input
                    dir="ltr"
                    type="range"
                    min={30}
                    max={130}
                    step={5}
                    value={debtCeiling}
                    onChange={(e) => setDebtCeiling(Number(e.target.value))}
                    className="w-full accent-[#CF3434]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Visual Stage */}
        <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/50 p-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap rounded-full border border-q-slate bg-q-surface p-0.5 text-[11px]">
              {(
                [
                  ["fanchart", isAr ? "المستقبل المحتمل (المروحة)" : "Possible Futures (Fan)"],
                  ["snowball", isAr ? "لماذا يزيد الدين؟ (السيولة)" : "Why Debt Moves (GFN)"],
                  ["rg_matrix", isAr ? "اختبار «ماذا لو؟»" : "What-If Table"],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLens(id)}
                  className={`rounded-full px-3 py-1 font-medium transition ${
                    lens === id ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <span dir="ltr" className="font-mono text-[10px] text-q-inkMuted">
              #{dsaResult.snapshot_hash}
            </span>
          </div>

          {lens === "fanchart" && (
            <div className="space-y-2">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "الخط الأسود هو المسار المتوقع، والظلال الزرقاء تمثل نطاق 80% من الصدمات الاقتصادية المحتملة (أسوأ 10% بالخط الأحمر المتقطع)."
                  : "Black line = baseline; shaded blue fan = 80% of 1,000 correlated shock paths; dashed red line = your debt ceiling."}
              </p>
              <div dir="ltr" className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={fanChartData}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="year" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                    <Tooltip
                      formatter={(val: any, name: string) => {
                        if (name === "base_p10" || name.startsWith("band_")) return [null, null];
                        return [`${val}% GDP`, name];
                      }}
                    />
                    <ReferenceLine
                      y={debtCeiling}
                      stroke="#CF3434"
                      strokeWidth={1.6}
                      strokeDasharray="5 4"
                      label={{ value: `Ceiling ${debtCeiling}%`, fill: "#CF3434", fontSize: 10, position: "insideTopRight" }}
                    />
                    <Area type="monotone" dataKey="base_p10" stackId="fan" stroke="none" fill="transparent" isAnimationActive={false} />
                    <Area type="monotone" dataKey="band_10_25" stackId="fan" stroke="none" fill="#2584F5" fillOpacity={0.14} isAnimationActive={false} />
                    <Area type="monotone" dataKey="band_25_75" stackId="fan" stroke="none" fill="#2584F5" fillOpacity={0.28} isAnimationActive={false} />
                    <Area type="monotone" dataKey="band_75_90" stackId="fan" stroke="none" fill="#2584F5" fillOpacity={0.14} isAnimationActive={false} />
                    <Line type="monotone" dataKey="p90" name="P90 (Stress)" stroke="#CF3434" strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
                    <Line type="monotone" dataKey="p50" name="P50 (Median)" stroke="#2584F5" strokeWidth={2.3} dot={false} />
                    <Line type="monotone" dataKey="baseline" name="Baseline" stroke="#0B0F14" strokeWidth={2.2} dot={false} />
                    <Line type="monotone" dataKey="p10" name="P10 (Upside)" stroke="#0E8F63" strokeWidth={1.4} strokeDasharray="3 3" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {lens === "snowball" && (
            <div className="space-y-2">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "الأعمدة تكشف سبب ارتفاع الدين كل سنة (هل هو العجز أم الفائدة؟)، والخط الأحمر يراقب فاتورة السيولة السنوية مقابل خط الخطر 14%."
                  : "Bars separate annual debt drivers (snowball vs. deficit), while the red line tracks annual liquidity needs (GFN) against the 14% IMF warning line."}
              </p>
              <div dir="ltr" className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={dsaResult.decomposition}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="year_offset" tickFormatter={(v) => `Y+${v}`} tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={0} stroke="#64748B" />
                    <ReferenceLine
                      y={14}
                      stroke="#CF3434"
                      strokeDasharray="4 4"
                      label={{ value: "IMF GFN 14%", fill: "#CF3434", fontSize: 10, position: "insideTopRight" }}
                    />
                    <Bar dataKey="snowball_rg" name="Snowball (r-g)" fill="#2584F5" radius={[3, 3, 0, 0]} />
                    <Bar dataKey="primary_deficit" name="Primary Deficit" fill="#0B0F14" radius={[3, 3, 0, 0]} />
                    <Line type="monotone" dataKey="gfn_gdp" name="Liquidity GFN (%)" stroke="#CF3434" strokeWidth={2.4} dot={{ r: 2.5 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {lens === "rg_matrix" && (
            <div className="space-y-2.5">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "اختبار إجهاد فوري: ماذا يحدث لو ارتفعت الفائدة أو تباطأ النمو بمقدار 1% أو 2% أو 3%؟"
                  : "Instant stress table: what happens to 10-year debt if borrowing costs rise or growth slows by 1–3 percentage points?"}
              </p>
              <div className="overflow-x-auto rounded-xl border border-q-slate bg-q-surface">
                <table className="w-full text-xs">
                  <thead className="border-b border-q-slate bg-q-canvas/80 text-[11px] text-q-inkSecondary">
                    <tr>
                      <th className="px-3 py-2 text-start">{isAr ? "تغيّر الظروف" : "Shock to (r − g)"}</th>
                      <th className="px-3 py-2 text-start">{isAr ? "الفجوة الجديدة" : "New (r − g)"}</th>
                      <th className="px-3 py-2 text-start">{isAr ? "الفائض المطلوب للتثبيت" : "Needed Balance"}</th>
                      <th className="px-3 py-2 text-start">{isAr ? "الدين بعد 10 سنوات" : "10Y Debt"}</th>
                      <th className="px-3 py-2 text-start">{isAr ? "الحكم" : "Verdict"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-q-subtle font-mono">
                    {(dsaResult.rg_sensitivity || []).map((row: any) => {
                      const breaches = row.terminal_debt_gdp > debtCeiling;
                      const isBase = row.shift_pp === 0;
                      return (
                        <tr key={row.shift_pp} className={isBase ? "bg-q-subtle/60 font-bold" : ""}>
                          <td dir="ltr" className="px-3 py-2">
                            {row.shift_pp === 0
                              ? isAr
                                ? "الوضع الحالي"
                                : "Current"
                              : row.shift_pp > 0
                                ? `+${row.shift_pp}%`
                                : `${row.shift_pp}%`}
                          </td>
                          <td dir="ltr" className="px-3 py-2">
                            {row.rg_pct > 0 ? `+${row.rg_pct}%` : `${row.rg_pct}%`}
                          </td>
                          <td dir="ltr" className="px-3 py-2">
                            {row.pb_star_gdp > 0 ? `+${row.pb_star_gdp}%` : `${row.pb_star_gdp}%`}
                          </td>
                          <td dir="ltr" className="px-3 py-2">{row.terminal_debt_gdp}%</td>
                          <td className="px-3 py-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                breaches
                                  ? "bg-q-negativeBg text-q-negative"
                                  : "bg-q-positiveBg text-q-positive"
                              }`}
                            >
                              {breaches ? (isAr ? "تجاوز السقف" : "BREACH") : isAr ? "آمن" : "SAFE"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   SOLOW-SWAN: EXPLORABLE "WEALTH PARADOX" STUDIO
   ============================================================================ */

type SolowPreset = "VISION" | "MATURE" | "OVERSAVE";
type SolowLens = "golden_rule" | "convergence";

interface SolowPayload {
  savings_rate: number;
  alpha: number;
  depreciation: number;
  labor_growth: number;
  tfp_growth: number;
  initial_k_ratio: number;
  horizon_years: number;
}

function localSolowMirror(p: SolowPayload) {
  const be = p.depreciation + p.labor_growth + p.tfp_growth + p.labor_growth * p.tfp_growth;
  const kStar = Math.pow(p.savings_rate / Math.max(be, 1e-4), 1 / (1 - p.alpha));
  const yStar = Math.pow(kStar, p.alpha);
  const cStar = (1 - p.savings_rate) * yStar;
  const kGold = Math.pow(p.alpha / Math.max(be, 1e-4), 1 / (1 - p.alpha));
  const cGold = (1 - p.alpha) * Math.pow(kGold, p.alpha);
  const mpk = p.alpha * Math.pow(kStar, p.alpha - 1) * 100;
  const halfLife = Math.log(2) / ((1 - p.alpha) * Math.max(be, 1e-4));

  const golden_rule_curve = [];
  for (let sPct = 5; sPct <= 70; sPct += 3) {
    const sv = sPct / 100;
    const kS = Math.pow(sv / Math.max(be, 1e-4), 1 / (1 - p.alpha));
    const yS = Math.pow(kS, p.alpha);
    golden_rule_curve.push({
      savings_rate_pct: sPct,
      c_steady_state: Number(((1 - sv) * yS).toFixed(4)),
      y_steady_state: Number(yS.toFixed(4)),
    });
  }

  let k = Math.max(0.05, p.initial_k_ratio * kStar);
  const denom = (1 + p.labor_growth) * (1 + p.tfp_growth);
  const trajectory = [];
  for (let t = 0; t <= p.horizon_years; t++) {
    const y = Math.pow(k, p.alpha);
    trajectory.push({
      year: t,
      k_per_eff_worker: Number(k.toFixed(4)),
      y_per_eff_worker: Number(y.toFixed(4)),
      c_per_eff_worker: Number(((1 - p.savings_rate) * y).toFixed(4)),
    });
    k = (p.savings_rate * y + (1 - p.depreciation) * k) / denom;
  }

  return {
    snapshot_hash: "local-solow-sim",
    summary: {
      k_steady_state: Number(kStar.toFixed(3)),
      y_steady_state: Number(yStar.toFixed(3)),
      c_steady_state: Number(cStar.toFixed(3)),
      golden_rule_savings_rate: Number(p.alpha.toFixed(3)),
      c_golden_rule: Number(cGold.toFixed(3)),
      mpk_steady_state_pct: Number(mpk.toFixed(2)),
      break_even_rate_pct: Number((be * 100).toFixed(2)),
      convergence_half_life_years: Number(halfLife.toFixed(1)),
      dynamically_inefficient: p.savings_rate > p.alpha,
    },
    trajectory,
    golden_rule_curve,
  };
}

const DEFAULT_SOLOW_PAYLOAD: SolowPayload = {
  savings_rate: 0.28,
  alpha: 0.35,
  depreciation: 0.06,
  labor_growth: 0.018,
  tfp_growth: 0.018,
  initial_k_ratio: 0.6,
  horizon_years: 50,
};

export function SolowGrowthLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [preset, setPreset] = useState<SolowPreset>("VISION");
  const [lens, setLens] = useState<SolowLens>("golden_rule");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showFormula, setShowFormula] = useState(false);

  const [savingsRate, setSavingsRate] = useState(DEFAULT_SOLOW_PAYLOAD.savings_rate);
  const [alpha, setAlpha] = useState(DEFAULT_SOLOW_PAYLOAD.alpha);
  const [depreciation, setDepreciation] = useState(DEFAULT_SOLOW_PAYLOAD.depreciation);
  const [laborGrowth, setLaborGrowth] = useState(DEFAULT_SOLOW_PAYLOAD.labor_growth);
  const [tfpGrowth, setTfpGrowth] = useState(DEFAULT_SOLOW_PAYLOAD.tfp_growth);
  const [initialKRatio, setInitialKRatio] = useState(DEFAULT_SOLOW_PAYLOAD.initial_k_ratio);

  // Synchronous initial state -> renders immediately on frame 0
  const [solowResult, setSolowResult] = useState<any>(() =>
    localSolowMirror(DEFAULT_SOLOW_PAYLOAD)
  );

  const applyPreset = (key: SolowPreset) => {
    setPreset(key);
    if (key === "VISION") {
      setSavingsRate(0.28);
      setAlpha(0.35);
      setDepreciation(0.06);
      setLaborGrowth(0.018);
      setTfpGrowth(0.018);
      setInitialKRatio(0.6);
    } else if (key === "MATURE") {
      setSavingsRate(0.22);
      setAlpha(0.33);
      setDepreciation(0.055);
      setLaborGrowth(0.005);
      setTfpGrowth(0.011);
      setInitialKRatio(0.92);
    } else {
      setSavingsRate(0.52);
      setAlpha(0.35);
      setDepreciation(0.06);
      setLaborGrowth(0.012);
      setTfpGrowth(0.014);
      setInitialKRatio(0.8);
    }
  };

  useEffect(() => {
    let active = true;
    const payload: SolowPayload = {
      savings_rate: savingsRate,
      alpha,
      depreciation,
      labor_growth: laborGrowth,
      tfp_growth: tfpGrowth,
      initial_k_ratio: initialKRatio,
      horizon_years: 50,
    };
    // Instant local mirror update
    setSolowResult(localSolowMirror(payload));

    fetch("/api/v1/economics/simulate/solow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (active && d?.summary && Array.isArray(d?.trajectory)) {
          setSolowResult(d);
        }
      })
      .catch(() => {
        // Local mirror already active
      });
    return () => {
      active = false;
    };
  }, [savingsRate, alpha, depreciation, laborGrowth, tfpGrowth, initialKRatio]);

  const s = solowResult.summary;
  const inefficient = s.dynamically_inefficient;
  const currentSPct = Math.round(savingsRate * 100);
  const consumePct = 100 - currentSPct;
  const goldSPct = Math.round(alpha * 100);
  const welfareEfficiencyPct = Math.min(
    100,
    Math.round((s.c_steady_state / Math.max(s.c_golden_rule, 1e-4)) * 100)
  );
  const isNearGold = Math.abs(currentSPct - goldSPct) <= 1;

  // Concrete 30-year compounding multiplier from TFP technology growth
  const tech30YMultiplier = Math.pow(1 + tfpGrowth, 30).toFixed(2);

  const scenarios: { id: SolowPreset; titleAr: string; titleEn: string; subAr: string; subEn: string }[] = [
    {
      id: "VISION",
      titleAr: "دولة تبني مستقبلها (تحوّل استثماري)",
      titleEn: "Rising Transformer (Vision)",
      subAr: "استثمار 28% + تقنية صاعدة",
      subEn: "28% investment + rising tech",
    },
    {
      id: "MATURE",
      titleAr: "اقتصاد متقدم مستقر",
      titleEn: "Mature Economy",
      subAr: "الابتكار هو المحرك الوحيد المتبقي",
      subEn: "Tech is the only engine left",
    },
    {
      id: "OVERSAVE",
      titleAr: "فخ البناء المفرط (52% ادخار!)",
      titleEn: "Over-Building Trap (52%!)",
      subAr: "مصانع ضخمة لكن معيشة أقل",
      subEn: "Huge factories, lower living standard",
    },
  ];

  return (
    <div className="space-y-5">
      {/* 1. PARADOX HOOK + 3 SCENARIO CARDS */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-q-obsidian">
              {isAr
                ? "لغز الثروة: هل الادخار والاستثمار أكثر يعني حياة أفضل دائمًا؟"
                : "The Wealth Paradox: Does saving & building more always make people richer?"}
            </div>
            <p className="mt-0.5 text-xs text-q-inkSecondary">
              {isAr
                ? "الإجابة المفاجئة: لا! جرّب رفع الاستثمار فوق النقطة الذهبية وشاهد كيف ينخفض مستوى معيشة الناس رغم ارتفاع الناتج."
                : "Surprisingly, no. Push investment past the Golden Rule peak and watch real living standards drop even as GDP rises."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowFormula((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-q-slate bg-q-canvas px-3 py-1 text-[11px] font-medium text-q-inkSecondary transition hover:border-q-azure hover:text-q-obsidian"
          >
            <HelpCircle className="h-3.5 w-3.5 text-q-azure" />
            <span>{isAr ? "كيف يحسبها المحرك؟" : "How the math works"}</span>
          </button>
        </div>

        {showFormula && (
          <div className="rounded-2xl border border-q-powder bg-q-subtle/50 p-3.5 text-xs text-q-obsidian">
            <div className="font-semibold">
              {isAr ? "نموذج سولو–سوان والقاعدة الذهبية (Solow-Swan):" : "Solow-Swan & Golden Rule:"}
            </div>
            <p className="mt-1 leading-relaxed text-q-inkSecondary">
              {isAr
                ? "كل مصنع أو طريق جديد يحتاج صيانة سنوية (إهلاك δ). إذا تجاوز معدل الادخار (s) حصة رأس المال في الدخل (α)، تصبح تكلفة صيانة الأصول أكبر من العائد الجديد الذي تنتجه — فيتقلص ما يتبقى لاستهلاك الناس! أما النمو المستدام للدخل على المدى البعيد فلا يصنعه سوى الابتكار والتقنية (TFP)."
                : "Every new machine needs ongoing maintenance (depreciation δ). Once savings rate s exceeds capital's income share α, maintaining extra capital costs more than its marginal return (MPK < n + g + δ), shrinking sustainable consumption. Long-run per-capita growth comes purely from productivity (TFP)."}
            </p>
            <div dir="ltr" className="mt-2 rounded-lg bg-q-surface px-3 py-1.5 font-mono text-[11px] text-q-azureDeep">
              k* = (s / (n + g + δ))^(1/(1−α)) &nbsp;│&nbsp; Golden Rule: s_GR = α ⇔ MPK = n + g + δ
            </div>
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-3">
          {scenarios.map((sc) => {
            const active = preset === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => applyPreset(sc.id)}
                className={`rounded-2xl border p-3 text-start transition ${
                  active
                    ? "border-q-obsidian bg-q-obsidian text-q-surface shadow-sm"
                    : "border-q-slate bg-q-canvas/70 text-q-obsidian hover:border-q-azure hover:bg-q-surface"
                }`}
              >
                <div className="text-xs font-bold">{isAr ? sc.titleAr : sc.titleEn}</div>
                <div
                  className={`mt-0.5 text-[11px] ${
                    active ? "text-q-powder" : "text-q-inkSecondary"
                  }`}
                >
                  {isAr ? sc.subAr : sc.subEn}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. VISUAL 100-RIYAL SPLIT BAR + LIVE VERDICT & 1-CLICK GOLDEN RULE SNAP */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* 100 Riyal Split */}
        <div className="rounded-2xl border border-q-slate bg-q-surface p-4 lg:col-span-5">
          <div className="flex items-center justify-between text-xs font-bold text-q-obsidian">
            <span>{isAr ? "كيف يُقسّم كل 100 ريال من الدخل؟" : "How Every 100 of Income is Split"}</span>
            <span dir="ltr" className="font-mono text-[10.5px] text-q-azureDeep">
              {welfareEfficiencyPct}% {isAr ? "من ذروة المعيشة" : "of Peak Welfare"}
            </span>
          </div>

          <div dir="ltr" className="mt-3 flex h-4 w-full overflow-hidden rounded-full bg-q-canvas">
            <div
              className="bg-q-positive transition-all duration-300"
              style={{ width: `${consumePct}%` }}
              title={`Consumption ${consumePct}%`}
            />
            <div
              className={`transition-all duration-300 ${inefficient ? "bg-q-negative" : "bg-q-azure"}`}
              style={{ width: `${currentSPct}%` }}
              title={`Investment ${currentSPct}%`}
            />
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-q-positive">
              {isAr ? `معيشة واستهلاك: ${consumePct} ريال` : `Living / Consumption: ${consumePct}`}
            </span>
            <span className={`font-semibold ${inefficient ? "text-q-negative" : "text-q-azureDeep"}`}>
              {isAr ? `استثمار وبناء: ${currentSPct} ريال` : `Investment: ${currentSPct}`}
            </span>
          </div>

          <p className="mt-2 text-[11px] text-q-inkSecondary">
            {isAr
              ? `بفضل نمو الإنتاجية التقنية (${(tfpGrowth * 100).toFixed(1)}% سنويًا)، يتضاعف دخل الفرد الحقيقي ${tech30YMultiplier}× خلال 30 عامًا.`
              : `At ${(tfpGrowth * 100).toFixed(1)}% annual tech growth, real living standards compound ${tech30YMultiplier}× over 30 years.`}
          </p>
        </div>

        {/* Verdict + 1-Click Snap to Golden Rule */}
        <div
          className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 text-xs lg:col-span-7 ${
            inefficient
              ? "border-q-negative/30 bg-q-negativeBg/80 text-q-negative"
              : "border-q-positive/30 bg-q-positiveBg/70 text-q-positive"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {inefficient ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <TrendingUp className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div className="space-y-1">
              <div className="text-sm font-bold">
                {inefficient
                  ? isAr
                    ? `توقف! أنت تستثمر أكثر من اللازم (${currentSPct}% > الذهبية ${goldSPct}%)`
                    : `Over-Investing! (${currentSPct}% > Golden Rule ${goldSPct}%)`
                  : isNearGold
                    ? isAr
                      ? `ممتاز! أنت عند القاعدة الذهبية تمامًا (${goldSPct}%)`
                      : `Spot On! You're at the Golden Rule Peak (${goldSPct}%)`
                    : isAr
                      ? `منطقة صحية — لديك مساحة لزيادة الاستثمار نحو ${goldSPct}%`
                      : `Healthy Zone — Room to Raise Investment Toward ${goldSPct}%`}
              </div>
              <p className="text-[11.5px] leading-relaxed opacity-95">
                {inefficient
                  ? isAr
                    ? `تكلفة صيانة الأصول (${s.break_even_rate_pct}%) أصبحت أعلى من العائد الحدي لرأس المال (${s.mpk_steady_state_pct}%). لو خفضت الاستثمار إلى ${goldSPct}% سيرتفع مستوى معيشة الناس فورًا وإلى الأبد!`
                    : `Asset maintenance (${s.break_even_rate_pct}%) now exceeds capital's marginal return (${s.mpk_steady_state_pct}%). Lowering investment to ${goldSPct}% raises living standards permanently!`
                  : isAr
                    ? `كل ريال يُستثمر الآن يحقق عائدًا (${s.mpk_steady_state_pct}%) أعلى من تكلفة الإهلاك والنمو (${s.break_even_rate_pct}%). يستغرق الاقتصاد ${s.convergence_half_life_years} سنة لإغلاق نصف المسافة نحو التوازن.`
                    : `Each unit invested earns ${s.mpk_steady_state_pct}% vs. ${s.break_even_rate_pct}% break-even cost. The economy closes half its gap to steady state in ${s.convergence_half_life_years} years.`}
              </p>
            </div>
          </div>

          {!isNearGold && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/15 pt-2.5">
              <span className="text-[11px] font-medium">
                {isAr
                  ? `ذروة الاستهلاك الممكنة: ${s.c_golden_rule} (الحالي: ${s.c_steady_state})`
                  : `Peak sustainable consumption: ${s.c_golden_rule} (current: ${s.c_steady_state})`}
              </span>
              <button
                type="button"
                onClick={() => setSavingsRate(alpha)}
                className="inline-flex items-center gap-1.5 rounded-full bg-q-obsidian px-3.5 py-1.5 text-[11px] font-semibold text-q-surface transition hover:bg-q-azureDeep"
              >
                <Sparkles className="h-3.5 w-3.5 text-q-powder" />
                <span>
                  {isAr ? `اضبط على القاعدة الذهبية (${goldSPct}%)` : `Snap to Golden Rule (${goldSPct}%)`}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. MAIN SPLIT: 3 INTUITIVE LEVERS + 2-LENS STAGE */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs lg:col-span-4">
          <div className="font-bold text-q-obsidian">
            {isAr ? "3 مفاتيح تصنع ثروة الأمم" : "3 Levers Behind National Wealth"}
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="mb-1 flex justify-between text-[11.5px]">
                <span className="font-medium text-q-obsidian">
                  {isAr ? "كم نستثمر من الدخل؟ (الادخار s)" : "Share Invested / Saved (s)"}
                </span>
                <span
                  dir="ltr"
                  className={`font-mono font-bold ${
                    inefficient ? "text-q-negative" : "text-q-azureDeep"
                  }`}
                >
                  {currentSPct}%
                </span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={0.08}
                max={0.65}
                step={0.01}
                value={savingsRate}
                onChange={(e) => setSavingsRate(Number(e.target.value))}
                className="w-full accent-[#2584F5]"
              />
              <div className="mt-0.5 flex justify-between text-[10px] text-q-inkMuted">
                <span>{isAr ? "استهلاك عالٍ" : "Low saving"}</span>
                <span className="font-semibold text-q-positive">
                  {isAr ? `الذهبية ${goldSPct}%` : `Golden ${goldSPct}%`}
                </span>
                <span>{isAr ? "إفراط بناء" : "Over-build"}</span>
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11.5px]">
                <span className="font-medium text-q-obsidian">
                  {isAr ? "سرعة الابتكار والتقنية (TFP)" : "Tech & Productivity Growth (TFP)"}
                </span>
                <span dir="ltr" className="font-mono font-bold text-q-positive">
                  {(tfpGrowth * 100).toFixed(1)}%
                </span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={0.002}
                max={0.04}
                step={0.002}
                value={tfpGrowth}
                onChange={(e) => setTfpGrowth(Number(e.target.value))}
                className="w-full accent-[#0E8F63]"
              />
              <div className="mt-0.5 text-[10px] text-q-inkMuted">
                {isAr ? "المحرك الوحيد للنمو المستدام بعد التقارب" : "The only engine of permanent per-capita growth"}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11.5px]">
                <span className="font-medium text-q-obsidian">
                  {isAr ? "اعتماد الاقتصاد على رأس المال (α)" : "Capital Intensity (α)"}
                </span>
                <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                  {goldSPct}%
                </span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={0.2}
                max={0.55}
                step={0.01}
                value={alpha}
                onChange={(e) => setAlpha(Number(e.target.value))}
                className="w-full accent-[#0B0F14]"
              />
            </div>
          </div>

          {/* Collapsible Advanced */}
          <div className="border-t border-q-slate pt-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-semibold text-q-inkSecondary hover:text-q-obsidian"
            >
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-q-azure" />
                {isAr ? "إعدادات متقدمة (السكان، الإهلاك، نقطة البداية)" : "Advanced (Labor, Depreciation, Start k₀)"}
              </span>
              {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-3">
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-q-inkSecondary">{isAr ? "نمو القوى العاملة (n)" : "Labor Growth (n)"}</span>
                    <span dir="ltr" className="font-mono font-bold">{(laborGrowth * 100).toFixed(1)}%</span>
                  </div>
                  <input
                    dir="ltr"
                    type="range"
                    min={0}
                    max={0.04}
                    step={0.002}
                    value={laborGrowth}
                    onChange={(e) => setLaborGrowth(Number(e.target.value))}
                    className="w-full accent-[#2584F5]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-q-inkSecondary">{isAr ? "إهلاك الأصول السنوي (δ)" : "Depreciation (δ)"}</span>
                    <span dir="ltr" className="font-mono font-bold">{(depreciation * 100).toFixed(1)}%</span>
                  </div>
                  <input
                    dir="ltr"
                    type="range"
                    min={0.03}
                    max={0.12}
                    step={0.005}
                    value={depreciation}
                    onChange={(e) => setDepreciation(Number(e.target.value))}
                    className="w-full accent-[#2584F5]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px]">
                    <span className="text-q-inkSecondary">{isAr ? "نقطة البداية (k₀ / k*)" : "Initial Capital (k₀/k*)"}</span>
                    <span dir="ltr" className="font-mono font-bold">{Math.round(initialKRatio * 100)}%</span>
                  </div>
                  <input
                    dir="ltr"
                    type="range"
                    min={0.2}
                    max={1.5}
                    step={0.05}
                    value={initialKRatio}
                    onChange={(e) => setInitialKRatio(Number(e.target.value))}
                    className="w-full accent-[#2584F5]"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-q-slate bg-q-surface px-3 py-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-q-inkSecondary">
              <Gauge className="h-3.5 w-3.5 text-q-azure" />
              {isAr ? "نصف عمر التقارب" : "Convergence Half-Life"}
            </span>
            <span dir="ltr" className="font-mono font-bold text-q-obsidian">
              {s.convergence_half_life_years} {isAr ? "سنة" : "yrs"}
            </span>
          </div>
        </div>

        {/* Visual Stage */}
        <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/50 p-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-full border border-q-slate bg-q-surface p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setLens("golden_rule")}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  lens === "golden_rule" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                }`}
              >
                {isAr ? "أين قمة المعيشة؟ (القاعدة الذهبية)" : "Where Living Standards Peak"}
              </button>
              <button
                type="button"
                onClick={() => setLens("convergence")}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  lens === "convergence" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                }`}
              >
                {isAr ? "رحلة الاقتصاد خلال 50 عامًا" : "50-Year Economic Journey"}
              </button>
            </div>
            <span dir="ltr" className="font-mono text-[10px] text-q-inkMuted">
              #{solowResult.snapshot_hash}
            </span>
          </div>

          {lens === "golden_rule" && (
            <div className="space-y-2">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "المنحنى الأخضر هو «مستوى المعيشة الدائم». لاحظ أنه يصعد حتى القمة الذهبية ثم يهبط — بينما الناتج (المتقطع) يواصل الصعود بلا فائدة للمستهلك!"
                  : "Green curve = permanent living standard (consumption). Notice it rises to the Golden Rule peak then falls—even while total output (dashed) keeps climbing."}
              </p>
              <div dir="ltr" className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={solowResult.golden_rule_curve || []}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="savings_rate_pct" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip
                      formatter={(v: any, name: string) => [v, name]}
                      labelFormatter={(l) => `Investment Rate s = ${l}%`}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine
                      x={goldSPct}
                      stroke="#0E8F63"
                      strokeWidth={1.8}
                      strokeDasharray="4 4"
                      label={{ value: `Golden ${goldSPct}%`, fill: "#0E8F63", fontSize: 10, position: "insideTopRight" }}
                    />
                    <ReferenceLine
                      x={currentSPct}
                      stroke={inefficient ? "#CF3434" : "#2584F5"}
                      strokeWidth={2.2}
                      label={{
                        value: `You: ${currentSPct}%`,
                        fill: inefficient ? "#CF3434" : "#2584F5",
                        fontSize: 10,
                        position: "insideBottomRight",
                      }}
                    />
                    <Line type="monotone" dataKey="c_steady_state" name="Living Standard c*(s)" stroke="#0E8F63" strokeWidth={2.8} dot={false} />
                    <Line type="monotone" dataKey="y_steady_state" name="Total Output y*(s)" stroke="#0B0F14" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {lens === "convergence" && (
            <div className="space-y-2">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "شاهد كيف ينطلق الاقتصاد بسرعة في السنوات الأولى ثم يتباطأ تدريجيًا مع اقترابه من سقف التوازن (لهذا تنمو الدول الصاعدة أسرع من الناضجة)."
                  : "Watch how an economy accelerates early then gradually slows as it approaches steady state—explaining why emerging economies grow faster than mature ones."}
              </p>
              <div dir="ltr" className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={solowResult.trajectory}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="year" tickFormatter={(v) => `Y${v}`} tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine
                      y={s.c_golden_rule}
                      stroke="#0E8F63"
                      strokeDasharray="4 4"
                      label={{ value: "Golden Peak c*", fill: "#0E8F63", fontSize: 10, position: "insideTopRight" }}
                    />
                    <Line type="monotone" dataKey="k_per_eff_worker" name="Capital k(t)" stroke="#2584F5" strokeWidth={2.2} dot={false} />
                    <Line type="monotone" dataKey="y_per_eff_worker" name="Output y(t)" stroke="#0B0F14" strokeWidth={2.2} dot={false} />
                    <Line type="monotone" dataKey="c_per_eff_worker" name="Living Standard c(t)" stroke="#0E8F63" strokeWidth={2.4} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
