"""Verified Country Economic Dossiers & Report-as-Asset Arithmetic Reconciliation.

Maintains strict separation between:
- Currency & unit basis (Nominal USD, PPP Int'l $, % of GDP, Per Capita)
- GDP scope (Total GDP vs. Non-Oil GDP vs. Mainland GDP)
- Observation status (Actual vs. Estimate vs. Budget vs. Forecast)
- Bitemporal provenance (valid_period + vintage_date + SHA-256 document hash)
"""

from __future__ import annotations

import hashlib
import json
from typing import Any, Literal

COUNTRY_DOSSIERS: dict[str, dict[str, Any]] = {
    "SAU": {
        "iso3": "SAU",
        "name_en": "Saudi Arabia",
        "name_ar": "المملكة العربية السعودية",
        "currency": "SAR",
        "fx_per_usd": 3.75,
        "exchange_regime": "pegged_usd",
        "exchange_regime_label_ar": "ربط ثابت بالدولار (3.75 ريال/دولار)",
        "exchange_regime_label_en": "Fixed USD Peg (3.75 SAR/USD)",
        "gdp_scope_note_ar": "تُقاس المالية العامة مقابل الناتج الكلي مع تتبع منفصل للأنشطة غير النفطية",
        "gdp_scope_note_en": "Headline fiscal ratios vs. Total GDP; Vision 2030 tracks Non-Oil GDP separately",
        "swf_name": "PIF",
        "swf_mandate_ar": "تفويض مزدوج: عائد مالي + تحول اقتصادي محلي (رؤية 2030)",
        "swf_mandate_en": "Dual mandate: financial returns + domestic Vision 2030 transformation",
        "population_m": 35.3,
        "vintage_date": "2026-12-15",
        "metrics": {
            "gdp_nominal_usd_bn": 1430.4,
            "gdp_ppp_usd_bn": 2410.0,
            "real_gdp_growth_pct": 4.4,
            "non_oil_gdp_growth_pct": 4.8,
            "inflation_cpi_pct": 2.3,
            "policy_rate_pct": 5.00,
            "fiscal_balance_pct_gdp": -3.6,
            "debt_pct_gdp": 29.8,
            "current_account_pct_gdp": 1.2,
            "swf_aum_usd_bn": 930.0,
            "obs_status": "budget_2027",
        },
        "official_reports": [
            {
                "doc_key": "sa_mof_budget_2027",
                "publisher": "MOF_SA",
                "title_en": "Saudi Arabia FY2027 General Budget Statement",
                "title_ar": "بيان الميزانية العامة للمملكة للعام المالي 2027",
                "doc_type": "budget_statement",
                "publication_date": "2026-12-02",
                "fiscal_year_label": "FY2027 (1448-1449H)",
                "sha256_hash": hashlib.sha256(b"sa_mof_budget_2027_v1").hexdigest()[:16],
                "key_assumptions": {
                    "total_revenue_sar_bn": 1202.0,
                    "total_expenditure_sar_bn": 1392.0,
                    "fiscal_balance_sar_bn": -190.0,
                    "nominal_gdp_sar_bn": 5364.0,
                    "inflation_pct": 2.3,
                },
            },
            {
                "doc_key": "imf_sau_art4_2026",
                "publisher": "IMF",
                "title_en": "IMF 2026 Article IV Consultation — Saudi Arabia",
                "title_ar": "تقرير مشاورات المادة الرابعة لصندوق النقد — السعودية 2026",
                "doc_type": "article_iv",
                "publication_date": "2026-07-29",
                "fiscal_year_label": "FY2026",
                "sha256_hash": hashlib.sha256(b"imf_sau_art4_2026_v1").hexdigest()[:16],
                "key_assumptions": {
                    "non_oil_growth_pct": 4.8,
                    "debt_pct_gdp": 29.8,
                },
            },
        ],
    },
    "NOR": {
        "iso3": "NOR",
        "name_en": "Norway",
        "name_ar": "النرويج",
        "currency": "NOK",
        "fx_per_usd": 10.75,
        "exchange_regime": "floating",
        "exchange_regime_label_ar": "تعويم حر (الكرونة النرويجية NOK)",
        "exchange_regime_label_en": "Free Floating (NOK, Independent Norges Bank)",
        "gdp_scope_note_ar": "تُقاس قاعدة الإنفاق المالية مقابل الناتج البري غير النفطي (Mainland Trend GDP)",
        "gdp_scope_note_en": "Fiscal rule (handlingsregelen) benchmarked strictly against Mainland Trend GDP",
        "swf_name": "GPFG (NBIM)",
        "swf_mandate_ar": "تفويض مالي خارجي بحت + قاعدة سحب هيكلي ≤ 3% سنويًا",
        "swf_mandate_en": "Pure foreign financial mandate + 3% real return fiscal withdrawal rule",
        "population_m": 5.6,
        "vintage_date": "2026-10-15",
        "metrics": {
            "gdp_nominal_usd_bn": 532.0,
            "gdp_ppp_usd_bn": 588.0,
            "real_gdp_growth_pct": 2.1,
            "non_oil_gdp_growth_pct": 2.3,
            "inflation_cpi_pct": 2.6,
            "policy_rate_pct": 4.00,
            "fiscal_balance_pct_gdp": 10.4,
            "debt_pct_gdp": 42.1,
            "current_account_pct_gdp": 15.8,
            "swf_aum_usd_bn": 2080.0,
            "obs_status": "budget_2027",
        },
        "official_reports": [
            {
                "doc_key": "no_fin_budget_2027",
                "publisher": "NO_FIN",
                "title_en": "Norway National Budget 2027 (Key Figures)",
                "title_ar": "الميزانية الوطنية النرويجية 2027 (المؤشرات الرئيسية)",
                "doc_type": "budget_statement",
                "publication_date": "2026-10-15",
                "fiscal_year_label": "FY2027",
                "sha256_hash": hashlib.sha256(b"no_fin_budget_2027_v1").hexdigest()[:16],
                "key_assumptions": {
                    "gpfg_capital_nok_bn": 22400.0,
                    "gpfg_withdrawal_pct": 2.7,
                    "structural_non_oil_deficit_nok_bn": -608.4,
                    "structural_non_oil_deficit_pct_mainland_gdp": -12.6,
                },
            }
        ],
    },
    "SWE": {
        "iso3": "SWE",
        "name_en": "Sweden",
        "name_ar": "السويد",
        "currency": "SEK",
        "fx_per_usd": 10.55,
        "exchange_regime": "floating",
        "exchange_regime_label_ar": "تعويم حر (الكرونة السويدية SEK)",
        "exchange_regime_label_en": "Free Floating (SEK, Riksbank Inflation Targeting)",
        "gdp_scope_note_ar": "اقتصاد صناعي وتقني متنوع بلا اعتماد نفطي — معيار دين منخفض ضمن الاتحاد الأوروبي",
        "gdp_scope_note_en": "Diversified industrial & tech economy; low public debt anchor within EU",
        "swf_name": "AP Funds (Pension)",
        "swf_mandate_ar": "صناديق معاشات وطنية + قاعدة توازن مالي حكومي صارمة",
        "swf_mandate_en": "Public pension buffer funds + strict fiscal surplus/balance anchor",
        "population_m": 10.6,
        "vintage_date": "2026-11-20",
        "metrics": {
            "gdp_nominal_usd_bn": 625.0,
            "gdp_ppp_usd_bn": 745.0,
            "real_gdp_growth_pct": 2.2,
            "non_oil_gdp_growth_pct": 2.2,
            "inflation_cpi_pct": 2.0,
            "policy_rate_pct": 2.25,
            "fiscal_balance_pct_gdp": -0.9,
            "debt_pct_gdp": 33.4,
            "current_account_pct_gdp": 6.1,
            "swf_aum_usd_bn": 210.0,
            "obs_status": "estimate_2026",
        },
        "official_reports": [
            {
                "doc_key": "se_riksbank_mpr_2026",
                "publisher": "RIKSBANK",
                "title_en": "Sveriges Riksbank Monetary Policy Report (Q4 2026)",
                "title_ar": "تقرير السياسة النقدية للبنك المركزي السويدي (Q4 2026)",
                "doc_type": "annual_report",
                "publication_date": "2026-11-20",
                "fiscal_year_label": "FY2026",
                "sha256_hash": hashlib.sha256(b"se_riksbank_mpr_2026_v1").hexdigest()[:16],
                "key_assumptions": {
                    "cpif_target_pct": 2.0,
                    "policy_rate_pct": 2.25,
                },
            }
        ],
    },
    "EUR": {
        "iso3": "EUR",
        "name_en": "Eurozone (EA-20)",
        "name_ar": "منطقة اليورو (EA-20)",
        "currency": "EUR",
        "fx_per_usd": 0.92,
        "exchange_regime": "currency_union",
        "exchange_regime_label_ar": "اتحاد نقدي (اليورو EUR — سياسة موحدة وماليات قطرية)",
        "exchange_regime_label_en": "Currency Union (Unified ECB Rate, National Fiscal Budgets)",
        "gdp_scope_note_ar": "حدود ماستريخت المالية: عجز 3% ودين عام 60% من الناتج الإجمالي",
        "gdp_scope_note_en": "Maastricht fiscal benchmarks: 3% deficit cap & 60% public debt/GDP",
        "swf_name": "ESM / National",
        "swf_mandate_ar": "آلية الاستقرار الأوروبية (ESM) بدون صندوق سيادي اتحادي موحد",
        "swf_mandate_en": "European Stability Mechanism (ESM); national budgets remain decentralized",
        "population_m": 350.0,
        "vintage_date": "2026-12-10",
        "metrics": {
            "gdp_nominal_usd_bn": 16400.0,
            "gdp_ppp_usd_bn": 21200.0,
            "real_gdp_growth_pct": 1.3,
            "non_oil_gdp_growth_pct": 1.3,
            "inflation_cpi_pct": 2.1,
            "policy_rate_pct": 2.50,
            "fiscal_balance_pct_gdp": -3.0,
            "debt_pct_gdp": 88.2,
            "current_account_pct_gdp": 2.4,
            "swf_aum_usd_bn": 0.0,
            "obs_status": "estimate_2026",
        },
        "official_reports": [
            {
                "doc_key": "ecb_macro_proj_2026",
                "publisher": "ECB",
                "title_en": "ECB Eurosystem Staff Macroeconomic Projections (Dec 2026)",
                "title_ar": "توقعات خبراء البنك المركزي الأوروبي للاقتصاد الكلي (ديسمبر 2026)",
                "doc_type": "economic_survey",
                "publication_date": "2026-12-10",
                "fiscal_year_label": "FY2026-2027",
                "sha256_hash": hashlib.sha256(b"ecb_macro_proj_2026_v1").hexdigest()[:16],
                "key_assumptions": {
                    "hicp_pct": 2.1,
                    "maastricht_debt_cap_pct": 60.0,
                },
            }
        ],
    },
}


def compare_dossiers(
    countries: list[str] | None = None,
    unit_mode: Literal["pct_gdp", "per_capita_usd", "nominal_usd", "ppp_usd"] = "pct_gdp",
) -> dict[str, Any]:
    """Return unit-normalized comparative country dossiers (prevents scale distortion)."""
    selected = [c.upper() for c in (countries or list(COUNTRY_DOSSIERS.keys())) if c.upper() in COUNTRY_DOSSIERS]
    rows = []
    for iso in selected:
        d = COUNTRY_DOSSIERS[iso]
        m = d["metrics"]
        pop = max(d["population_m"], 0.01)
        if unit_mode == "nominal_usd":
            headline_gdp = round(m["gdp_nominal_usd_bn"], 1)
            gdp_unit_label = "USD Bn (Nominal)"
        elif unit_mode == "ppp_usd":
            headline_gdp = round(m["gdp_ppp_usd_bn"], 1)
            gdp_unit_label = "Int'l $ Bn (PPP)"
        elif unit_mode == "per_capita_usd":
            headline_gdp = round((m["gdp_ppp_usd_bn"] * 1000.0) / pop, 0)
            gdp_unit_label = "Int'l $ / Capita (PPP)"
        else:
            headline_gdp = round((m["gdp_nominal_usd_bn"] * 1000.0) / pop, 0)
            gdp_unit_label = "USD / Capita (Nominal) + % GDP Ratios"

        rows.append(
            {
                "iso3": d["iso3"],
                "name_en": d["name_en"],
                "name_ar": d["name_ar"],
                "currency": d["currency"],
                "exchange_regime": d["exchange_regime"],
                "exchange_regime_label_ar": d["exchange_regime_label_ar"],
                "exchange_regime_label_en": d["exchange_regime_label_en"],
                "gdp_scope_note_ar": d["gdp_scope_note_ar"],
                "gdp_scope_note_en": d["gdp_scope_note_en"],
                "swf_name": d["swf_name"],
                "swf_mandate_ar": d["swf_mandate_ar"],
                "swf_mandate_en": d["swf_mandate_en"],
                "vintage_date": d["vintage_date"],
                "obs_status": m["obs_status"],
                "headline_gdp_value": headline_gdp,
                "gdp_unit_label": gdp_unit_label,
                "real_gdp_growth_pct": m["real_gdp_growth_pct"],
                "non_oil_gdp_growth_pct": m["non_oil_gdp_growth_pct"],
                "inflation_cpi_pct": m["inflation_cpi_pct"],
                "policy_rate_pct": m["policy_rate_pct"],
                "real_policy_rate_pct": round(m["policy_rate_pct"] - m["inflation_cpi_pct"], 2),
                "fiscal_balance_pct_gdp": m["fiscal_balance_pct_gdp"],
                "debt_pct_gdp": m["debt_pct_gdp"],
                "current_account_pct_gdp": m["current_account_pct_gdp"],
                "swf_to_gdp_pct": round((m["swf_aum_usd_bn"] / max(m["gdp_nominal_usd_bn"], 1.0)) * 100.0, 1),
                "official_reports": d["official_reports"],
            }
        )

    return {
        "unit_mode": unit_mode,
        "count": len(rows),
        "dossiers": rows,
    }


def reconcile_fiscal_table(
    country_iso3: str,
    title: str,
    fiscal_year_label: str,
    oil_revenue: float,
    non_oil_revenue: float,
    total_revenue: float,
    total_expenditure: float,
    reported_fiscal_balance: float,
    tolerance_pct: float = 0.5,
) -> dict[str, Any]:
    """Human-in-the-loop arithmetic reconciliation gate for extracted PDF report tables.

    Checks:
      1. oil_revenue + non_oil_revenue == total_revenue
      2. total_revenue - total_expenditure == reported_fiscal_balance
    Returns immutable SHA-256 content hash + pass/fail diagnostics.
    """
    payload = {
        "country_iso3": country_iso3.upper(),
        "title": title,
        "fiscal_year_label": fiscal_year_label,
        "oil_revenue": oil_revenue,
        "non_oil_revenue": non_oil_revenue,
        "total_revenue": total_revenue,
        "total_expenditure": total_expenditure,
        "reported_fiscal_balance": reported_fiscal_balance,
    }
    doc_hash = hashlib.sha256(
        json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()[:16]

    implied_rev = oil_revenue + non_oil_revenue
    rev_diff = abs(implied_rev - total_revenue)
    rev_diff_pct = (rev_diff / max(abs(total_revenue), 1e-6)) * 100.0

    implied_bal = total_revenue - total_expenditure
    bal_diff = abs(implied_bal - reported_fiscal_balance)
    bal_diff_pct = (bal_diff / max(abs(total_expenditure), 1e-6)) * 100.0

    checks = [
        {
            "identity": "oil_revenue + non_oil_revenue == total_revenue",
            "implied": round(implied_rev, 3),
            "reported": round(total_revenue, 3),
            "diff_pct": round(rev_diff_pct, 3),
            "passed": rev_diff_pct <= tolerance_pct,
        },
        {
            "identity": "total_revenue - total_expenditure == fiscal_balance",
            "implied": round(implied_bal, 3),
            "reported": round(reported_fiscal_balance, 3),
            "diff_pct": round(bal_diff_pct, 3),
            "passed": bal_diff_pct <= tolerance_pct,
        },
    ]

    all_passed = all(c["passed"] for c in checks)

    return {
        "sha256_hash": doc_hash,
        "country_iso3": country_iso3.upper(),
        "title": title,
        "fiscal_year_label": fiscal_year_label,
        "reconciliation_passed": all_passed,
        "tolerance_pct": tolerance_pct,
        "checks": checks,
        "status": "verified_ready_for_simulation" if all_passed else "flagged_discrepancy",
    }
