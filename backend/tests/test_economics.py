"""Unit & API integration tests for Quintal's Economics Engine (solvers, econometrics & dossiers)."""

from __future__ import annotations

import numpy as np
from fastapi.testclient import TestClient

from app.economics import (
    check_stationarity,
    compare_dossiers,
    hamilton_filter,
    reconcile_fiscal_table,
    run_var_irf,
    solve_dsa_fiscal,
    solve_leontief_io,
    solve_mundell_fleming,
    solve_new_keynesian_3eq,
    solve_oil_fiscal_swf,
    solve_solow_swan,
)
from app.main import app


def test_mundell_fleming_peg_vs_float_sensitivity():
    pegged = solve_mundell_fleming(
        regime="pegged", fiscal_shock_pct_gdp=2.0, monetary_shock_bps=0.0, foreign_rate_shock_bps=0.0
    )
    floating = solve_mundell_fleming(
        regime="floating", fiscal_shock_pct_gdp=2.0, monetary_shock_bps=0.0, foreign_rate_shock_bps=0.0
    )
    # Under a fixed peg (SAR-USD), fiscal expansion has no FX appreciation crowding out
    assert pegged["summary"]["delta_fx_pct"] == 0.0
    assert floating["summary"]["delta_fx_pct"] > 0.0
    assert pegged["summary"]["effective_fiscal_multiplier"] > floating["summary"]["effective_fiscal_multiplier"]
    assert pegged["summary"]["monetary_autonomy_index"] < floating["summary"]["monetary_autonomy_index"]


def test_new_keynesian_blanchard_kahn_determinacy():
    stable = solve_new_keynesian_3eq(phi_pi=1.6, phi_x=0.25, shock_type="cost_push")
    unstable = solve_new_keynesian_3eq(phi_pi=0.6, phi_x=0.05, shock_type="cost_push")
    assert stable["diagnostics"]["determinate"] is True
    assert stable["diagnostics"]["warning"] is None
    assert unstable["diagnostics"]["determinate"] is False
    assert unstable["diagnostics"]["determinacy_status"] == "indeterminate_sunspot_risk"
    assert unstable["diagnostics"]["warning"] is not None


def test_dsa_fiscal_sustainability_and_monte_carlo():
    benign = solve_dsa_fiscal(
        initial_debt_gdp=29.8, real_interest_rate_pct=3.0, real_gdp_growth_pct=4.5, primary_balance_gdp=-1.0
    )
    stressed = solve_dsa_fiscal(
        initial_debt_gdp=60.0, real_interest_rate_pct=6.0, real_gdp_growth_pct=1.0, primary_balance_gdp=-4.5
    )
    assert benign["summary"]["r_minus_g_pct"] < 0
    assert stressed["summary"]["terminal_debt_gdp_baseline"] > benign["summary"]["terminal_debt_gdp_baseline"]
    assert stressed["summary"]["prob_breach_ceiling_pct"] > benign["summary"]["prob_breach_ceiling_pct"]
    assert len(benign["fan_chart"]) == 11
    assert len(benign["decomposition"]) == 10
    assert len(benign["rg_sensitivity"]) == 6
    assert stressed["summary"]["peak_gfn_gdp"] > benign["summary"]["peak_gfn_gdp"]
    assert benign["summary"]["liquidity_risk_tier"] in {"low", "moderate", "high"}
    assert benign["summary"]["prob_debt_stabilizes_pct"] >= stressed["summary"]["prob_debt_stabilizes_pct"]


def test_oil_fiscal_breakeven_sensitivity():
    base = solve_oil_fiscal_swf(country="SAU", brent_usd=75.0, total_expenditure_local_bn=1392.0)
    higher_spend = solve_oil_fiscal_swf(country="SAU", brent_usd=75.0, total_expenditure_local_bn=1520.0)
    assert higher_spend["summary"]["fiscal_breakeven_brent_usd"] > base["summary"]["fiscal_breakeven_brent_usd"]
    assert len(base["brent_sweep"]) == 15


def test_solow_swan_golden_rule_detection():
    efficient = solve_solow_swan(savings_rate=0.25, alpha=0.35)
    inefficient = solve_solow_swan(savings_rate=0.50, alpha=0.35)
    assert efficient["summary"]["dynamically_inefficient"] is False
    assert inefficient["summary"]["dynamically_inefficient"] is True
    assert len(efficient["golden_rule_curve"]) >= 10
    assert efficient["summary"]["convergence_half_life_years"] > 0
    assert efficient["summary"]["mpk_steady_state_pct"] > efficient["summary"]["break_even_rate_pct"]
    assert inefficient["summary"]["mpk_steady_state_pct"] < inefficient["summary"]["break_even_rate_pct"]


def test_leontief_input_output_multipliers():
    sau = solve_leontief_io(country="SAU", shock_sector_code="F", demand_shock_bn=10.0)
    assert sau["summary"]["output_multiplier"] > 1.0
    assert sau["summary"]["total_output_impact_bn"] > 10.0
    assert len(sau["sectors"]) == 6
    assert all(s["sector_output_multiplier"] >= 1.0 for s in sau["sectors"])


def test_stationarity_and_hamilton_and_var():
    rng = np.random.default_rng(7)
    stationary = rng.normal(0.0, 1.0, size=120).tolist()
    random_walk = np.cumsum(rng.normal(0.15, 1.0, size=120)).tolist()

    st_res = check_stationarity(stationary)
    rw_res = check_stationarity(random_walk)
    assert st_res["classification"] == "stationary_I0"
    assert rw_res["spurious_regression_warning"] is True

    ham = hamilton_filter(random_walk, h=8, p=4)
    assert len(ham["cycle"]) == 120
    assert ham["cycle"][0] is None
    assert ham["cycle"][-1] is not None

    var_res = run_var_irf(
        {
            "oil_growth": rng.normal(0.0, 1.0, size=60).tolist(),
            "non_oil_gdp": rng.normal(0.0, 1.0, size=60).tolist(),
        },
        maxlags=2,
        horizon=8,
        ordering=["oil_growth", "non_oil_gdp"],
    )
    assert var_res["ordering_used"] == ["oil_growth", "non_oil_gdp"]
    assert "oil_growth_to_non_oil_gdp" in var_res["irf"]


def test_dossiers_and_fiscal_reconciliation_gate():
    comp = compare_dossiers(["SAU", "NOR", "SWE", "EUR"], unit_mode="per_capita_usd")
    assert comp["count"] == 4

    good = reconcile_fiscal_table(
        country_iso3="SAU",
        title="FY2027 Budget",
        fiscal_year_label="FY2027",
        oil_revenue=687.0,
        non_oil_revenue=515.0,
        total_revenue=1202.0,
        total_expenditure=1392.0,
        reported_fiscal_balance=-190.0,
    )
    bad = reconcile_fiscal_table(
        country_iso3="SAU",
        title="Corrupted OCR Table",
        fiscal_year_label="FY2027",
        oil_revenue=687.0,
        non_oil_revenue=515.0,
        total_revenue=1500.0,
        total_expenditure=1392.0,
        reported_fiscal_balance=-190.0,
    )
    assert good["reconciliation_passed"] is True
    assert bad["reconciliation_passed"] is False
    assert bad["status"] == "flagged_discrepancy"


def test_economics_fastapi_endpoints():
    client = TestClient(app)
    r1 = client.get("/api/v1/economics/dossiers?unit_mode=pct_gdp")
    assert r1.status_code == 200
    assert r1.json()["count"] == 4

    r2 = client.post(
        "/api/v1/economics/simulate/mundell-fleming",
        json={"regime": "pegged", "fiscal_shock_pct_gdp": 2.5},
    )
    assert r2.status_code == 200
    assert len(r2.json()["snapshot_hash"]) == 16

    r3 = client.post(
        "/api/v1/economics/simulate/leontief",
        json={"country": "NOR", "shock_sector_code": "B06", "demand_shock_bn": 15.0},
    )
    assert r3.status_code == 200
    assert r3.json()["summary"]["output_multiplier"] > 1.0


def test_pdf_stream_extraction_and_reconciliation():
    import asyncio
    import zlib

    from app.economics import extract_fiscal_figures, extract_pdf_pages, ingest_pdf_report

    # Build a valid compressed PDF binary containing a fiscal budget table
    content_stream = (
        b"BT\n/F1 12 Tf\n"
        b"(Saudi Arabia FY2027 General Budget Statement) Tj\n"
        b"(Oil Revenue: 687.0 SAR bn) Tj\n"
        b"(Non-Oil Revenue: 515.0 SAR bn) Tj\n"
        b"(Total Revenue: 1,202.0 SAR bn) Tj\n"
        b"(Total Expenditure: 1,392.0 SAR bn) Tj\n"
        b"(Fiscal Balance: (190.0) SAR bn) Tj\n"
        b"ET\n"
    )
    compressed = zlib.compress(content_stream)
    pdf_bytes = (
        b"%PDF-1.4\n"
        b"1 0 obj << /Length " + str(len(compressed)).encode() + b" /Filter /FlateDecode >>\n"
        b"stream\n" + compressed + b"\nendstream\nendobj\n%%EOF\n"
    )

    parsed = extract_pdf_pages(pdf_bytes)
    assert parsed["page_count"] >= 1
    extracted = extract_fiscal_figures(parsed["pages"])
    assert extracted["missing_required_fields"] == []
    assert extracted["fields"]["oil_revenue"] == 687.0
    assert extracted["fields"]["non_oil_revenue"] == 515.0
    assert extracted["fields"]["total_revenue"] == 1202.0
    assert extracted["fields"]["total_expenditure"] == 1392.0
    assert extracted["fields"]["reported_fiscal_balance"] == -190.0

    ingested = asyncio.run(
        ingest_pdf_report(
            None,
            raw_bytes=pdf_bytes,
            filename="sa_fy2027_budget_test.pdf",
            country_iso3="SAU",
            publisher="MOF_SA",
            fiscal_year_label="FY2027",
        )
    )
    assert len(ingested["sha256_hash"]) == 64
    assert ingested["reconciliation"]["reconciliation_passed"] is True


def test_arabic_budget_extraction_and_approval_gate():
    import asyncio

    from app.economics import approve_and_persist_observations, extract_fiscal_figures

    arabic_pages = [
        {
            "page": 1,
            "text": (
                "بيان الميزانية العامة 2027\n"
                "الإيرادات النفطية ٦٨٧\n"
                "الإيرادات غير النفطية ٥١٥\n"
                "إجمالي الإيرادات ١٢٠٢\n"
                "إجمالي النفقات ١٣٩٢\n"
                "عجز الميزانية ١٩٠\n"
            ),
        }
    ]
    extracted = extract_fiscal_figures(arabic_pages)
    assert extracted["missing_required_fields"] == []
    assert extracted["fields"]["reported_fiscal_balance"] == -190.0

    blocked = asyncio.run(
        approve_and_persist_observations(
            None,
            doc_id=None,
            country_iso3="SAU",
            title="Bad Table",
            fiscal_year_label="FY2027",
            oil_revenue=687.0,
            non_oil_revenue=515.0,
            total_revenue=1400.0,
            total_expenditure=1392.0,
            reported_fiscal_balance=-190.0,
        )
    )
    assert blocked["approved"] is False

    approved = asyncio.run(
        approve_and_persist_observations(
            None,
            doc_id=None,
            country_iso3="SAU",
            title="FY2027 Budget",
            fiscal_year_label="FY2027",
            oil_revenue=687.0,
            non_oil_revenue=515.0,
            total_revenue=1202.0,
            total_expenditure=1392.0,
            reported_fiscal_balance=-190.0,
        )
    )
    assert approved["approved"] is True
    assert approved["unit_code"] == "SAR_BN"

