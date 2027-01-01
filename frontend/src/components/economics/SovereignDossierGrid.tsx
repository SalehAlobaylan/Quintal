import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Flame,
  Landmark,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export type UnitMode = "pct_gdp" | "per_capita_usd" | "nominal_usd" | "ppp_usd";

export interface DossierRow {
  iso3: string;
  name_en: string;
  name_ar: string;
  currency: string;
  exchange_regime: string;
  exchange_regime_label_ar: string;
  exchange_regime_label_en: string;
  gdp_scope_note_ar: string;
  gdp_scope_note_en: string;
  swf_name: string;
  swf_mandate_ar: string;
  swf_mandate_en: string;
  vintage_date: string;
  obs_status: string;
  headline_gdp_value: number;
  gdp_unit_label: string;
  real_gdp_growth_pct: number;
  non_oil_gdp_growth_pct: number;
  inflation_cpi_pct: number;
  policy_rate_pct: number;
  real_policy_rate_pct: number;
  fiscal_balance_pct_gdp: number;
  debt_pct_gdp: number;
  current_account_pct_gdp: number;
  swf_to_gdp_pct: number;
  official_reports: {
    doc_key: string;
    publisher: string;
    title_en: string;
    title_ar: string;
    publication_date: string;
    fiscal_year_label: string;
    sha256_hash: string;
  }[];
}

interface SovereignDossierGridProps {
  dossiers: DossierRow[];
  unitMode: UnitMode;
  onUnitModeChange: (mode: UnitMode) => void;
  isAr: boolean;
  onJumpToLab?: (lab: "dsa" | "oil_dsa", iso3: string) => void;
}

const REGIME_CHIP: Record<
  string,
  { ar: string; en: string; cls: string }
> = {
  pegged_usd: {
    ar: "ربط بالدولار",
    en: "USD Peg",
    cls: "border-q-azure/30 bg-q-subtle text-q-azureDeep",
  },
  floating: {
    ar: "تعويم حر",
    en: "Free Float",
    cls: "border-q-positive/30 bg-q-positiveBg/70 text-q-positive",
  },
  currency_union: {
    ar: "اتحاد نقدي",
    en: "Currency Union",
    cls: "border-q-slate bg-q-surface text-q-inkSecondary",
  },
};

export function SovereignDossierGrid({
  dossiers,
  unitMode,
  onUnitModeChange,
  isAr,
  onJumpToLab,
}: SovereignDossierGridProps) {
  const [focusedIso, setFocusedIso] = useState<string>("SAU");

  // Compute cross-country normalization scales & leaders so bars are true peer comparisons
  const peerStats = useMemo(() => {
    const maxHeadline = Math.max(...dossiers.map((d) => d.headline_gdp_value), 1);
    const maxGrowth = Math.max(...dossiers.map((d) => d.real_gdp_growth_pct), 1);
    const maxRealRate = Math.max(...dossiers.map((d) => Math.abs(d.real_policy_rate_pct)), 1);
    const maxFiscalAbs = Math.max(...dossiers.map((d) => Math.abs(d.fiscal_balance_pct_gdp)), 1);
    const maxDebt = Math.max(...dossiers.map((d) => d.debt_pct_gdp), 100);

    const fastestGrowthIso = dossiers.reduce(
      (best, cur) => (cur.real_gdp_growth_pct > best.real_gdp_growth_pct ? cur : best),
      dossiers[0]
    )?.iso3;
    const lowestDebtIso = dossiers.reduce(
      (best, cur) => (cur.debt_pct_gdp < best.debt_pct_gdp ? cur : best),
      dossiers[0]
    )?.iso3;

    return {
      maxHeadline,
      maxGrowth,
      maxRealRate,
      maxFiscalAbs,
      maxDebt,
      fastestGrowthIso,
      lowestDebtIso,
    };
  }, [dossiers]);

  const unitOptions: ReadonlyArray<readonly [UnitMode, string]> = [
    ["pct_gdp", isAr ? "% من الناتج" : "% of GDP"],
    ["per_capita_usd", isAr ? "نصيب الفرد PPP" : "PPP / Capita"],
    ["ppp_usd", "PPP $Bn"],
    ["nominal_usd", isAr ? "اسمي $Bn" : "Nominal $Bn"],
  ];

  return (
    <div className="space-y-4">
      {/* Control Strip: Unit Mode + Peer Scale Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-q-slate/80 bg-q-canvas/55 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-q-inkSecondary">
          <span className="inline-flex items-center gap-1.5 font-semibold text-q-obsidian">
            <Sparkles className="h-3.5 w-3.5 text-q-azure" />
            {isAr ? "مقارنة معيارية موحّدة الوحدات" : "Unit-Normalized Sovereign Peers"}
          </span>
          <span className="hidden text-q-slate sm:inline">•</span>
          <span className="text-[11px] text-q-inkMuted">
            {isAr
              ? "الأشرطة مُعايَرة بين الدول الأربع · الخط الرأسي في الدين = سقف ماستريخت 60%"
              : "Bars normalized across all 4 peers · Debt tick = 60% Maastricht anchor"}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label={isAr ? "وحدة قياس الناتج" : "GDP unit mode"}
          className="inline-flex flex-wrap items-center gap-0.5 rounded-full border border-q-slate bg-q-surface p-0.5 text-[11px] shadow-xs"
        >
          {unitOptions.map(([mode, lbl]) => {
            const active = unitMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onUnitModeChange(mode)}
                className={`rounded-full px-2.5 py-1 font-medium transition ${
                  active
                    ? "bg-q-obsidian text-q-surface shadow-xs"
                    : "text-q-inkSecondary hover:text-q-obsidian"
                }`}
              >
                {lbl}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Column Comparative Sovereign Cards */}
      <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        {dossiers.map((d) => {
          const isFocused = focusedIso === d.iso3;
          const regimeBadge = REGIME_CHIP[d.exchange_regime] ?? REGIME_CHIP.currency_union;
          const headlinePct = Math.max(
            8,
            Math.min(100, (d.headline_gdp_value / peerStats.maxHeadline) * 100)
          );
          const growthPct = Math.max(
            8,
            Math.min(100, (d.real_gdp_growth_pct / peerStats.maxGrowth) * 100)
          );
          const realRatePct = Math.max(
            8,
            Math.min(100, (Math.abs(d.real_policy_rate_pct) / peerStats.maxRealRate) * 100)
          );
          const fiscalHalfPct = Math.min(
            50,
            (Math.abs(d.fiscal_balance_pct_gdp) / peerStats.maxFiscalAbs) * 48
          );
          const debtPct = Math.min(100, (d.debt_pct_gdp / peerStats.maxDebt) * 100);
          const maastrichtTickPct = Math.min(100, (60 / peerStats.maxDebt) * 100);
          const isHighDebt = d.debt_pct_gdp >= 60;
          const isFastestGrowth = d.iso3 === peerStats.fastestGrowthIso;
          const isLowestDebt = d.iso3 === peerStats.lowestDebtIso;
          const hasNonOilSplit =
            Math.abs(d.non_oil_gdp_growth_pct - d.real_gdp_growth_pct) >= 0.15;

          return (
            <article
              key={d.iso3}
              onClick={() => setFocusedIso(d.iso3)}
              className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-q-surface transition-all duration-150 ${
                isFocused
                  ? "border-q-azure/70 shadow-[0_14px_34px_-16px_rgba(37,132,245,0.28)] ring-1 ring-q-azure/25"
                  : "border-q-slate hover:border-q-powder hover:shadow-[0_10px_26px_-16px_rgba(11,15,20,0.16)]"
              }`}
            >
              {/* Top Focus Hairline */}
              <div
                className={`h-1 w-full transition-colors ${
                  isFocused
                    ? "bg-gradient-to-r from-q-azure via-q-azureDeep to-q-azure"
                    : "bg-q-subtle group-hover:bg-q-powder"
                }`}
              />

              <div className="flex flex-1 flex-col justify-between p-4">
                <div className="space-y-3">
                  {/* Country Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          dir="ltr"
                          className="rounded-md bg-q-obsidian px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wide text-q-powder"
                        >
                          {d.iso3}
                        </span>
                        <span
                          dir="ltr"
                          className="rounded-md border border-q-slate bg-q-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-q-inkSecondary"
                        >
                          {d.currency}
                        </span>
                        {isFocused && (
                          <span className="rounded-full bg-q-azure/12 px-1.5 py-0.5 text-[9.5px] font-bold text-q-azureDeep">
                            {isAr ? "التركيز" : "FOCUS"}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 truncate text-[14.5px] font-bold text-q-obsidian">
                        {isAr ? d.name_ar : d.name_en}
                      </h3>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${regimeBadge.cls}`}
                    >
                      {isAr ? regimeBadge.ar : regimeBadge.en}
                    </span>
                  </div>

                  {/* Headline GDP Value + Peer Scale Bar */}
                  <div className="rounded-xl border border-q-slate/80 bg-q-canvas/75 p-3">
                    <div className="flex items-center justify-between gap-2 text-[10.5px]">
                      <span dir="ltr" className="truncate font-medium text-q-inkMuted">
                        {d.gdp_unit_label}
                      </span>
                      {d.swf_to_gdp_pct > 0 && (
                        <span
                          dir="ltr"
                          title={isAr ? "نسبة الصندوق السيادي إلى الناتج" : "SWF AUM / GDP"}
                          className="shrink-0 rounded-full bg-q-obsidian/90 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-q-powder"
                        >
                          {d.swf_name.split(" ")[0]} · {d.swf_to_gdp_pct}%
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-2">
                      <span
                        dir="ltr"
                        className="font-mono text-[20px] font-bold leading-none tracking-tight text-q-obsidian tabular-nums"
                      >
                        {d.headline_gdp_value.toLocaleString()}
                      </span>
                      <span dir="ltr" className="font-mono text-[10px] text-q-inkMuted tabular-nums">
                        CA {d.current_account_pct_gdp > 0 ? "+" : ""}
                        {d.current_account_pct_gdp}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-q-subtle">
                      <div
                        className="h-full rounded-full bg-q-obsidian/80 transition-all duration-300"
                        style={{ width: `${headlinePct}%` }}
                      />
                    </div>
                  </div>

                  {/* 4 Visual Comparative KPI Micro-Cards */}
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    {/* 1. Real GDP Growth */}
                    <div className="rounded-xl border border-q-slate/70 bg-q-canvas/45 p-2.5">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-q-inkMuted">
                        <span className="truncate">{isAr ? "نمو حقيقي" : "Real GDP"}</span>
                        {isFastestGrowth && (
                          <span className="rounded bg-q-positiveBg px-1 py-0.2 font-mono text-[9px] font-bold text-q-positive">
                            #1
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-baseline justify-between gap-1">
                        <span dir="ltr" className="font-mono text-[13.5px] font-bold text-q-positive tabular-nums">
                          +{d.real_gdp_growth_pct}%
                        </span>
                        {hasNonOilSplit && (
                          <span
                            dir="ltr"
                            title={isAr ? "نمو الأنشطة غير النفطية" : "Non-oil GDP growth"}
                            className="font-mono text-[9.5px] text-q-inkMuted tabular-nums"
                          >
                            NO +{d.non_oil_gdp_growth_pct}%
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-q-positiveBg">
                        <div
                          className="h-full rounded-full bg-q-positive transition-all duration-300"
                          style={{ width: `${growthPct}%` }}
                        />
                      </div>
                    </div>

                    {/* 2. Real Policy Rate */}
                    <div className="rounded-xl border border-q-slate/70 bg-q-canvas/45 p-2.5">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-q-inkMuted">
                        <span className="truncate">{isAr ? "الفائدة الحقيقية" : "Real Rate"}</span>
                        <span dir="ltr" className="font-mono text-[9px] text-q-inkMuted tabular-nums">
                          CPI {d.inflation_cpi_pct}%
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-baseline justify-between gap-1">
                        <span dir="ltr" className="font-mono text-[13.5px] font-bold text-q-azureDeep tabular-nums">
                          {d.real_policy_rate_pct >= 0 ? "+" : ""}
                          {d.real_policy_rate_pct}%
                        </span>
                        <span dir="ltr" className="font-mono text-[9.5px] text-q-inkMuted tabular-nums">
                          {d.policy_rate_pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-q-subtle">
                        <div
                          className="h-full rounded-full bg-q-azure transition-all duration-300"
                          style={{ width: `${realRatePct}%` }}
                        />
                      </div>
                    </div>

                    {/* 3. Fiscal Balance — Zero-Centered Diverging Bar */}
                    <div className="rounded-xl border border-q-slate/70 bg-q-canvas/45 p-2.5">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-q-inkMuted">
                        <span className="truncate">{isAr ? "الرصيد المالي" : "Fiscal Bal."}</span>
                        <span className="font-mono text-[9px] text-q-inkMuted">0%</span>
                      </div>
                      <div
                        dir="ltr"
                        className={`mt-0.5 font-mono text-[13.5px] font-bold tabular-nums ${
                          d.fiscal_balance_pct_gdp >= 0 ? "text-q-positive" : "text-q-negative"
                        }`}
                      >
                        {d.fiscal_balance_pct_gdp > 0 ? "+" : ""}
                        {d.fiscal_balance_pct_gdp}%
                      </div>
                      {/* Zero-centered diverging bar (always LTR so right = surplus, left = deficit) */}
                      <div
                        dir="ltr"
                        className="relative mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-q-subtle/90"
                      >
                        <span className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-q-obsidian/35" />
                        {d.fiscal_balance_pct_gdp >= 0 ? (
                          <div
                            className="absolute inset-y-0 left-1/2 rounded-r-full bg-q-positive transition-all duration-300"
                            style={{ width: `${fiscalHalfPct}%` }}
                          />
                        ) : (
                          <div
                            className="absolute inset-y-0 right-1/2 rounded-l-full bg-q-negative transition-all duration-300"
                            style={{ width: `${fiscalHalfPct}%` }}
                          />
                        )}
                      </div>
                    </div>

                    {/* 4. Debt / GDP — With 60% Maastricht Threshold Tick */}
                    <div className="rounded-xl border border-q-slate/70 bg-q-canvas/45 p-2.5">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-q-inkMuted">
                        <span className="truncate">{isAr ? "الدين / الناتج" : "Debt / GDP"}</span>
                        {isLowestDebt && (
                          <span className="rounded bg-q-positiveBg px-1 py-0.2 font-mono text-[9px] font-bold text-q-positive">
                            {isAr ? "أقل" : "LOW"}
                          </span>
                        )}
                      </div>
                      <div
                        dir="ltr"
                        className={`mt-0.5 font-mono text-[13.5px] font-bold tabular-nums ${
                          isHighDebt ? "text-q-negative" : "text-q-obsidian"
                        }`}
                      >
                        {d.debt_pct_gdp}%
                      </div>
                      <div
                        dir="ltr"
                        title={isAr ? "الخط الرأسي = معيار ماستريخت 60%" : "Tick = 60% Maastricht threshold"}
                        className="relative mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-q-subtle/90"
                      >
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isHighDebt ? "bg-q-negative/85" : "bg-q-obsidian/75"
                          }`}
                          style={{ width: `${debtPct}%` }}
                        />
                        <span
                          className="absolute inset-y-0 w-[1.5px] bg-q-warning"
                          style={{ left: `${maastrichtTickPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Structured Institutional Context (Zero RTL/LTR Colon Collisions) */}
                  <div className="space-y-1.5 rounded-xl border border-q-slate/65 bg-q-canvas/35 p-2.5 text-[11px]">
                    <div className="flex items-start gap-1.5">
                      <Landmark className="mt-0.5 h-3.5 w-3.5 shrink-0 text-q-azure" />
                      <div className="min-w-0 leading-snug text-q-inkSecondary">
                        <span dir="ltr" className="font-mono text-[10.5px] font-bold text-q-obsidian">
                          {d.swf_name}
                        </span>
                        <span className="mx-1 text-q-slate">·</span>
                        <span>{isAr ? d.swf_mandate_ar : d.swf_mandate_en}</span>
                      </div>
                    </div>
                    <p className="line-clamp-2 text-[10.5px] leading-snug text-q-inkMuted">
                      {isAr ? d.gdp_scope_note_ar : d.gdp_scope_note_en}
                    </p>
                  </div>
                </div>

                {/* Provenance Footer + Quick Lab Launchers (shown on focus/hover) */}
                <div className="mt-3 space-y-2 border-t border-q-slate/75 pt-2.5">
                  {d.official_reports[0] && (
                    <div className="text-[10.5px]">
                      <div className="line-clamp-1 flex items-center gap-1 font-semibold text-q-obsidian">
                        <ShieldCheck className="h-3 w-3 shrink-0 text-q-positive" />
                        <span className="truncate">
                          {isAr ? d.official_reports[0].title_ar : d.official_reports[0].title_en}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between font-mono text-[9.5px] text-q-inkMuted">
                        <span dir="ltr" className="rounded bg-q-canvas px-1.5 py-0.5 text-q-azureDeep">
                          #{d.official_reports[0].sha256_hash.slice(0, 8)}
                        </span>
                        <span dir="ltr">v:{d.vintage_date}</span>
                      </div>
                    </div>
                  )}

                  {onJumpToLab && isFocused && (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onJumpToLab("dsa", d.iso3);
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-q-obsidian px-2 py-1.5 text-[10.5px] font-semibold text-q-surface transition hover:bg-q-azureDeep"
                      >
                        <Activity className="h-3 w-3 text-q-powder" />
                        <span>{isAr ? "محاكاة الدين DSA" : "Run DSA"}</span>
                        <ArrowUpRight className="h-3 w-3 opacity-75" />
                      </button>
                      {(d.iso3 === "SAU" || d.iso3 === "NOR") && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onJumpToLab("oil_dsa", d.iso3);
                          }}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-q-powder bg-q-subtle px-2 py-1.5 text-[10.5px] font-semibold text-q-azureDeep transition hover:border-q-azure hover:bg-q-surfaceHover"
                        >
                          <Flame className="h-3 w-3" />
                          <span>{isAr ? "النفط" : "Oil"}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
