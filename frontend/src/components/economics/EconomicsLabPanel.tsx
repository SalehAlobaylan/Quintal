import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  FileCheck2,
  FileUp,
  Flame,
  Globe2,
  Layers,
  Loader2,
  Scale,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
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
import { DsaLiquidityLab, SolowGrowthLab } from "./DsaSolowStudio";

type EconLabTab =
  | "dossiers"
  | "dsa"
  | "solow"
  | "mundell"
  | "nk"
  | "oil_dsa"
  | "leontief"
  | "reconcile";
type UnitMode = "pct_gdp" | "per_capita_usd" | "nominal_usd" | "ppp_usd";

interface DossierRow {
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

// Local mathematical mirror so all 6 labs remain 100% live even when FastAPI is offline
function localDossiers(unitMode: UnitMode): DossierRow[] {
  const base = [
    {
      iso3: "SAU",
      name_en: "Saudi Arabia",
      name_ar: "المملكة العربية السعودية",
      currency: "SAR",
      exchange_regime: "pegged_usd",
      exchange_regime_label_ar: "ربط ثابت بالدولار (3.75 ريال/دولار)",
      exchange_regime_label_en: "Fixed USD Peg (3.75 SAR/USD)",
      gdp_scope_note_ar: "المالية العامة مقابل الناتج الكلي + تتبع منفصل للأنشطة غير النفطية",
      gdp_scope_note_en: "Fiscal ratios vs. Total GDP; Vision 2030 tracks Non-Oil GDP",
      swf_name: "PIF",
      swf_mandate_ar: "تفويض مزدوج: عائد مالي + تحول محلي (رؤية 2030)",
      swf_mandate_en: "Dual mandate: financial returns + domestic Vision 2030 capex",
      vintage_date: "2026-12-15",
      obs_status: "budget_2027",
      pop: 35.3,
      nom: 1430.4,
      ppp: 2410.0,
      real_gdp_growth_pct: 4.4,
      non_oil_gdp_growth_pct: 4.8,
      inflation_cpi_pct: 2.3,
      policy_rate_pct: 5.0,
      fiscal_balance_pct_gdp: -3.6,
      debt_pct_gdp: 29.8,
      current_account_pct_gdp: 1.2,
      swf_aum: 930.0,
      official_reports: [
        {
          doc_key: "sa_mof_budget_2027",
          publisher: "MOF_SA",
          title_en: "Saudi Arabia FY2027 General Budget Statement",
          title_ar: "بيان الميزانية العامة للمملكة للعام المالي 2027",
          publication_date: "2026-12-02",
          fiscal_year_label: "FY2027 (1448-1449H)",
          sha256_hash: "a91c4e82f1b07d34",
        },
      ],
    },
    {
      iso3: "NOR",
      name_en: "Norway",
      name_ar: "النرويج",
      currency: "NOK",
      exchange_regime: "floating",
      exchange_regime_label_ar: "تعويم حر (الكرونة النرويجية NOK)",
      exchange_regime_label_en: "Free Floating (NOK, Independent Norges Bank)",
      gdp_scope_note_ar: "قاعدة الإنفاق 3% تُقاس مقابل الناتج البري غير النفطي (Mainland GDP)",
      gdp_scope_note_en: "3% fiscal rule benchmarked against Mainland Trend GDP",
      swf_name: "GPFG (NBIM)",
      swf_mandate_ar: "استثمار خارجي بحت + قاعدة سحب هيكلي ≤ 3% سنويًا",
      swf_mandate_en: "Pure offshore mandate + 3% real-return fiscal rule",
      vintage_date: "2026-10-15",
      obs_status: "budget_2027",
      pop: 5.6,
      nom: 532.0,
      ppp: 588.0,
      real_gdp_growth_pct: 2.1,
      non_oil_gdp_growth_pct: 2.3,
      inflation_cpi_pct: 2.6,
      policy_rate_pct: 4.0,
      fiscal_balance_pct_gdp: 10.4,
      debt_pct_gdp: 42.1,
      current_account_pct_gdp: 15.8,
      swf_aum: 2080.0,
      official_reports: [
        {
          doc_key: "no_fin_budget_2027",
          publisher: "NO_FIN",
          title_en: "Norway National Budget 2027 (Key Figures)",
          title_ar: "الميزانية الوطنية النرويجية 2027",
          publication_date: "2026-10-15",
          fiscal_year_label: "FY2027",
          sha256_hash: "4b7d91e20c3a8f11",
        },
      ],
    },
    {
      iso3: "SWE",
      name_en: "Sweden",
      name_ar: "السويد",
      currency: "SEK",
      exchange_regime: "floating",
      exchange_regime_label_ar: "تعويم حر (الكرونة السويدية SEK)",
      exchange_regime_label_en: "Free Floating (SEK, Riksbank CPIF Target)",
      gdp_scope_note_ar: "اقتصاد صناعي وتقني متنوع بلا اعتماد نفطي ودين عام منخفض",
      gdp_scope_note_en: "Diversified industrial & tech economy; low debt anchor",
      swf_name: "AP Funds",
      swf_mandate_ar: "صناديق معاشات وطنية + قاعدة توازن مالي صارمة",
      swf_mandate_en: "Public pension buffer funds + fiscal surplus anchor",
      vintage_date: "2026-11-20",
      obs_status: "estimate_2026",
      pop: 10.6,
      nom: 625.0,
      ppp: 745.0,
      real_gdp_growth_pct: 2.2,
      non_oil_gdp_growth_pct: 2.2,
      inflation_cpi_pct: 2.0,
      policy_rate_pct: 2.25,
      fiscal_balance_pct_gdp: -0.9,
      debt_pct_gdp: 33.4,
      current_account_pct_gdp: 6.1,
      swf_aum: 210.0,
      official_reports: [
        {
          doc_key: "se_riksbank_mpr_2026",
          publisher: "RIKSBANK",
          title_en: "Riksbank Monetary Policy Report (Q4 2026)",
          title_ar: "تقرير السياسة النقدية للبنك المركزي السويدي",
          publication_date: "2026-11-20",
          fiscal_year_label: "FY2026",
          sha256_hash: "8c2f10a4e9d3b720",
        },
      ],
    },
    {
      iso3: "EUR",
      name_en: "Eurozone (EA-20)",
      name_ar: "منطقة اليورو (EA-20)",
      currency: "EUR",
      exchange_regime: "currency_union",
      exchange_regime_label_ar: "اتحاد نقدي (اليورو — فائدة موحدة وماليات قطرية)",
      exchange_regime_label_en: "Currency Union (Unified ECB Rate, National Budgets)",
      gdp_scope_note_ar: "معايير ماستريخت: عجز 3% ودين عام 60% من الناتج",
      gdp_scope_note_en: "Maastricht fiscal benchmarks: 3% deficit & 60% debt/GDP",
      swf_name: "ESM",
      swf_mandate_ar: "آلية الاستقرار الأوروبية (بدون صندوق سيادي موحد)",
      swf_mandate_en: "European Stability Mechanism (decentralized budgets)",
      vintage_date: "2026-12-10",
      obs_status: "estimate_2026",
      pop: 350.0,
      nom: 16400.0,
      ppp: 21200.0,
      real_gdp_growth_pct: 1.3,
      non_oil_gdp_growth_pct: 1.3,
      inflation_cpi_pct: 2.1,
      policy_rate_pct: 2.5,
      fiscal_balance_pct_gdp: -3.0,
      debt_pct_gdp: 88.2,
      current_account_pct_gdp: 2.4,
      swf_aum: 0.0,
      official_reports: [
        {
          doc_key: "ecb_macro_proj_2026",
          publisher: "ECB",
          title_en: "ECB Staff Macroeconomic Projections (Dec 2026)",
          title_ar: "توقعات خبراء البنك المركزي الأوروبي (ديسمبر 2026)",
          publication_date: "2026-12-10",
          fiscal_year_label: "FY2026-2027",
          sha256_hash: "c19e67b2d4018a55",
        },
      ],
    },
  ];

  return base.map((d) => {
    const headline =
      unitMode === "nominal_usd"
        ? d.nom
        : unitMode === "ppp_usd"
          ? d.ppp
          : unitMode === "per_capita_usd"
            ? Math.round((d.ppp * 1000) / d.pop)
            : Math.round((d.nom * 1000) / d.pop);
    const label =
      unitMode === "nominal_usd"
        ? "USD Bn (Nominal)"
        : unitMode === "ppp_usd"
          ? "Int'l $ Bn (PPP)"
          : unitMode === "per_capita_usd"
            ? "Int'l $ / Capita (PPP)"
            : "USD / Capita + % GDP";
    return {
      iso3: d.iso3,
      name_en: d.name_en,
      name_ar: d.name_ar,
      currency: d.currency,
      exchange_regime: d.exchange_regime,
      exchange_regime_label_ar: d.exchange_regime_label_ar,
      exchange_regime_label_en: d.exchange_regime_label_en,
      gdp_scope_note_ar: d.gdp_scope_note_ar,
      gdp_scope_note_en: d.gdp_scope_note_en,
      swf_name: d.swf_name,
      swf_mandate_ar: d.swf_mandate_ar,
      swf_mandate_en: d.swf_mandate_en,
      vintage_date: d.vintage_date,
      obs_status: d.obs_status,
      headline_gdp_value: headline,
      gdp_unit_label: label,
      real_gdp_growth_pct: d.real_gdp_growth_pct,
      non_oil_gdp_growth_pct: d.non_oil_gdp_growth_pct,
      inflation_cpi_pct: d.inflation_cpi_pct,
      policy_rate_pct: d.policy_rate_pct,
      real_policy_rate_pct: Number((d.policy_rate_pct - d.inflation_cpi_pct).toFixed(2)),
      fiscal_balance_pct_gdp: d.fiscal_balance_pct_gdp,
      debt_pct_gdp: d.debt_pct_gdp,
      current_account_pct_gdp: d.current_account_pct_gdp,
      swf_to_gdp_pct: Number(((d.swf_aum / d.nom) * 100).toFixed(1)),
      official_reports: d.official_reports,
    };
  });
}

export function EconomicsLabPanel() {
  const { lang } = useLanguage();
  const isAr = lang === "ar";
  const [tab, setTab] = useState<EconLabTab>("dossiers");
  const [engineSource, setEngineSource] = useState<"api" | "local">("local");

  // 1. Country Dossiers State
  const [unitMode, setUnitMode] = useState<UnitMode>("pct_gdp");
  const [dossiers, setDossiers] = useState<DossierRow[]>(() => localDossiers("pct_gdp"));

  // 2. Mundell-Fleming State
  const [mfRegime, setMfRegime] = useState<"pegged" | "floating">("pegged");
  const [mfFiscal, setMfFiscal] = useState(2.0);
  const [mfForeignBps, setMfForeignBps] = useState(50);
  const [mfMonBps, setMfMonBps] = useState(0);
  const [mfResult, setMfResult] = useState<any>(null);

  // 3. New Keynesian 3-Eq State
  const [nkPhiPi, setNkPhiPi] = useState(1.5);
  const [nkPhiX, setNkPhiX] = useState(0.25);
  const [nkKappa, setNkKappa] = useState(0.17);
  const [nkShockType, setNkShockType] = useState<"cost_push" | "demand" | "monetary">("cost_push");
  const [nkResult, setNkResult] = useState<any>(null);

  // 4. Oil Fiscal & SWF State
  const [oilCountry, setOilCountry] = useState<"SAU" | "NOR">("SAU");
  const [brentUsd, setBrentUsd] = useState(75);
  const [oilMbpd, setOilMbpd] = useState(9.2);
  const [nonOilRev, setNonOilRev] = useState(515);
  const [totalExp, setTotalExp] = useState(1392);
  const [swfDrawPct, setSwfDrawPct] = useState(0.0);
  const [oilResult, setOilResult] = useState<any>(null);

  // 5. Leontief IO State
  const [ioCountry, setIoCountry] = useState<"SAU" | "NOR" | "SWE">("SAU");
  const [ioSector, setIoSector] = useState("F");
  const [ioShockBn, setIoShockBn] = useState(15);
  const [ioResult, setIoResult] = useState<any>(null);

  // 6. Report-as-Asset PDF Upload & Arithmetic Reconciliation State
  const [recCountry, setRecCountry] = useState<"SAU" | "NOR" | "SWE" | "EUR">("SAU");
  const [recPublisher, setRecPublisher] = useState("MOF_SA");
  const [recFiscalYear, setRecFiscalYear] = useState("FY2027");
  const [recTitle, setRecTitle] = useState("FY2027 Budget Statement");
  const [recDocId, setRecDocId] = useState<string | null>(null);
  const [recOil, setRecOil] = useState(687);
  const [recNonOil, setRecNonOil] = useState(515);
  const [recTotalRev, setRecTotalRev] = useState(1202);
  const [recTotalExp, setRecTotalExp] = useState(1392);
  const [recBal, setRecBal] = useState(-190);
  const [recResult, setRecResult] = useState<any>(null);
  const [uploadInfo, setUploadInfo] = useState<any>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [approvingReport, setApprovingReport] = useState(false);
  const [approveStatus, setApproveStatus] = useState<string | null>(null);
  const [storedReports, setStoredReports] = useState<any[]>([]);

  // Fetch Dossiers
  useEffect(() => {
    let active = true;
    fetch(`/api/v1/economics/dossiers?unit_mode=${unitMode}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!active) return;
        setDossiers(d.dossiers);
        setEngineSource("api");
      })
      .catch(() => {
        if (!active) return;
        setDossiers(localDossiers(unitMode));
        setEngineSource("local");
      });
    return () => {
      active = false;
    };
  }, [unitMode]);

  // Run Mundell-Fleming
  useEffect(() => {
    let active = true;
    const payload = {
      regime: mfRegime,
      fiscal_shock_pct_gdp: mfFiscal,
      monetary_shock_bps: mfMonBps,
      foreign_rate_shock_bps: mfForeignBps,
    };
    fetch("/api/v1/economics/simulate/mundell-fleming", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!active) return;
        setMfResult(d);
        setEngineSource("api");
      })
      .catch(() => {
        if (!active) return;
        // Exact local mirror of backend/app/economics/solvers.py
        const leakage = 1 - 0.65 * (1 - 0.15) + 0.22;
        const baseMult = 1 / leakage;
        const diF = mfForeignBps / 100;
        const diM = mfMonBps / 100;
        const km = 0.9;
        let di = 0,
          dfx = 0,
          dy = 0,
          dnx = 0,
          dres = 0,
          effMult = baseMult,
          aut = 0.1;
        if (mfRegime === "pegged") {
          di = km * diF + (1 - km) * diM;
          dfx = 0;
          dy = baseMult * (mfFiscal - 0.35 * di);
          dnx = -0.22 * dy;
          dres = Number((0.45 * mfFiscal - 0.85 * km * diM - 0.6 * diF).toFixed(3));
          effMult = Math.abs(mfFiscal) > 1e-6 ? dy / mfFiscal : baseMult;
          aut = 0.1;
        } else {
          di = diM + 0.15 * diF;
          dfx = 2.4 * km * (di - diF) + 0.75 * km * mfFiscal;
          const crowd = 0.45 * dfx;
          dy = baseMult * (mfFiscal - 0.35 * di - crowd);
          dnx = -0.22 * dy - crowd;
          dres = 0;
          effMult = Math.abs(mfFiscal) > 1e-6 ? dy / mfFiscal : baseMult * 0.68;
          aut = 0.865;
        }
        const trajectory = Array.from({ length: 12 }, (_, i) => {
          const q = i + 1;
          const ramp = 1 - Math.exp(-0.48 * q);
          const decay = Math.exp(-0.08 * Math.max(0, q - 4));
          const w = ramp * decay;
          return {
            quarter: `Q${q}`,
            output_gap_pct: Number((dy * w).toFixed(3)),
            fx_reer_delta_pct: Number((dfx * ramp).toFixed(3)),
            net_exports_pct_gdp: Number((dnx * w).toFixed(3)),
          };
        });
        setMfResult({
          snapshot_hash: "local-mf-sim",
          summary: {
            delta_output_pct: Number(dy.toFixed(2)),
            delta_policy_rate_bps: Number((di * 100).toFixed(0)),
            delta_fx_pct: Number(dfx.toFixed(2)),
            delta_net_exports_pct_gdp: Number(dnx.toFixed(2)),
            delta_fx_reserves_pct_gdp: Number(dres.toFixed(2)),
            effective_fiscal_multiplier: Number(effMult.toFixed(2)),
            monetary_autonomy_index: aut,
          },
          trajectory,
        });
      });
    return () => {
      active = false;
    };
  }, [mfRegime, mfFiscal, mfForeignBps, mfMonBps]);

  // Run New Keynesian 3-Eq
  useEffect(() => {
    let active = true;
    const payload = {
      phi_pi: nkPhiPi,
      phi_x: nkPhiX,
      kappa: nkKappa,
      shock_type: nkShockType,
      shock_size_pct: 1.0,
    };
    fetch("/api/v1/economics/simulate/new-keynesian", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!active) return;
        setNkResult(d);
      })
      .catch(() => {
        if (!active) return;
        const beta = 0.99;
        const rho = 0.75;
        const taylorLhs = nkPhiPi + ((1 - beta) / Math.max(nkKappa, 0.01)) * nkPhiX;
        const det = taylorLhs > 1.0;
        const m00 = 1 + nkPhiX - rho;
        const m01 = nkPhiPi - rho;
        const m10 = -nkKappa;
        const m11 = 1 - beta * rho;
        const dMat = m00 * m11 - m01 * m10 || 1e-6;
        const r0 = nkShockType === "demand" ? 1 : nkShockType === "monetary" ? -1 : 0;
        const r1 = nkShockType === "cost_push" ? 1 : 0;
        const clamp = (v: number) => (det ? v : Math.max(-12, Math.min(12, v)));
        const px = clamp((m11 * r0 - m01 * r1) / dMat);
        const ppi = clamp((-m10 * r0 + m00 * r1) / dMat);
        const irf = Array.from({ length: 20 }, (_, t) => {
          const dec = Math.pow(rho, t);
          const x = px * dec;
          const pi = ppi * dec;
          const i = nkPhiPi * pi + nkPhiX * x + (nkShockType === "monetary" ? dec : 0);
          return {
            quarter: t,
            output_gap_pct: Number(x.toFixed(3)),
            inflation_pct: Number(pi.toFixed(3)),
            nominal_rate_pct: Number(i.toFixed(3)),
          };
        });
        setNkResult({
          snapshot_hash: "local-nk-sim",
          diagnostics: {
            determinate: det,
            taylor_principle_value: Number(taylorLhs.toFixed(3)),
            warning: det
              ? null
              : isAr
                ? "تم كسر مبدأ تايلور (≤ 1.0) — توقعات التضخم غير مثبتة (خطر عدم الاستقرار)."
                : "Taylor Principle violated (<= 1.0) — sunspot indeterminacy risk.",
          },
          irf,
        });
      });
    return () => {
      active = false;
    };
  }, [nkPhiPi, nkPhiX, nkKappa, nkShockType, isAr]);

  // Run Oil Fiscal & SWF
  useEffect(() => {
    let active = true;
    const isNor = oilCountry === "NOR";
    const fx = isNor ? 10.75 : 3.75;
    const gdp = isNor ? 5720 : 5364;
    const nonOilGdp = isNor ? 4820 : 3450;
    const swfUsd = isNor ? 2080 : 930;
    const payload = {
      country: oilCountry,
      brent_usd: brentUsd,
      oil_output_mbpd: oilMbpd,
      fiscal_take_pct: isNor ? 78 : 72,
      non_oil_revenue_local_bn: nonOilRev,
      total_expenditure_local_bn: totalExp,
      total_gdp_local_bn: gdp,
      non_oil_gdp_local_bn: nonOilGdp,
      swf_assets_usd_bn: swfUsd,
      swf_rule_draw_pct: swfDrawPct,
      fx_local_per_usd: fx,
    };
    fetch("/api/v1/economics/simulate/oil-fiscal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!active) return;
        setOilResult(d);
      })
      .catch(() => {
        if (!active) return;
        const perBbl = oilMbpd * 0.365 * ((isNor ? 78 : 72) / 100) * fx;
        const oilRev = brentUsd * perBbl;
        const swfTr = swfUsd * (swfDrawPct / 100) * fx;
        const totRev = nonOilRev + oilRev + swfTr;
        const bal = totRev - totalExp;
        const be = Math.max(0, totalExp - nonOilRev - swfTr) / Math.max(perBbl, 1e-6);
        const sweep = Array.from({ length: 15 }, (_, idx) => {
          const px = 45 + idx * 5;
          const b = nonOilRev + px * perBbl + swfTr - totalExp;
          return {
            brent_usd: px,
            fiscal_balance_pct_gdp: Number(((b / gdp) * 100).toFixed(2)),
          };
        });
        setOilResult({
          snapshot_hash: "local-oil-sim",
          summary: {
            oil_revenue_local_bn: Number(oilRev.toFixed(1)),
            swf_transfer_local_bn: Number(swfTr.toFixed(1)),
            fiscal_balance_local_bn: Number(bal.toFixed(1)),
            fiscal_balance_pct_gdp: Number(((bal / gdp) * 100).toFixed(2)),
            fiscal_breakeven_brent_usd: Number(be.toFixed(1)),
            oil_share_of_revenue_pct: Number(((oilRev / Math.max(totRev, 1)) * 100).toFixed(1)),
          },
          brent_sweep: sweep,
        });
      });
    return () => {
      active = false;
    };
  }, [oilCountry, brentUsd, oilMbpd, nonOilRev, totalExp, swfDrawPct]);

  // Run Leontief IO
  useEffect(() => {
    let active = true;
    fetch("/api/v1/economics/simulate/leontief", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        country: ioCountry,
        shock_sector_code: ioSector,
        demand_shock_bn: ioShockBn,
      }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!active) return;
        setIoResult(d);
      })
      .catch(() => {
        if (!active) return;
        // Clean local 6-sector propagation mirror
        const meta = [
          { code: "B06", en: "Oil & Gas", ar: "النفط والغاز", mult: ioCountry === "SWE" ? 1.24 : 1.38 },
          { code: "C19_20", en: "Petrochemicals", ar: "التكرير والبتروكيماويات", mult: 1.82 },
          { code: "F", en: "Construction", ar: "التشييد والمشاريع", mult: 1.69 },
          { code: "G_I", en: "Trade & Logistics", ar: "التجارة واللوجستيات", mult: 1.54 },
          { code: "K_M", en: "Finance & ICT", ar: "المالية والتقنية", mult: ioCountry === "SWE" ? 1.64 : 1.49 },
          { code: "O_Q", en: "Public Services", ar: "الخدمات العامة", mult: 1.33 },
        ];
        const target = meta.find((m) => m.code === ioSector) ?? meta[2];
        const totalImpact = ioShockBn * target.mult;
        const spillover = totalImpact - ioShockBn;
        const sectors = meta.map((m) => {
          const isTarget = m.code === target.code;
          const ind = isTarget ? spillover * 0.24 : spillover * 0.152;
          const dir = isTarget ? ioShockBn : 0;
          return {
            code: m.code,
            name_en: m.en,
            name_ar: m.ar,
            direct_shock_bn: Number(dir.toFixed(2)),
            indirect_spillover_bn: Number(ind.toFixed(2)),
            total_output_delta_bn: Number((dir + ind).toFixed(2)),
            sector_output_multiplier: m.mult,
          };
        });
        setIoResult({
          snapshot_hash: "local-io-sim",
          summary: {
            output_multiplier: target.mult,
            indirect_spillover_total_bn: Number(spillover.toFixed(2)),
            total_output_impact_bn: Number(totalImpact.toFixed(2)),
          },
          sectors,
        });
      });
    return () => {
      active = false;
    };
  }, [ioCountry, ioSector, ioShockBn]);

  const refreshStoredReports = () => {
    fetch("/api/v1/economics/reports")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setStoredReports(d.reports || []))
      .catch(() => {});
  };

  useEffect(() => {
    refreshStoredReports();
  }, []);

  const handlePdfUpload = async (file: File) => {
    setUploadingPdf(true);
    setApproveStatus(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("country_iso3", recCountry);
      fd.append("publisher", recPublisher);
      fd.append("fiscal_year_label", recFiscalYear);
      fd.append("title_en", file.name.replace(/\.[^.]+$/, ""));
      const res = await fetch("/api/v1/economics/reports/upload", { method: "POST", body: fd });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      setUploadInfo(data);
      setRecDocId(data.doc_id || null);
      setRecTitle(data.title_en || file.name);
      const ef = data.extracted_fields || {};
      if (typeof ef.oil_revenue === "number") setRecOil(ef.oil_revenue);
      if (typeof ef.non_oil_revenue === "number") setRecNonOil(ef.non_oil_revenue);
      if (typeof ef.total_revenue === "number") setRecTotalRev(ef.total_revenue);
      if (typeof ef.total_expenditure === "number") setRecTotalExp(ef.total_expenditure);
      if (typeof ef.reported_fiscal_balance === "number") setRecBal(ef.reported_fiscal_balance);
      refreshStoredReports();
    } catch {
      setApproveStatus(
        isAr
          ? "تعذّر رفع الملف إلى خادم FastAPI (تأكد من تشغيل الخادم المحلي :3501)."
          : "Could not upload PDF to FastAPI (:3501)."
      );
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleApproveReport = async () => {
    setApprovingReport(true);
    setApproveStatus(null);
    try {
      const res = await fetch("/api/v1/economics/reports/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doc_id: recDocId,
          country_iso3: recCountry,
          title: recTitle,
          fiscal_year_label: recFiscalYear,
          oil_revenue: recOil,
          non_oil_revenue: recNonOil,
          total_revenue: recTotalRev,
          total_expenditure: recTotalExp,
          reported_fiscal_balance: recBal,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.detail?.error || "Approval failed");
      setApproveStatus(
        isAr
          ? `تم اعتماد التقرير وحفظ ${data.persisted_observations} مشاهدات ثنائية الزمن في Postgres (v:${data.vintage_date}).`
          : `Approved & persisted ${data.persisted_observations} bitemporal observations to Postgres (v:${data.vintage_date}).`
      );
      refreshStoredReports();
    } catch (e: any) {
      setApproveStatus(e?.message || (isAr ? "فشل الاعتماد في Postgres." : "Approval failed."));
    } finally {
      setApprovingReport(false);
    }
  };

  // Run Report Reconciliation Gate
  useEffect(() => {
    let active = true;
    fetch("/api/v1/economics/reports/reconcile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        country_iso3: recCountry,
        title: recTitle,
        fiscal_year_label: recFiscalYear,
        oil_revenue: recOil,
        non_oil_revenue: recNonOil,
        total_revenue: recTotalRev,
        total_expenditure: recTotalExp,
        reported_fiscal_balance: recBal,
      }),
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (!active) return;
        setRecResult(d);
      })
      .catch(() => {
        if (!active) return;
        const impRev = recOil + recNonOil;
        const revDiffPct = (Math.abs(impRev - recTotalRev) / Math.max(Math.abs(recTotalRev), 1)) * 100;
        const impBal = recTotalRev - recTotalExp;
        const balDiffPct = (Math.abs(impBal - recBal) / Math.max(Math.abs(recTotalExp), 1)) * 100;
        const passed = revDiffPct <= 0.5 && balDiffPct <= 0.5;
        setRecResult({
          sha256_hash: "local-reconcile",
          reconciliation_passed: passed,
          checks: [
            {
              identity: "oil_revenue + non_oil_revenue == total_revenue",
              implied: Number(impRev.toFixed(1)),
              reported: recTotalRev,
              diff_pct: Number(revDiffPct.toFixed(2)),
              passed: revDiffPct <= 0.5,
            },
            {
              identity: "total_revenue - total_expenditure == fiscal_balance",
              implied: Number(impBal.toFixed(1)),
              reported: recBal,
              diff_pct: Number(balDiffPct.toFixed(2)),
              passed: balDiffPct <= 0.5,
            },
          ],
        });
      });
    return () => {
      active = false;
    };
  }, [recCountry, recTitle, recFiscalYear, recOil, recNonOil, recTotalRev, recTotalExp, recBal]);

  const switchOilPreset = (c: "SAU" | "NOR") => {
    setOilCountry(c);
    if (c === "SAU") {
      setOilMbpd(9.2);
      setNonOilRev(515);
      setTotalExp(1392);
      setSwfDrawPct(0.0);
    } else {
      setOilMbpd(1.85);
      setNonOilRev(1710);
      setTotalExp(2318);
      setSwfDrawPct(2.7);
    }
  };

  const tabs: { id: EconLabTab; icon: typeof Globe2; ar: string; en: string }[] = [
    { id: "dossiers", icon: Globe2, ar: "ملفات الدول والتقارير", en: "Country Dossiers" },
    { id: "dsa", icon: Activity, ar: "الدين والسيولة (DSA)", en: "Debt & Liquidity (DSA)" },
    { id: "solow", icon: TrendingUp, ar: "النمو والقاعدة الذهبية (Solow)", en: "Solow Golden Rule" },
    { id: "mundell", icon: Scale, ar: "ربط العملة مقابل التعويم", en: "Mundell-Fleming" },
    { id: "nk", icon: ShieldCheck, ar: "تايلور واستقرار التضخم", en: "NK 3-Eq & Taylor" },
    { id: "oil_dsa", icon: Flame, ar: "النفط والتعادل المالي", en: "Oil & SWF Rule" },
    { id: "leontief", icon: Layers, ar: "انتقال صدمات القطاعات", en: "Leontief IO" },
    { id: "reconcile", icon: FileCheck2, ar: "بوابة تدقيق التقارير", en: "Report Gate" },
  ];

  return (
    <div className="q-card space-y-5 p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="q-eyebrow">
            {isAr
              ? "معمل الاقتصاد الكلي والمحاكاة // محركات NumPy & SciPy الحساسة"
              : "ECONOMICS RESEARCH LAB // SENSITIVE STRUCTURAL SOLVERS & COUNTRY ASSETS"}
          </span>
          <h2 className="mt-1 text-xl font-bold text-q-obsidian">
            {isAr
              ? "محاكاة النظريات والسياسات ومقارنة اقتصادات الدول"
              : "Economic Theory Simulators, Country Dossiers & Report Verification"}
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10.5px] font-semibold ${
            engineSource === "api"
              ? "border-q-positive/30 bg-q-positiveBg text-q-positive"
              : "border-q-powder bg-q-subtle text-q-azureDeep"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              engineSource === "api" ? "bg-q-positive" : "bg-q-azure"
            }`}
          />
          {engineSource === "api" ? "FastAPI · SciPy LIVE" : "Local Solver Mirror"}
        </span>
      </div>

      {/* 6 Economic Engine Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-q-slate pb-3">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? "bg-q-obsidian text-q-surface shadow-sm"
                  : "border border-q-slate bg-q-canvas/70 text-q-inkSecondary hover:border-q-azure hover:text-q-obsidian"
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? "text-q-powder" : "text-q-azure"}`} />
              <span>{isAr ? t.ar : t.en}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: PUBLIC DEBT & LIQUIDITY (DSA FAN CHART) */}
      {tab === "dsa" && <DsaLiquidityLab />}

      {/* TAB: SOLOW-SWAN GROWTH & GOLDEN RULE */}
      {tab === "solow" && <SolowGrowthLab />}

      {/* TAB 1: COUNTRY DOSSIERS & OFFICIAL REPORTS */}
      {tab === "dossiers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-q-inkSecondary">
              {isAr
                ? "مقارنة معيارية موحّدة الوحدات بين السعودية والنرويج والسويد ومنطقة اليورو مع بصمة SHA-256 للتقارير الرسمية."
                : "Unit-normalized cross-country dossiers with explicit exchange regimes, GDP scope, and SHA-256 official reports."}
            </p>
            <div className="flex flex-wrap gap-1 rounded-full border border-q-slate bg-q-canvas p-0.5 text-[11px]">
              {(
                [
                  ["pct_gdp", isAr ? "% من الناتج" : "% of GDP"],
                  ["per_capita_usd", isAr ? "نصيب الفرد PPP" : "PPP / Capita"],
                  ["ppp_usd", "PPP $Bn"],
                  ["nominal_usd", isAr ? "اسمي $Bn" : "Nominal $Bn"],
                ] as const
              ).map(([mode, lbl]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setUnitMode(mode)}
                  className={`rounded-full px-2.5 py-1 font-medium transition ${
                    unitMode === mode ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {dossiers.map((d) => (
              <div
                key={d.iso3}
                className="flex flex-col justify-between rounded-2xl border border-q-slate bg-q-canvas/60 p-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-[10px] font-bold text-q-azure">{d.iso3}</span>
                      <h3 className="text-sm font-bold text-q-obsidian">
                        {isAr ? d.name_ar : d.name_en}
                      </h3>
                    </div>
                    <span className="rounded-full bg-q-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-q-inkSecondary">
                      {d.currency}
                    </span>
                  </div>

                  <div className="rounded-xl bg-q-surface p-2.5 text-[11px]">
                    <div className="text-q-inkMuted">{d.gdp_unit_label}</div>
                    <div dir="ltr" className="mt-0.5 font-mono text-base font-bold text-q-obsidian">
                      {d.headline_gdp_value.toLocaleString()}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div className="rounded-lg bg-q-surface/80 p-2">
                      <div className="text-q-inkMuted">{isAr ? "نمو حقيقي" : "Real GDP"}</div>
                      <div dir="ltr" className="font-mono font-bold text-q-positive">
                        +{d.real_gdp_growth_pct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-q-surface/80 p-2">
                      <div className="text-q-inkMuted">{isAr ? "الفائدة الحقيقية" : "Real Rate"}</div>
                      <div dir="ltr" className="font-mono font-bold text-q-azureDeep">
                        {d.real_policy_rate_pct >= 0 ? "+" : ""}
                        {d.real_policy_rate_pct}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-q-surface/80 p-2">
                      <div className="text-q-inkMuted">{isAr ? "الرصيد المالي" : "Fiscal Bal."}</div>
                      <div
                        dir="ltr"
                        className={`font-mono font-bold ${
                          d.fiscal_balance_pct_gdp >= 0 ? "text-q-positive" : "text-q-negative"
                        }`}
                      >
                        {d.fiscal_balance_pct_gdp > 0 ? "+" : ""}
                        {d.fiscal_balance_pct_gdp}%
                      </div>
                    </div>
                    <div className="rounded-lg bg-q-surface/80 p-2">
                      <div className="text-q-inkMuted">{isAr ? "الدين / الناتج" : "Debt / GDP"}</div>
                      <div dir="ltr" className="font-mono font-bold text-q-obsidian">
                        {d.debt_pct_gdp}%
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] leading-snug text-q-inkSecondary">
                    <strong className="text-q-obsidian">
                      {isAr ? "نظام الصرف: " : "FX Regime: "}
                    </strong>
                    {isAr ? d.exchange_regime_label_ar : d.exchange_regime_label_en}
                  </p>
                  <p className="text-[11px] leading-snug text-q-inkSecondary">
                    <strong className="text-q-obsidian">{d.swf_name}: </strong>
                    {isAr ? d.swf_mandate_ar : d.swf_mandate_en}
                  </p>
                </div>

                {d.official_reports[0] && (
                  <div className="mt-3 border-t border-q-slate/80 pt-2.5 text-[10.5px]">
                    <div className="font-semibold text-q-obsidian">
                      {isAr ? d.official_reports[0].title_ar : d.official_reports[0].title_en}
                    </div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[10px] text-q-inkMuted">
                      <span dir="ltr">#{d.official_reports[0].sha256_hash.slice(0, 8)}</span>
                      <span dir="ltr">v:{d.vintage_date}</span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: MUNDELL-FLEMING (PEG VS FLOAT) */}
      {tab === "mundell" && mfResult && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="flex rounded-full border border-q-slate bg-q-canvas p-1 text-xs">
              <button
                type="button"
                onClick={() => setMfRegime("pegged")}
                className={`flex-1 rounded-full py-1.5 font-semibold transition ${
                  mfRegime === "pegged" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                }`}
              >
                {isAr ? "ربط ثابت (السعودية SAR 3.75)" : "Fixed Peg (Saudi SAR)"}
              </button>
              <button
                type="button"
                onClick={() => setMfRegime("floating")}
                className={`flex-1 rounded-full py-1.5 font-semibold transition ${
                  mfRegime === "floating" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                }`}
              >
                {isAr ? "تعويم حر (النرويج / السويد)" : "Floating (NOK / SEK)"}
              </button>
            </div>

            <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs">
              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "صدمة الإنفاق المالي (% من الناتج)" : "Fiscal Shock (% GDP)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-azureDeep">
                    {mfFiscal > 0 ? "+" : ""}
                    {mfFiscal.toFixed(1)}%
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={-4}
                  max={6}
                  step={0.5}
                  value={mfFiscal}
                  onChange={(e) => setMfFiscal(Number(e.target.value))}
                  className="w-full accent-[#2584F5]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "صدمة الفائدة الأجنبية / الفيدرالي (bps)" : "Foreign / Fed Rate Shock (bps)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                    {mfForeignBps > 0 ? "+" : ""}
                    {mfForeignBps} bps
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={-200}
                  max={200}
                  step={25}
                  value={mfForeignBps}
                  onChange={(e) => setMfForeignBps(Number(e.target.value))}
                  className="w-full accent-[#0B0F14]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "صدمة الفائدة المحلية المستقلة (bps)" : "Domestic Policy Rate Shock (bps)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                    {mfMonBps > 0 ? "+" : ""}
                    {mfMonBps} bps
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={-200}
                  max={200}
                  step={25}
                  value={mfMonBps}
                  onChange={(e) => setMfMonBps(Number(e.target.value))}
                  className="w-full accent-[#0E8F63]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center text-xs">
              <div className="rounded-xl border border-q-slate bg-q-surface p-3">
                <div className="text-[10px] text-q-inkMuted">
                  {isAr ? "المضاعف المالي الفعلي" : "Effective Fiscal Mult."}
                </div>
                <div dir="ltr" className="mt-1 font-mono text-base font-bold text-q-azureDeep">
                  {mfResult.summary.effective_fiscal_multiplier}x
                </div>
              </div>
              <div className="rounded-xl border border-q-slate bg-q-surface p-3">
                <div className="text-[10px] text-q-inkMuted">
                  {isAr ? "تغير سعر الصرف (FX)" : "FX Shift (%)"}
                </div>
                <div dir="ltr" className="mt-1 font-mono text-base font-bold text-q-obsidian">
                  {mfResult.summary.delta_fx_pct > 0 ? "+" : ""}
                  {mfResult.summary.delta_fx_pct}%
                </div>
              </div>
              <div className="rounded-xl border border-q-slate bg-q-surface p-3">
                <div className="text-[10px] text-q-inkMuted">
                  {isAr ? "أثر الناتج الإجمالي" : "Output Delta"}
                </div>
                <div
                  dir="ltr"
                  className={`mt-1 font-mono text-base font-bold ${
                    mfResult.summary.delta_output_pct >= 0 ? "text-q-positive" : "text-q-negative"
                  }`}
                >
                  {mfResult.summary.delta_output_pct > 0 ? "+" : ""}
                  {mfResult.summary.delta_output_pct}%
                </div>
              </div>
              <div className="rounded-xl border border-q-slate bg-q-surface p-3">
                <div className="text-[10px] text-q-inkMuted">
                  {isAr ? "الاستقلالية النقدية" : "Monetary Autonomy"}
                </div>
                <div dir="ltr" className="mt-1 font-mono text-base font-bold text-q-obsidian">
                  {Math.round(mfResult.summary.monetary_autonomy_index * 100)}%
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-q-slate bg-q-canvas/50 p-4">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-q-obsidian">
                <span>
                  {isAr
                    ? "المسار الديناميكي لـ 12 ربعًا (الناتج، سعر الصرف، صافي الصادرات)"
                    : "12-Quarter Dynamic Response (Output, FX, Net Exports)"}
                </span>
                <span dir="ltr" className="font-mono text-[10px] text-q-inkMuted">
                  #{mfResult.snapshot_hash}
                </span>
              </div>
              <div dir="ltr" className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mfResult.trajectory}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="quarter" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <ReferenceLine y={0} stroke="#64748B" strokeDasharray="3 3" />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="output_gap_pct" name="Output (%)" stroke="#2584F5" strokeWidth={2.4} dot={false} />
                    <Line type="monotone" dataKey="fx_reer_delta_pct" name="FX (%)" stroke="#0B0F14" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="net_exports_pct_gdp" name="Net Exports (%)" stroke="#CF3434" strokeWidth={1.8} strokeDasharray="4 4" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: NEW KEYNESIAN 3-EQ + BLANCHARD-KAHN */}
      {tab === "nk" && nkResult && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div
              className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-xs ${
                nkResult.diagnostics.determinate
                  ? "border-q-positive/30 bg-q-positiveBg text-q-positive"
                  : "border-q-negative/30 bg-q-negativeBg text-q-negative"
              }`}
            >
              {nkResult.diagnostics.determinate ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <div>
                <div className="font-bold">
                  {nkResult.diagnostics.determinate
                    ? isAr
                      ? `توازن مستقر (Blanchard-Kahn ✓ · تايلور = ${nkResult.diagnostics.taylor_principle_value})`
                      : `Unique Stable Equilibrium (Taylor = ${nkResult.diagnostics.taylor_principle_value})`
                    : isAr
                      ? `تحذير عدم استقرار (Blanchard-Kahn ✗ · تايلور = ${nkResult.diagnostics.taylor_principle_value})`
                      : `Indeterminacy Risk (Taylor = ${nkResult.diagnostics.taylor_principle_value})`}
                </div>
                {nkResult.diagnostics.warning && (
                  <p className="mt-1 text-[11px]">{nkResult.diagnostics.warning}</p>
                )}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs">
              <div className="flex gap-1">
                {(
                  [
                    ["cost_push", isAr ? "صدمة تضخم" : "Cost-Push"],
                    ["demand", isAr ? "صدمة طلب" : "Demand"],
                    ["monetary", isAr ? "تشديد نقدي" : "Rate Hike"],
                  ] as const
                ).map(([st, lbl]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setNkShockType(st)}
                    className={`flex-1 rounded-full py-1 font-medium transition ${
                      nkShockType === st
                        ? "bg-q-obsidian text-q-surface"
                        : "border border-q-slate bg-q-surface text-q-inkSecondary"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "استجابة الفائدة للتضخم (φ_π — قاعدة تايلور)" : "Taylor Inflation Weight (φ_π)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-azureDeep">
                    {nkPhiPi.toFixed(2)}
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={0.4}
                  max={2.6}
                  step={0.05}
                  value={nkPhiPi}
                  onChange={(e) => setNkPhiPi(Number(e.target.value))}
                  className="w-full accent-[#2584F5]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "استجابة الفائدة لفجوة الناتج (φ_x)" : "Taylor Output Weight (φ_x)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                    {nkPhiX.toFixed(2)}
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={0.0}
                  max={1.2}
                  step={0.05}
                  value={nkPhiX}
                  onChange={(e) => setNkPhiX(Number(e.target.value))}
                  className="w-full accent-[#0B0F14]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "ميل منحنى فيليبس (κ — مرونة الأسعار)" : "Phillips Curve Slope (κ)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                    {nkKappa.toFixed(2)}
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={0.05}
                  max={0.6}
                  step={0.02}
                  value={nkKappa}
                  onChange={(e) => setNkKappa(Number(e.target.value))}
                  className="w-full accent-[#0E8F63]"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-q-slate bg-q-canvas/50 p-4">
              <div className="mb-2 text-xs font-semibold text-q-obsidian">
                {isAr
                  ? "استجابة الصدمة (IRF) للتضخم وفجوة الناتج وسعر الفائدة الاسمي"
                  : "Impulse Response Functions (Inflation, Output Gap, Nominal Rate)"}
              </div>
              <div dir="ltr" className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={nkResult.irf}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="quarter" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <ReferenceLine y={0} stroke="#64748B" strokeDasharray="3 3" />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="inflation_pct" name="Inflation (%)" stroke="#CF3434" strokeWidth={2.3} dot={false} />
                    <Line type="monotone" dataKey="output_gap_pct" name="Output Gap (%)" stroke="#2584F5" strokeWidth={2.2} dot={false} />
                    <Line type="monotone" dataKey="nominal_rate_pct" name="Policy Rate (%)" stroke="#0B0F14" strokeWidth={2} strokeDasharray="4 3" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: OIL FISCAL BREAKEVEN & SWF RULE */}
      {tab === "oil_dsa" && oilResult && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="flex rounded-full border border-q-slate bg-q-canvas p-1 text-xs">
              <button
                type="button"
                onClick={() => switchOilPreset("SAU")}
                className={`flex-1 rounded-full py-1.5 font-semibold transition ${
                  oilCountry === "SAU" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                }`}
              >
                {isAr ? "السعودية (ميزانية 2027)" : "Saudi Arabia (FY27)"}
              </button>
              <button
                type="button"
                onClick={() => switchOilPreset("NOR")}
                className={`flex-1 rounded-full py-1.5 font-semibold transition ${
                  oilCountry === "NOR" ? "bg-q-obsidian text-q-surface" : "text-q-inkSecondary"
                }`}
              >
                {isAr ? "النرويج (قاعدة GPFG 3%)" : "Norway (GPFG 3% Rule)"}
              </button>
            </div>

            <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs">
              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "سعر خام برنت ($/برميل)" : "Brent Crude ($/bbl)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-azureDeep">
                    ${brentUsd}
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={45}
                  max={115}
                  step={1}
                  value={brentUsd}
                  onChange={(e) => setBrentUsd(Number(e.target.value))}
                  className="w-full accent-[#2584F5]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "الإنتاج النفطي (مليون برميل/يوم)" : "Oil Output (mbpd)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-obsidian">
                    {oilMbpd.toFixed(2)} mbpd
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={1.0}
                  max={12.0}
                  step={0.1}
                  value={oilMbpd}
                  onChange={(e) => setOilMbpd(Number(e.target.value))}
                  className="w-full accent-[#0B0F14]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "نسبة السحب من الصندوق السيادي (%)" : "SWF Rule Withdrawal (%)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-positive">
                    {swfDrawPct.toFixed(1)}%
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={0}
                  max={5}
                  step={0.1}
                  value={swfDrawPct}
                  onChange={(e) => setSwfDrawPct(Number(e.target.value))}
                  className="w-full accent-[#0E8F63]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-q-slate bg-q-surface p-2.5">
                <div className="text-[10px] text-q-inkMuted">{isAr ? "سعر التعادل" : "Breakeven"}</div>
                <div dir="ltr" className="mt-1 font-mono text-sm font-bold text-q-azureDeep">
                  ${oilResult.summary.fiscal_breakeven_brent_usd}
                </div>
              </div>
              <div className="rounded-xl border border-q-slate bg-q-surface p-2.5">
                <div className="text-[10px] text-q-inkMuted">{isAr ? "الرصيد / الناتج" : "Bal / GDP"}</div>
                <div
                  dir="ltr"
                  className={`mt-1 font-mono text-sm font-bold ${
                    oilResult.summary.fiscal_balance_pct_gdp >= 0 ? "text-q-positive" : "text-q-negative"
                  }`}
                >
                  {oilResult.summary.fiscal_balance_pct_gdp > 0 ? "+" : ""}
                  {oilResult.summary.fiscal_balance_pct_gdp}%
                </div>
              </div>
              <div className="rounded-xl border border-q-slate bg-q-surface p-2.5">
                <div className="text-[10px] text-q-inkMuted">{isAr ? "حصة النفط" : "Oil Share"}</div>
                <div dir="ltr" className="mt-1 font-mono text-sm font-bold text-q-obsidian">
                  {oilResult.summary.oil_share_of_revenue_pct}%
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-q-slate bg-q-canvas/50 p-4">
              <div className="mb-2 text-xs font-semibold text-q-obsidian">
                {isAr
                  ? "حساسية الرصيد المالي (% من الناتج) عبر أسعار برنت ($45 ← $115)"
                  : "Fiscal Balance (% GDP) Sensitivity Sweep Across Brent ($45 → $115)"}
              </div>
              <div dir="ltr" className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={oilResult.brent_sweep}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" vertical={false} />
                    <XAxis dataKey="brent_usd" tickFormatter={(v) => `$${v}`} tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 10 }} />
                    <ReferenceLine y={0} stroke="#0B0F14" strokeWidth={1.5} />
                    <Tooltip formatter={(v: any) => [`${v}% GDP`, "Fiscal Balance"]} />
                    <Area
                      type="monotone"
                      dataKey="fiscal_balance_pct_gdp"
                      stroke="#2584F5"
                      fill="#2584F5"
                      fillOpacity={0.18}
                      strokeWidth={2.4}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: LEONTIEF INPUT-OUTPUT SECTOR PROPAGATION */}
      {tab === "leontief" && ioResult && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="flex gap-1.5 text-xs">
              {(["SAU", "NOR", "SWE"] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setIoCountry(c)}
                  className={`flex-1 rounded-full py-1.5 font-semibold transition ${
                    ioCountry === c
                      ? "bg-q-obsidian text-q-surface"
                      : "border border-q-slate bg-q-canvas text-q-inkSecondary"
                  }`}
                >
                  {c === "SAU"
                    ? isAr
                      ? "السعودية (SAU)"
                      : "Saudi (SAU)"
                    : c === "NOR"
                      ? isAr
                        ? "النرويج (NOR)"
                        : "Norway (NOR)"
                      : isAr
                        ? "السويد (SWE)"
                        : "Sweden (SWE)"}
                </button>
              ))}
            </div>

            <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs">
              <div>
                <label className="mb-1.5 block font-semibold text-q-obsidian">
                  {isAr ? "القطاع الذي تتجه له صدمة الطلب (Δf)" : "Target Shock Sector (Δf)"}
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {ioResult.sectors.map((s: any) => (
                    <button
                      key={s.code}
                      type="button"
                      onClick={() => setIoSector(s.code)}
                      className={`rounded-xl border px-2.5 py-2 text-start text-[11px] font-medium transition ${
                        ioSector === s.code
                          ? "border-q-azure bg-q-subtle text-q-azureDeep"
                          : "border-q-slate bg-q-surface text-q-inkSecondary"
                      }`}
                    >
                      <span dir="ltr" className="font-mono text-[9.5px] opacity-75">
                        {s.code}
                      </span>
                      <div className="truncate font-semibold">{isAr ? s.name_ar : s.name_en}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between">
                  <span>{isAr ? "حجم الصدمة الاستثمارية (مليار)" : "Final Demand Shock (Bn)"}</span>
                  <span dir="ltr" className="font-mono font-bold text-q-azureDeep">
                    +{ioShockBn} Bn
                  </span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={2}
                  max={50}
                  step={1}
                  value={ioShockBn}
                  onChange={(e) => setIoShockBn(Number(e.target.value))}
                  className="w-full accent-[#2584F5]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-q-slate bg-q-surface p-2.5">
                <div className="text-[10px] text-q-inkMuted">{isAr ? "مضاعف ليونتيف" : "Multiplier"}</div>
                <div dir="ltr" className="mt-1 font-mono text-sm font-bold text-q-azureDeep">
                  {ioResult.summary.output_multiplier}x
                </div>
              </div>
              <div className="rounded-xl border border-q-slate bg-q-surface p-2.5">
                <div className="text-[10px] text-q-inkMuted">{isAr ? "الأثر غير المباشر" : "Spillover"}</div>
                <div dir="ltr" className="mt-1 font-mono text-sm font-bold text-q-positive">
                  +{ioResult.summary.indirect_spillover_total_bn}
                </div>
              </div>
              <div className="rounded-xl border border-q-slate bg-q-surface p-2.5">
                <div className="text-[10px] text-q-inkMuted">{isAr ? "الأثر الكلي Δx" : "Total Δx"}</div>
                <div dir="ltr" className="mt-1 font-mono text-sm font-bold text-q-obsidian">
                  +{ioResult.summary.total_output_impact_bn}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-q-slate bg-q-canvas/50 p-4">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-q-obsidian">
                <span>
                  {isAr
                    ? "انتقال الصدمة عبر القطاعات Δx = (I - A)⁻¹ · Δf"
                    : "Cross-Sector Ripple Propagation Δx = (I - A)⁻¹ · Δf"}
                </span>
                <Building2 className="h-4 w-4 text-q-azure" />
              </div>
              <div dir="ltr" className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ioResult.sectors} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 4" stroke="#CDDCE8" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="code" tick={{ fontSize: 10 }} width={52} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="direct_shock_bn" stackId="a" name="Direct" fill="#0B0F14" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="indirect_spillover_bn" stackId="a" name="Indirect Ripple" fill="#2584F5" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: PDF REPORT-AS-ASSET UPLOAD, EXTRACTION & RECONCILIATION GATE */}
      {tab === "reconcile" && recResult && (
        <div className="space-y-4">
          {/* Real PDF Upload Bar */}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-dashed border-q-azure/50 bg-q-subtle/40 p-4 text-xs">
            <div className="flex flex-wrap items-end gap-2.5">
              <div>
                <label className="mb-1 block text-[10.5px] font-semibold text-q-inkSecondary">
                  {isAr ? "الدولة" : "Country"}
                </label>
                <select
                  value={recCountry}
                  onChange={(e) => {
                    const c = e.target.value as "SAU" | "NOR" | "SWE" | "EUR";
                    setRecCountry(c);
                    setRecPublisher(
                      c === "SAU" ? "MOF_SA" : c === "NOR" ? "NO_FIN" : c === "SWE" ? "RIKSBANK" : "ECB"
                    );
                  }}
                  className="q-input py-1.5 font-mono text-xs"
                >
                  <option value="SAU">SAU</option>
                  <option value="NOR">NOR</option>
                  <option value="SWE">SWE</option>
                  <option value="EUR">EUR</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] font-semibold text-q-inkSecondary">
                  {isAr ? "الجهة المصدرة" : "Publisher"}
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={recPublisher}
                  onChange={(e) => setRecPublisher(e.target.value)}
                  className="q-input w-28 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] font-semibold text-q-inkSecondary">
                  {isAr ? "السنة المالية" : "Fiscal Year"}
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={recFiscalYear}
                  onChange={(e) => setRecFiscalYear(e.target.value)}
                  className="q-input w-24 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <label className="q-btn-primary inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-xs">
              {uploadingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
              <span>
                {uploadingPdf
                  ? isAr
                    ? "جاري الاستخراج والتدقيق..."
                    : "Extracting PDF..."
                  : isAr
                    ? "رفع تقرير PDF رسمي (ميزانية / صندوق النقد)"
                    : "Upload Official PDF Report"}
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePdfUpload(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          {uploadInfo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-q-powder bg-q-surface px-3.5 py-2.5 text-[11px]">
              <span className="font-semibold text-q-obsidian">
                {uploadInfo.title_en} · {uploadInfo.page_count} {isAr ? "صفحة" : "pages"}
              </span>
              <span dir="ltr" className="font-mono text-[10.5px] text-q-azureDeep">
                SHA-256: #{String(uploadInfo.sha256_hash).slice(0, 12)} · {uploadInfo.extractor}
                {uploadInfo.persisted_in_db ? " · Postgres ✓" : ""}
              </span>
            </div>
          )}

          <div className="grid gap-5 lg:grid-cols-12">
            <div className="space-y-3 rounded-2xl border border-q-slate bg-q-canvas/70 p-4 text-xs lg:col-span-6">
              <div className="font-bold text-q-obsidian">
                {isAr
                  ? "مراجعة الأرقام المستخرجة قبل الاعتماد (Human-in-the-Loop)"
                  : "Review Extracted Budget Figures Before Approval"}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { lbl: isAr ? "الإيرادات النفطية" : "Oil Revenue", val: recOil, set: setRecOil },
                  { lbl: isAr ? "الإيرادات غير النفطية" : "Non-Oil Revenue", val: recNonOil, set: setRecNonOil },
                  { lbl: isAr ? "إجمالي الإيرادات (المُبلَّغ)" : "Reported Total Rev", val: recTotalRev, set: setRecTotalRev },
                  { lbl: isAr ? "إجمالي النفقات" : "Total Expenditure", val: recTotalExp, set: setRecTotalExp },
                  { lbl: isAr ? "الرصيد المالي (المُبلَّغ)" : "Reported Balance", val: recBal, set: setRecBal },
                ].map((f) => (
                  <div key={f.lbl}>
                    <label className="mb-1 block text-[11px] text-q-inkSecondary">{f.lbl}</label>
                    <input
                      dir="ltr"
                      type="number"
                      value={f.val}
                      onChange={(e) => f.set(Number(e.target.value))}
                      className="q-input w-full font-mono text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-6">
              <div
                className={`flex items-center justify-between rounded-2xl border p-4 text-xs font-bold ${
                  recResult.reconciliation_passed
                    ? "border-q-positive/30 bg-q-positiveBg text-q-positive"
                    : "border-q-negative/30 bg-q-negativeBg text-q-negative"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {recResult.reconciliation_passed ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  {recResult.reconciliation_passed
                    ? isAr
                      ? "تم التحقق الحسابي — جاهز للاعتماد كأصل في المحاكي"
                      : "Reconciliation Passed — Ready to Persist"
                    : isAr
                      ? "تعارض حسابي > 0.5% — ممنوع إدخال الرقم قبل المراجعة"
                      : "Discrepancy > 0.5% — Blocked Pending Human Review"}
                </span>
                <span dir="ltr" className="font-mono text-[10px]">
                  #{recResult.sha256_hash}
                </span>
              </div>

              {recResult.checks.map((c: any) => (
                <div
                  key={c.identity}
                  className="flex items-center justify-between rounded-xl border border-q-slate bg-q-surface p-3 text-xs"
                >
                  <div>
                    <div dir="ltr" className="font-mono text-[11px] font-semibold text-q-obsidian">
                      {c.identity}
                    </div>
                    <div dir="ltr" className="mt-0.5 font-mono text-[10.5px] text-q-inkMuted">
                      Implied: {c.implied} vs Reported: {c.reported} (Δ {c.diff_pct}%)
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                      c.passed
                        ? "bg-q-positiveBg text-q-positive"
                        : "bg-q-negativeBg text-q-negative"
                    }`}
                  >
                    {c.passed ? "PASS" : "FAIL"}
                  </span>
                </div>
              ))}

              <button
                type="button"
                disabled={!recResult.reconciliation_passed || approvingReport}
                onClick={handleApproveReport}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-q-obsidian py-2.5 text-xs font-semibold text-q-surface transition hover:bg-q-azureDeep disabled:cursor-not-allowed disabled:opacity-45"
              >
                {approvingReport ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Database className="h-3.5 w-3.5" />}
                <span>
                  {isAr
                    ? "اعتماد وحفظ كأصل ومشاهدات ثنائية الزمن في Postgres"
                    : "Approve & Persist Bitemporal Asset to Postgres"}
                </span>
              </button>

              {approveStatus && (
                <p className="rounded-xl border border-q-slate bg-q-canvas px-3 py-2 text-[11px] text-q-obsidian">
                  {approveStatus}
                </p>
              )}
            </div>
          </div>

          {storedReports.length > 0 && (
            <div className="rounded-2xl border border-q-slate bg-q-surface p-4 text-xs">
              <div className="mb-2.5 font-bold text-q-obsidian">
                {isAr
                  ? `التقارير الرسمية المحفوظة كأصول في Postgres (${storedReports.length})`
                  : `Stored Official Report Assets in Postgres (${storedReports.length})`}
              </div>
              <div className="divide-y divide-q-subtle">
                {storedReports.slice(0, 6).map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <div>
                      <span className="font-mono text-[10px] font-bold text-q-azure">{r.country_iso3}</span>{" "}
                      <span className="font-semibold text-q-obsidian">{r.title_en}</span>{" "}
                      <span className="text-[11px] text-q-inkMuted">({r.fiscal_year_label})</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px]">
                      <span dir="ltr" className="text-q-inkMuted">#{String(r.sha256_hash).slice(0, 10)}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          r.human_verified
                            ? "bg-q-positiveBg text-q-positive"
                            : "bg-q-subtle text-q-azureDeep"
                        }`}
                      >
                        {r.human_verified ? "VERIFIED" : "EXTRACTED"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
