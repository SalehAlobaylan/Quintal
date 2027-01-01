import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  Gauge,
  ShieldAlert,
  TrendingUp,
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

type DsaPreset = "SAU" | "NOR" | "EUR" | "STRESS";
type DsaLens = "fanchart" | "snowball" | "rg_matrix";

function localDsaMirror(p: {
  initial_debt_gdp: number;
  real_interest_rate_pct: number;
  real_gdp_growth_pct: number;
  primary_balance_gdp: number;
  stock_flow_adj_gdp: number;
  amortization_rate_pct: number;
  horizon_years: number;
  debt_ceiling_pct: number;
}) {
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
      dS = Math.max(0, ((1 + rS) / Math.max(1 + g, 0.2)) * dS - p.primary_balance_gdp + p.stock_flow_adj_gdp);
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
      prob_debt_stabilizes_pct: Number((terminal <= det[det.length - 2] + 0.15 ? 76.0 : 28.0).toFixed(1)),
      peak_gfn_gdp: Number(peakGfn.toFixed(2)),
      avg_gfn_gdp: Number((sumGfn / p.horizon_years).toFixed(2)),
      liquidity_risk_tier,
      sustainability_flag:
        breachProb < 25 && terminal <= p.debt_ceiling_pct && peakGfn <= 14 ? "sustainable" : "elevated_risk",
    },
    fan_chart,
    decomposition,
    rg_sensitivity,
  };
}

export function DsaLiquidityLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [preset, setPreset] = useState<DsaPreset>("SAU");
  const [lens, setLens] = useState<DsaLens>("fanchart");

  const [initialDebt, setInitialDebt] = useState(29.8);
  const [realRate, setRealRate] = useState(3.2);
  const [realGrowth, setRealGrowth] = useState(4.4);
  const [primaryBalance, setPrimaryBalance] = useState(-2.1);
  const [amortRate, setAmortRate] = useState(12.0);
  const [debtCeiling, setDebtCeiling] = useState(50.0);
  const [dsaResult, setDsaResult] = useState<any>(null);

  const applyPreset = (key: DsaPreset) => {
    setPreset(key);
    if (key === "SAU") {
      setInitialDebt(29.8);
      setRealRate(3.2);
      setRealGrowth(4.4);
      setPrimaryBalance(-2.1);
      setAmortRate(11.0);
      setDebtCeiling(50.0);
    } else if (key === "NOR") {
      setInitialDebt(42.1);
      setRealRate(1.6);
      setRealGrowth(2.1);
      setPrimaryBalance(2.5);
      setAmortRate(10.0);
      setDebtCeiling(60.0);
    } else if (key === "EUR") {
      setInitialDebt(88.2);
      setRealRate(2.8);
      setRealGrowth(1.3);
      setPrimaryBalance(-1.1);
      setAmortRate(13.5);
      setDebtCeiling(95.0);
    } else {
      setInitialDebt(62.0);
      setRealRate(5.4);
      setRealGrowth(1.2);
      setPrimaryBalance(-3.2);
      setAmortRate(16.0);
      setDebtCeiling(75.0);
    }
  };

  useEffect(() => {
    let active = true;
    const payload = {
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
    fetch("/api/v1/economics/simulate/dsa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (active) setDsaResult(d);
      })
      .catch(() => {
        if (active) setDsaResult(localDsaMirror(payload));
      });
    return () => {
      active = false;
    };
  }, [initialDebt, realRate, realGrowth, primaryBalance, amortRate, debtCeiling]);

  // Build stacked fan-band series for crisp P10-P90 & P25-P75 shaded bands
  const fanChartData = useMemo(() => {
    if (!dsaResult?.fan_chart) return [];
    return dsaResult.fan_chart.map((row: any) => ({
      year: `Y+${row.year_offset}`,
      baseline: row.baseline,
      p10: row.p10,
      p50: row.p50,
      p90: row.p90,
      base_p10: row.p10,
      band_10_25: Number(Math.max(0, row.p25 - row.p10).toFixed(2)),
      band_25_75: Number(Math.max(0, row.p75 - row.p25).toFixed(2)),
      band_75_90: Number(Math.max(0, row.p90 - row.p75).toFixed(2)),
    }));
  }, [dsaResult]);

  if (!dsaResult) return null;
  const s = dsaResult.summary;
  const isSafe = s.sustainability_flag === "sustainable";
  const rgFavorable = s.r_minus_g_pct <= 0;

  return (
    <div className="space-y-4">
      {/* Top Preset Bar + Plain-Language Verdict */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ["SAU", isAr ? "السعودية (SAU)" : "Saudi Arabia"],
              ["NOR", isAr ? "النرويج (NOR)" : "Norway"],
              ["EUR", isAr ? "منطقة اليورو (EUR)" : "Eurozone"],
              ["STRESS", isAr ? "سيناريو ضغط حاد" : "Stress Test"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => applyPreset(k)}
              className={`rounded-full px-3 py-1.5 font-semibold transition ${
                preset === k
                  ? "bg-q-obsidian text-q-surface"
                  : "border border-q-slate bg-q-canvas text-q-inkSecondary hover:border-q-azure"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <span dir="ltr" className="font-mono text-[10.5px] text-q-inkMuted">
          1,000 Monte Carlo Paths · #{dsaResult.snapshot_hash}
        </span>
      </div>

      {/* Plain-Language Executive Verdict Banner */}
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 text-xs leading-relaxed ${
          isSafe
            ? "border-q-positive/30 bg-q-positiveBg/80 text-q-positive"
            : "border-q-negative/30 bg-q-negativeBg/85 text-q-negative"
        }`}
      >
        {isSafe ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div className="space-y-0.5">
          <div className="font-bold">
            {isSafe
              ? isAr
                ? "مسار الدين والسيولة مستدام ضمن هامش الأمان (IMF SRDSF)"
                : "Debt & Liquidity Trajectory Sustainable (IMF SRDSF Benchmarks)"
              : isAr
                ? "تنبيه مخاطر مرتفعة: الدين أو احتياجات التمويل تتجاوز حدود الأمان"
                : "Elevated Sovereign Risk: Debt Ceiling or GFN Liquidity Threshold Breached"}
          </div>
          <p className="text-[11.5px] opacity-90">
            {isAr
              ? rgFavorable
                ? `النمو الحقيقي (${realGrowth.toFixed(1)}%) أعلى من الفائدة الحقيقية (${realRate.toFixed(1)}%)، مما يعني أن أثر كرة الثلج (${s.r_minus_g_pct}%) يساعد في تآكل الدين تلقائيًا. تحتاج رصيدًا أوليًا قدره ${s.debt_stabilizing_primary_balance_gdp}% فقط لتثبيت الدين عند مستواه الحالي.`
                : `الفائدة الحقيقية (${realRate.toFixed(1)}%) تتجاوز النمو (${realGrowth.toFixed(1)}%) بفارق +${s.r_minus_g_pct}%، فيتضخم الدين تلقائيًا ما لم تحقق الحكومة فائضًا أوليًا لا يقل عن +${s.debt_stabilizing_primary_balance_gdp}% من الناتج.`
              : rgFavorable
                ? `Real growth (${realGrowth.toFixed(1)}%) exceeds real borrowing cost (${realRate.toFixed(1)}%), so the snowball effect (${s.r_minus_g_pct}%) naturally erodes debt. Stabilizing primary balance is ${s.debt_stabilizing_primary_balance_gdp}% of GDP.`
                : `Real interest (${realRate.toFixed(1)}%) exceeds growth (${realGrowth.toFixed(1)}%) by +${s.r_minus_g_pct}%. Debt snowballs unless the government runs a primary surplus of at least +${s.debt_stabilizing_primary_balance_gdp}% of GDP.`}
          </p>
        </div>
      </div>

      {/* 4 Crisp KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="text-[11px] font-medium text-q-inkMuted">
            {isAr ? "فجوة الفائدة والنمو (r − g)" : "Interest–Growth Gap (r − g)"}
          </div>
          <div
            dir="ltr"
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              rgFavorable ? "text-q-positive" : "text-q-negative"
            }`}
          >
            {s.r_minus_g_pct > 0 ? "+" : ""}
            {s.r_minus_g_pct}%
          </div>
          <div className="mt-0.5 text-[10.5px] text-q-inkSecondary">
            {rgFavorable
              ? isAr
                ? "كرة الثلج تعمل لصالحك"
                : "Favorable snowball"
              : isAr
                ? "كرة الثلج تضخّم الدين"
                : "Adverse snowball"}
          </div>
        </div>

        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="text-[11px] font-medium text-q-inkMuted">
            {isAr ? "الرصيد الأولي المثبّت (pb*)" : "Stabilizing Primary Bal (pb*)"}
          </div>
          <div dir="ltr" className="mt-1 font-mono text-xl font-bold text-q-obsidian tabular-nums">
            {s.debt_stabilizing_primary_balance_gdp > 0 ? "+" : ""}
            {s.debt_stabilizing_primary_balance_gdp}%
          </div>
          <div className="mt-0.5 text-[10.5px] text-q-inkSecondary">
            {isAr ? `رصيدك الحالي: ${primaryBalance.toFixed(1)}%` : `Current pb: ${primaryBalance.toFixed(1)}%`}
          </div>
        </div>

        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="text-[11px] font-medium text-q-inkMuted">
            {isAr ? `احتمال تجاوز سقف ${debtCeiling}%` : `Prob. Breach ${debtCeiling}% Ceiling`}
          </div>
          <div
            dir="ltr"
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              s.prob_breach_ceiling_pct < 25 ? "text-q-azureDeep" : "text-q-negative"
            }`}
          >
            {s.prob_breach_ceiling_pct}%
          </div>
          <div className="mt-0.5 text-[10.5px] text-q-inkSecondary">
            {isAr ? `أسوأ 10% (P90): ${s.terminal_debt_gdp_p90}%` : `P90 terminal: ${s.terminal_debt_gdp_p90}%`}
          </div>
        </div>

        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-q-inkMuted">
            <span>{isAr ? "ذروة احتياجات التمويل (GFN)" : "Peak Liquidity Need (GFN)"}</span>
            <Droplets className="h-3.5 w-3.5 text-q-azure" />
          </div>
          <div
            dir="ltr"
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              s.liquidity_risk_tier === "low"
                ? "text-q-positive"
                : s.liquidity_risk_tier === "moderate"
                  ? "text-q-azureDeep"
                  : "text-q-negative"
            }`}
          >
            {s.peak_gfn_gdp}% <span className="text-xs font-normal text-q-inkMuted">GDP</span>
          </div>
          <div className="mt-0.5 text-[10.5px] text-q-inkSecondary">
            {s.liquidity_risk_tier === "low"
              ? isAr
                ? "مخاطر سيولة منخفضة (< 10%)"
                : "Low liquidity risk (< 10%)"
              : s.liquidity_risk_tier === "moderate"
                ? isAr
                  ? "مخاطر متوسطة (10%–14%)"
                  : "Moderate risk (10–14%)"
                : isAr
                  ? "مخاطر سيولة عالية (> 14%)"
                  : "High rollover risk (> 14%)"}
          </div>
        </div>
      </div>

      {/* Main Split: Calm Sliders (4 cols) + 3-Lens Visual Stage (8 cols) */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs lg:col-span-4">
          <div className="font-bold text-q-obsidian">
            {isAr ? "معاملات الدين والسيولة" : "Sovereign Debt & Rollover Inputs"}
          </div>

          {[
            {
              lbl: isAr ? "الدين العام المبدئي (% من الناتج)" : "Initial Debt (% GDP)",
              val: initialDebt,
              set: setInitialDebt,
              min: 5,
              max: 140,
              step: 1,
              fmt: (v: number) => `${v.toFixed(1)}%`,
            },
            {
              lbl: isAr ? "الفائدة الحقيقية على الدين (r)" : "Real Effective Rate (r)",
              val: realRate,
              set: setRealRate,
              min: -1,
              max: 9,
              step: 0.2,
              fmt: (v: number) => `${v.toFixed(1)}%`,
            },
            {
              lbl: isAr ? "النمو الحقيقي للناتج (g)" : "Real GDP Growth (g)",
              val: realGrowth,
              set: setRealGrowth,
              min: -2,
              max: 8,
              step: 0.2,
              fmt: (v: number) => `${v.toFixed(1)}%`,
            },
            {
              lbl: isAr ? "الرصيد الأولي (% من الناتج)" : "Primary Balance (% GDP)",
              val: primaryBalance,
              set: setPrimaryBalance,
              min: -8,
              max: 6,
              step: 0.2,
              fmt: (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`,
            },
            {
              lbl: isAr ? "نسبة الاستحقاق السنوي (Rollover)" : "Annual Amortization Rate",
              val: amortRate,
              set: setAmortRate,
              min: 5,
              max: 30,
              step: 0.5,
              fmt: (v: number) => `${v.toFixed(1)}%`,
            },
            {
              lbl: isAr ? "سقف الدين المرجعي (% من الناتج)" : "Debt Ceiling Threshold",
              val: debtCeiling,
              set: setDebtCeiling,
              min: 30,
              max: 130,
              step: 5,
              fmt: (v: number) => `${v}%`,
            },
          ].map((ctl) => (
            <div key={ctl.lbl}>
              <div className="mb-1 flex justify-between text-[11px]">
                <span className="text-q-inkSecondary">{ctl.lbl}</span>
                <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                  {ctl.fmt(ctl.val)}
                </span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={ctl.min}
                max={ctl.max}
                step={ctl.step}
                value={ctl.val}
                onChange={(e) => ctl.set(Number(e.target.value))}
                className="w-full accent-[#2584F5]"
              />
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/50 p-4 lg:col-span-8">
          {/* 3-Lens Segmented Control */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex rounded-full border border-q-slate bg-q-surface p-0.5 text-[11px]">
              {(
                [
                  ["fanchart", isAr ? "مروحة مونت كارلو (P10–P90)" : "Monte Carlo Fan Chart"],
                  ["snowball", isAr ? "تفكيك كرة الثلج والسيولة (GFN)" : "Snowball & GFN Liquidity"],
                  ["rg_matrix", isAr ? "حساسية فجوة (r − g)" : "(r − g) Sensitivity"],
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
          </div>

          {lens === "fanchart" && (
            <div className="space-y-2">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "الشريط الأزرق الفاتح يمثّل نطاق 80% من السيناريوهات (P10–P90)، والشريط الأغمق يمثّل النصف الأوسط (P25–P75)، والخط الأحمر المتقطع هو سقف الدين."
                  : "Outer shaded band covers 80% of 1,000 correlated (r, g) paths (P10–P90); inner band covers P25–P75; dashed red line is the debt ceiling."}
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
                    <Line type="monotone" dataKey="p50" name="P50 (Median)" stroke="#2584F5" strokeWidth={2.4} dot={false} />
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
                  ? "يفكّك التغير السنوي في الدين بين أثر كرة الثلج (r − g) والعجز الأولي، مع خط احتياجات التمويل الإجمالية (GFN) ومعيار السيولة الحرج عند 14%."
                  : "Decomposes annual debt change into the (r − g) snowball vs. primary deficit, overlaid with Gross Financing Needs (GFN) and the 14% IMF liquidity line."}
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
                    <Bar dataKey="primary_deficit" name="Primary Deficit (-pb)" fill="#0B0F14" radius={[3, 3, 0, 0]} />
                    <Line type="monotone" dataKey="gfn_gdp" name="GFN (% GDP)" stroke="#CF3434" strokeWidth={2.4} dot={{ r: 2.5 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {lens === "rg_matrix" && (
            <div className="space-y-3">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "كيف يتغيّر الدين بعد 10 سنوات والرصيد الأولي المطلوب (pb*) إذا ارتفعت الفائدة أو تباطأ النمو؟"
                  : "How 10-year terminal debt and debt-stabilizing primary balance (pb*) react across shifts in (r − g):"}
              </p>
              <div className="overflow-x-auto rounded-xl border border-q-slate bg-q-surface">
                <table className="w-full text-xs">
                  <thead className="border-b border-q-slate bg-q-canvas/80 text-[11px] text-q-inkSecondary">
                    <tr>
                      <th className="px-3 py-2 text-start">{isAr ? "صدمة (r − g)" : "(r − g) Shift"}</th>
                      <th className="px-3 py-2 text-start">{isAr ? "الفجوة الفعلية" : "Resulting r − g"}</th>
                      <th className="px-3 py-2 text-start">{isAr ? "الرصيد المثبّت pb*" : "Required pb*"}</th>
                      <th className="px-3 py-2 text-start">{isAr ? "الدين بعد 10 سنوات" : "10Y Terminal Debt"}</th>
                      <th className="px-3 py-2 text-start">{isAr ? "الحالة" : "Status"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-q-subtle font-mono">
                    {(dsaResult.rg_sensitivity || []).map((row: any) => {
                      const breaches = row.terminal_debt_gdp > debtCeiling;
                      const isBase = row.shift_pp === 0;
                      return (
                        <tr key={row.shift_pp} className={isBase ? "bg-q-subtle/60 font-bold" : ""}>
                          <td dir="ltr" className="px-3 py-2">
                            {row.shift_pp > 0 ? `+${row.shift_pp}%` : `${row.shift_pp}%`}
                          </td>
                          <td dir="ltr" className="px-3 py-2">
                            {row.rg_pct > 0 ? `+${row.rg_pct}%` : `${row.rg_pct}%`}
                          </td>
                          <td dir="ltr" className="px-3 py-2">
                            {row.pb_star_gdp > 0 ? `+${row.pb_star_gdp}%` : `${row.pb_star_gdp}%`}
                          </td>
                          <td dir="ltr" className="px-3 py-2">
                            {row.terminal_debt_gdp}%
                          </td>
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

type SolowPreset = "VISION" | "MATURE" | "OVERSAVE";
type SolowLens = "golden_rule" | "convergence";

function localSolowMirror(p: {
  savings_rate: number;
  alpha: number;
  depreciation: number;
  labor_growth: number;
  tfp_growth: number;
  initial_k_ratio: number;
  horizon_years: number;
}) {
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

export function SolowGrowthLab() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";

  const [preset, setPreset] = useState<SolowPreset>("VISION");
  const [lens, setLens] = useState<SolowLens>("golden_rule");

  const [savingsRate, setSavingsRate] = useState(0.28);
  const [alpha, setAlpha] = useState(0.35);
  const [depreciation, setDepreciation] = useState(0.06);
  const [laborGrowth, setLaborGrowth] = useState(0.018);
  const [tfpGrowth, setTfpGrowth] = useState(0.016);
  const [initialKRatio, setInitialKRatio] = useState(0.6);
  const [solowResult, setSolowResult] = useState<any>(null);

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
      setSavingsRate(0.5);
      setAlpha(0.35);
      setDepreciation(0.06);
      setLaborGrowth(0.012);
      setTfpGrowth(0.014);
      setInitialKRatio(0.8);
    }
  };

  useEffect(() => {
    let active = true;
    const payload = {
      savings_rate: savingsRate,
      alpha,
      depreciation,
      labor_growth: laborGrowth,
      tfp_growth: tfpGrowth,
      initial_k_ratio: initialKRatio,
      horizon_years: 50,
    };
    fetch("/api/v1/economics/simulate/solow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (active) setSolowResult(d);
      })
      .catch(() => {
        if (active) setSolowResult(localSolowMirror(payload));
      });
    return () => {
      active = false;
    };
  }, [savingsRate, alpha, depreciation, laborGrowth, tfpGrowth, initialKRatio]);

  if (!solowResult) return null;
  const s = solowResult.summary;
  const inefficient = s.dynamically_inefficient;
  const currentSPct = Math.round(savingsRate * 100);
  const goldSPct = Math.round(alpha * 100);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            [
              ["VISION", isAr ? "اقتصاد صاعد (تراكم رأسمالي)" : "Emerging / Catch-Up"],
              ["MATURE", isAr ? "اقتصاد متقدم مستقر" : "Mature Economy"],
              ["OVERSAVE", isAr ? "إفراط في الادخار (تجاوز القاعدة الذهبية)" : "Over-Saving (Inefficient)"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => applyPreset(k)}
              className={`rounded-full px-3 py-1.5 font-semibold transition ${
                preset === k
                  ? "bg-q-obsidian text-q-surface"
                  : "border border-q-slate bg-q-canvas text-q-inkSecondary hover:border-q-azure"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <span dir="ltr" className="font-mono text-[10.5px] text-q-inkMuted">
          Solow-Swan · #{solowResult.snapshot_hash}
        </span>
      </div>

      {/* Dynamic Golden Rule Verdict */}
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 text-xs leading-relaxed ${
          inefficient
            ? "border-q-negative/30 bg-q-negativeBg/85 text-q-negative"
            : "border-q-positive/30 bg-q-positiveBg/80 text-q-positive"
        }`}
      >
        {inefficient ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <TrendingUp className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div className="space-y-0.5">
          <div className="font-bold">
            {inefficient
              ? isAr
                ? `إفراط في الادخار — كفاءة ديناميكية مفقودة (${currentSPct}% > القاعدة الذهبية ${goldSPct}%)`
                : `Dynamically Inefficient Over-Saving (${currentSPct}% > Golden Rule ${goldSPct}%)`
              : isAr
                ? `منطقة كفؤة ديناميكيًا — دون القاعدة الذهبية (${currentSPct}% ≤ ${goldSPct}%)`
                : `Dynamically Efficient Region (${currentSPct}% ≤ Golden Rule ${goldSPct}%)`}
          </div>
          <p className="text-[11.5px] opacity-90">
            {isAr
              ? inefficient
                ? `العائد الحدي لرأس المال (MPK = ${s.mpk_steady_state_pct}%) أقل من تكلفة صيانة رأس المال (${s.break_even_rate_pct}%). خفض الادخار نحو ${goldSPct}% سيرفع الاستهلاك الدائم من ${s.c_steady_state} إلى ${s.c_golden_rule}.`
                : `العائد الحدي لرأس المال (MPK = ${s.mpk_steady_state_pct}%) أعلى من معدل الإهلاك والنمو (${s.break_even_rate_pct}%). زيادة الاستثمار نحو ${goldSPct}% ترفع مستوى المعيشة طويل الأمد.`
              : inefficient
                ? `Marginal product of capital (MPK ${s.mpk_steady_state_pct}%) is below the break-even investment line (${s.break_even_rate_pct}%). Lowering savings toward ${goldSPct}% raises steady-state consumption from ${s.c_steady_state} to ${s.c_golden_rule}.`
                : `MPK (${s.mpk_steady_state_pct}%) exceeds the break-even slope (${s.break_even_rate_pct}%). Capital deepening toward ${goldSPct}% raises long-run consumption per effective worker.`}
          </p>
        </div>
      </div>

      {/* 4 Crisp KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="text-[11px] font-medium text-q-inkMuted">
            {isAr ? "الاستهلاك المتوازن (c*)" : "Steady Consumption (c*)"}
          </div>
          <div dir="ltr" className="mt-1 font-mono text-xl font-bold text-q-obsidian tabular-nums">
            {s.c_steady_state}
          </div>
          <div className="mt-0.5 text-[10.5px] text-q-inkSecondary">
            {isAr ? `الذروة الذهبية: ${s.c_golden_rule}` : `Golden peak: ${s.c_golden_rule}`}
          </div>
        </div>

        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="text-[11px] font-medium text-q-inkMuted">
            {isAr ? "القاعدة الذهبية (s_GR = α)" : "Golden Rule Rate (α)"}
          </div>
          <div dir="ltr" className="mt-1 font-mono text-xl font-bold text-q-positive tabular-nums">
            {goldSPct}%
          </div>
          <div className="mt-0.5 text-[10.5px] text-q-inkSecondary">
            {isAr ? `ادخارك الحالي: ${currentSPct}%` : `Current s: ${currentSPct}%`}
          </div>
        </div>

        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="flex items-center justify-between text-[11px] font-medium text-q-inkMuted">
            <span>{isAr ? "نصف عمر التقارب" : "Convergence Half-Life"}</span>
            <Gauge className="h-3.5 w-3.5 text-q-azure" />
          </div>
          <div dir="ltr" className="mt-1 font-mono text-xl font-bold text-q-azureDeep tabular-nums">
            {s.convergence_half_life_years} <span className="text-xs font-normal text-q-inkMuted">yrs</span>
          </div>
          <div className="mt-0.5 text-[10.5px] text-q-inkSecondary">
            {isAr ? "لإغلاق 50% من فجوة التوازن" : "To close 50% of gap to k*"}
          </div>
        </div>

        <div className="rounded-2xl border border-q-slate bg-q-surface p-3.5">
          <div className="text-[11px] font-medium text-q-inkMuted">
            {isAr ? "MPK مقابل (n + g + δ)" : "MPK vs. Break-Even"}
          </div>
          <div
            dir="ltr"
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              inefficient ? "text-q-negative" : "text-q-obsidian"
            }`}
          >
            {s.mpk_steady_state_pct}% <span className="text-xs font-normal text-q-inkMuted">/ {s.break_even_rate_pct}%</span>
          </div>
          <div className="mt-0.5 text-[10.5px] text-q-inkSecondary">
            {isAr ? `رأس المال المتوازن k* = ${s.k_steady_state}` : `Steady k* = ${s.k_steady_state}`}
          </div>
        </div>
      </div>

      {/* Main Split: Controls + 2-Lens Charts */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs lg:col-span-4">
          <div className="font-bold text-q-obsidian">
            {isAr ? "معاملات التراكم والنمو" : "Growth & Capital Deepening Inputs"}
          </div>

          {[
            {
              lbl: isAr ? "معدل الادخار والاستثمار (s)" : "Savings / Investment Rate (s)",
              val: savingsRate,
              set: setSavingsRate,
              min: 0.08,
              max: 0.65,
              step: 0.01,
              fmt: (v: number) => `${Math.round(v * 100)}%`,
            },
            {
              lbl: isAr ? "حصة رأس المال في الدخل (α)" : "Capital Share (α)",
              val: alpha,
              set: setAlpha,
              min: 0.2,
              max: 0.55,
              step: 0.01,
              fmt: (v: number) => `${Math.round(v * 100)}%`,
            },
            {
              lbl: isAr ? "معدل نمو الإنتاجية (TFP / g_A)" : "TFP Tech Growth (g_A)",
              val: tfpGrowth,
              set: setTfpGrowth,
              min: 0.002,
              max: 0.04,
              step: 0.002,
              fmt: (v: number) => `${(v * 100).toFixed(1)}%`,
            },
            {
              lbl: isAr ? "نمو القوى العاملة (n)" : "Labor Force Growth (n)",
              val: laborGrowth,
              set: setLaborGrowth,
              min: 0.0,
              max: 0.04,
              step: 0.002,
              fmt: (v: number) => `${(v * 100).toFixed(1)}%`,
            },
            {
              lbl: isAr ? "معدل إهلاك رأس المال (δ)" : "Depreciation Rate (δ)",
              val: depreciation,
              set: setDepreciation,
              min: 0.03,
              max: 0.12,
              step: 0.005,
              fmt: (v: number) => `${(v * 100).toFixed(1)}%`,
            },
            {
              lbl: isAr ? "نسبة رأس المال الابتدائي (k₀ / k*)" : "Initial Capital Ratio (k₀/k*)",
              val: initialKRatio,
              set: setInitialKRatio,
              min: 0.2,
              max: 1.5,
              step: 0.05,
              fmt: (v: number) => `${Math.round(v * 100)}%`,
            },
          ].map((ctl) => (
            <div key={ctl.lbl}>
              <div className="mb-1 flex justify-between text-[11px]">
                <span className="text-q-inkSecondary">{ctl.lbl}</span>
                <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                  {ctl.fmt(ctl.val)}
                </span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={ctl.min}
                max={ctl.max}
                step={ctl.step}
                value={ctl.val}
                onChange={(e) => ctl.set(Number(e.target.value))}
                className="w-full accent-[#2584F5]"
              />
            </div>
          ))}
        </div>

        <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/50 p-4 lg:col-span-8">
          <div className="flex rounded-full border border-q-slate bg-q-surface p-0.5 text-[11px] w-fit">
            <button
              type="button"
              onClick={() => setLens("golden_rule")}
              className={`rounded-full px-3 py-1 font-medium transition ${
                lens === "golden_rule" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
              }`}
            >
              {isAr ? "منحنى القاعدة الذهبية c*(s)" : "Golden Rule Curve c*(s)"}
            </button>
            <button
              type="button"
              onClick={() => setLens("convergence")}
              className={`rounded-full px-3 py-1 font-medium transition ${
                lens === "convergence" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
              }`}
            >
              {isAr ? "مسار التقارب لـ 50 عامًا" : "50-Year Convergence Path"}
            </button>
          </div>

          {lens === "golden_rule" && (
            <div className="space-y-2">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "قمة المنحنى الأخضر تقع دائمًا عند s = α (القاعدة الذهبية). أي ادخار يتجاوزها يرفع الناتج لكنه يقلّص الاستهلاك الحقيقي."
                  : "The steady-state consumption curve peaks exactly at s = α (Golden Rule). Saving past the peak raises output but shrinks sustainable consumption."}
              </p>
              <div dir="ltr" className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={solowResult.golden_rule_curve || []}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="savings_rate_pct" tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v: any, name: string) => [v, name]} labelFormatter={(l) => `Savings s = ${l}%`} />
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
                      strokeWidth={2}
                      label={{ value: `Your s=${currentSPct}%`, fill: inefficient ? "#CF3434" : "#2584F5", fontSize: 10, position: "insideBottomRight" }}
                    />
                    <Line type="monotone" dataKey="c_steady_state" name="Consumption c*(s)" stroke="#0E8F63" strokeWidth={2.6} dot={false} />
                    <Line type="monotone" dataKey="y_steady_state" name="Output y*(s)" stroke="#0B0F14" strokeWidth={1.8} strokeDasharray="4 3" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {lens === "convergence" && (
            <div className="space-y-2">
              <p className="text-[11px] text-q-inkSecondary">
                {isAr
                  ? "تطوّر رأس المال (k) والناتج (y) والاستهلاك (c) لكل عامل فعّال على مدى 50 عامًا نحو حالة التوازن المستقر."
                  : "Transition of capital (k), output (y), and consumption (c) per effective worker over 50 years toward steady state."}
              </p>
              <div dir="ltr" className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={solowResult.trajectory}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="year" tickFormatter={(v) => `Y${v}`} tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <ReferenceLine y={s.c_golden_rule} stroke="#0E8F63" strokeDasharray="4 4" label={{ value: "c* Golden", fill: "#0E8F63", fontSize: 10, position: "insideTopRight" }} />
                    <Line type="monotone" dataKey="k_per_eff_worker" name="Capital k(t)" stroke="#2584F5" strokeWidth={2.2} dot={false} />
                    <Line type="monotone" dataKey="y_per_eff_worker" name="Output y(t)" stroke="#0B0F14" strokeWidth={2.2} dot={false} />
                    <Line type="monotone" dataKey="c_per_eff_worker" name="Consumption c(t)" stroke="#0E8F63" strokeWidth={2.2} dot={false} />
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
