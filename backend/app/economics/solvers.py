"""Pure NumPy/SciPy structural & policy economic solvers (< 20 ms execution).

Every solver returns:
- deterministic `snapshot_hash` (SHA-256 of canonical inputs + model version)
- explicit `model_class` ("structural" vs "accounting_stochastic")
- explicit `lucas_critique_note`
- sensitivity diagnostics and time-series trajectories ready for charts or MCP.
"""

from __future__ import annotations

import hashlib
import json
from typing import Any, Literal

import numpy as np
from scipy.linalg import ordqz

ENGINE_VERSION = "quintal-econ-v1.0"


def _hash_payload(model: str, params: dict[str, Any]) -> str:
    canonical = json.dumps(
        {"engine": ENGINE_VERSION, "model": model, "params": params},
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()[:16]


def solve_mundell_fleming(
    regime: Literal["pegged", "floating"] = "pegged",
    fiscal_shock_pct_gdp: float = 2.0,
    monetary_shock_bps: float = 0.0,
    foreign_rate_shock_bps: float = 50.0,
    mpc: float = 0.65,
    tax_rate: float = 0.15,
    import_propensity: float = 0.22,
    investment_rate_sens: float = 0.35,
    nx_fx_elasticity: float = 0.45,
    capital_mobility: float = 0.90,
) -> dict[str, Any]:
    """Open-economy Mundell-Fleming comparative statics & 12-quarter transition.

    Highlights the sharp structural contrast between:
    - Fixed Peg (e.g. Saudi SAR-USD 3.75): domestic rate tracks foreign rate + risk spread,
      money supply adjusts endogenously via central bank FX reserves, fiscal policy has
      maximum multiplier leverage, and independent monetary policy is constrained.
    - Floating Rate (e.g. Norway NOK / Sweden SEK): independent monetary policy shifts
      output & FX strongly, while fiscal expansion appreciates FX and crowds out net exports.
    """
    params = {
        "regime": regime,
        "fiscal_shock_pct_gdp": fiscal_shock_pct_gdp,
        "monetary_shock_bps": monetary_shock_bps,
        "foreign_rate_shock_bps": foreign_rate_shock_bps,
        "mpc": mpc,
        "tax_rate": tax_rate,
        "import_propensity": import_propensity,
        "investment_rate_sens": investment_rate_sens,
        "nx_fx_elasticity": nx_fx_elasticity,
        "capital_mobility": capital_mobility,
    }

    # Open-economy Keynesian denominator: 1 - c*(1-t) + m
    leakage = max(0.18, 1.0 - mpc * (1.0 - tax_rate) + import_propensity)
    base_mult = 1.0 / leakage

    di_foreign = foreign_rate_shock_bps / 100.0  # percentage points
    di_mon = monetary_shock_bps / 100.0

    if regime == "pegged":
        # Fixed peg: domestic rate tracks foreign rate (weighted by capital mobility);
        # unilateral monetary shock is offset by reserve outflows (limited autonomy).
        delta_i = capital_mobility * di_foreign + (1.0 - capital_mobility) * di_mon
        delta_fx_pct = 0.0  # nominal peg held at 3.75 SAR/USD
        # Fiscal shock faces zero FX appreciation crowding-out; only foreign rate drag applies
        delta_y_pct = base_mult * (fiscal_shock_pct_gdp - investment_rate_sens * delta_i)
        delta_nx_pct = -import_propensity * delta_y_pct
        # Endogenous FX reserves change (positive when capital flows in or fiscal boosts money demand)
        delta_reserves_pct_gdp = round(
            0.45 * fiscal_shock_pct_gdp - 0.85 * capital_mobility * di_mon - 0.6 * di_foreign,
            3,
        )
        effective_fiscal_mult = (
            delta_y_pct / fiscal_shock_pct_gdp if abs(fiscal_shock_pct_gdp) > 1e-6 else base_mult
        )
        monetary_autonomy = round(1.0 - capital_mobility, 3)
    else:
        # Floating exchange rate: domestic rate set independently (di_mon + partial spillover)
        delta_i = di_mon + 0.15 * di_foreign
        # Interest differential & fiscal pressure drive FX appreciation (+) / depreciation (-)
        rate_diff = delta_i - di_foreign
        delta_fx_pct = (
            2.4 * capital_mobility * rate_diff
            + 0.75 * capital_mobility * fiscal_shock_pct_gdp
        )
        # Appreciation crowds out net exports proportionally to nx_fx_elasticity
        crowding_out = nx_fx_elasticity * delta_fx_pct
        delta_y_pct = base_mult * (
            fiscal_shock_pct_gdp - investment_rate_sens * delta_i - crowding_out
        )
        delta_nx_pct = -import_propensity * delta_y_pct - crowding_out
        delta_reserves_pct_gdp = 0.0
        effective_fiscal_mult = (
            delta_y_pct / fiscal_shock_pct_gdp
            if abs(fiscal_shock_pct_gdp) > 1e-6
            else base_mult * max(0.25, 1.0 - 0.75 * capital_mobility * nx_fx_elasticity)
        )
        monetary_autonomy = round(0.85 + 0.15 * (1.0 - capital_mobility), 3)

    # 12-quarter smooth impulse transition path
    trajectory = []
    for q in range(1, 13):
        ramp = 1.0 - np.exp(-0.48 * q)
        decay = np.exp(-0.08 * max(0, q - 4))
        w = float(ramp * decay)
        trajectory.append(
            {
                "quarter": f"Q{q}",
                "output_gap_pct": round(delta_y_pct * w, 3),
                "policy_rate_delta_bps": round(delta_i * 100.0 * min(1.0, 0.55 * q), 1),
                "fx_reer_delta_pct": round(delta_fx_pct * ramp, 3),
                "net_exports_pct_gdp": round(delta_nx_pct * w, 3),
                "fx_reserves_delta_pct_gdp": round(delta_reserves_pct_gdp * ramp, 3),
            }
        )

    return {
        "model": "mundell_fleming",
        "model_class": "structural",
        "snapshot_hash": _hash_payload("mundell_fleming", params),
        "params": params,
        "summary": {
            "regime": regime,
            "delta_output_pct": round(delta_y_pct, 3),
            "delta_policy_rate_bps": round(delta_i * 100.0, 1),
            "delta_fx_pct": round(delta_fx_pct, 3),
            "delta_net_exports_pct_gdp": round(delta_nx_pct, 3),
            "delta_fx_reserves_pct_gdp": delta_reserves_pct_gdp,
            "effective_fiscal_multiplier": round(effective_fiscal_mult, 3),
            "monetary_autonomy_index": monetary_autonomy,
        },
        "trajectory": trajectory,
        "lucas_critique_note": (
            "Structural open-economy regime model; fiscal multiplier and FX pass-through "
            "shift endogenously between Fixed Peg (SAR-USD) and Floating (NOK/SEK) regimes."
        ),
    }


def solve_new_keynesian_3eq(
    beta: float = 0.99,
    sigma: float = 1.0,
    kappa: float = 0.17,
    phi_pi: float = 1.5,
    phi_x: float = 0.25,
    rho_shock: float = 0.75,
    shock_type: Literal["cost_push", "demand", "monetary"] = "cost_push",
    shock_size_pct: float = 1.0,
    horizon: int = 24,
) -> dict[str, Any]:
    """Canonical New Keynesian 3-Equation model with Blanchard-Kahn determinacy audit.

    Equations:
      IS:       x_t = E_t[x_{t+1}] - (1/sigma)*(i_t - E_t[pi_{t+1}] - r^n_t)
      NKPC:     pi_t = beta*E_t[pi_{t+1}] + kappa*x_t + u_t
      Taylor:   i_t = phi_pi*pi_t + phi_x*x_t + eps^i_t
    """
    params = {
        "beta": beta,
        "sigma": sigma,
        "kappa": kappa,
        "phi_pi": phi_pi,
        "phi_x": phi_x,
        "rho_shock": rho_shock,
        "shock_type": shock_type,
        "shock_size_pct": shock_size_pct,
        "horizon": horizon,
    }

    # Write in canonical form A * E_t[y_{t+1}] = B * y_t for y_t = [x_t, pi_t]'
    # (1 + phi_x/sigma)*x_t + (phi_pi/sigma)*pi_t = E_t[x_{t+1}] + (1/sigma)*E_t[pi_{t+1}]
    # -kappa*x_t + pi_t = beta*E_t[pi_{t+1}]
    A = np.array([[1.0, 1.0 / sigma], [0.0, beta]], dtype=float)
    B = np.array([[1.0 + phi_x / sigma, phi_pi / sigma], [-kappa, 1.0]], dtype=float)

    # Generalized Schur decomposition (QZ) to count unstable eigenvalues (> 1)
    AA, BB, alpha, beta_eig, _, _ = ordqz(B, A, sort="ouc")
    with np.errstate(divide="ignore", invalid="ignore"):
        eig_magnitudes = np.abs(alpha / np.where(np.abs(beta_eig) > 1e-12, beta_eig, 1e-12))
    unstable_count = int(np.sum(eig_magnitudes > 1.0 + 1e-9))

    taylor_lhs = phi_pi + ((1.0 - beta) / max(kappa, 1e-6)) * phi_x
    determinate = unstable_count == 2 and taylor_lhs > 1.0

    # Method of undetermined coefficients for AR(1) shock with persistence rho_shock:
    # (B - rho * A) * [psi_x, psi_pi]' = shock_rhs
    M = B - rho_shock * A
    if shock_type == "cost_push":
        rhs = np.array([0.0, shock_size_pct], dtype=float)
    elif shock_type == "demand":
        rhs = np.array([shock_size_pct, 0.0], dtype=float)
    else:  # monetary contraction (+bps -> negative demand impact)
        rhs = np.array([-shock_size_pct / sigma, 0.0], dtype=float)

    if abs(np.linalg.det(M)) < 1e-9:
        psi = np.array([0.0, 0.0])
    else:
        psi = np.linalg.solve(M, rhs)

    # If indeterminate, cap runaway visuals while explicitly warning the researcher
    if not determinate:
        psi = np.clip(psi, -12.0, 12.0)

    irf = []
    for t in range(horizon):
        decay = rho_shock**t
        x_t = float(psi[0] * decay)
        pi_t = float(psi[1] * decay)
        eps_i = shock_size_pct * decay if shock_type == "monetary" else 0.0
        i_t = float(phi_pi * pi_t + phi_x * x_t + eps_i)
        e_pi_next = float(psi[1] * (rho_shock ** (t + 1)))
        r_t = i_t - e_pi_next
        irf.append(
            {
                "quarter": t,
                "output_gap_pct": round(x_t, 4),
                "inflation_pct": round(pi_t, 4),
                "nominal_rate_pct": round(i_t, 4),
                "real_rate_pct": round(r_t, 4),
            }
        )

    return {
        "model": "new_keynesian_3eq",
        "model_class": "structural",
        "snapshot_hash": _hash_payload("new_keynesian_3eq", params),
        "params": params,
        "diagnostics": {
            "determinate": determinate,
            "determinacy_status": "unique_stable_equilibrium"
            if determinate
            else "indeterminate_sunspot_risk",
            "blanchard_kahn_unstable_eigs": unstable_count,
            "forward_looking_vars": 2,
            "taylor_principle_value": round(taylor_lhs, 4),
            "warning": None
            if determinate
            else (
                "Taylor Principle violated (phi_pi + ((1-beta)/kappa)*phi_x <= 1). "
                "Inflation expectations are unanchored (sunspot indeterminacy)."
            ),
        },
        "irf": irf,
        "lucas_critique_note": (
            "Micro-founded rational-expectations model (IS + NKPC + Taylor Rule); "
            "policy-rule coefficients directly determine equilibrium stability."
        ),
    }


def solve_dsa_fiscal(
    initial_debt_gdp: float = 29.8,
    real_interest_rate_pct: float = 3.2,
    real_gdp_growth_pct: float = 4.4,
    primary_balance_gdp: float = -2.1,
    stock_flow_adj_gdp: float = 0.5,
    amortization_rate_pct: float = 12.0,
    horizon_years: int = 10,
    rate_vol_pct: float = 1.1,
    growth_vol_pct: float = 1.8,
    debt_ceiling_pct: float = 50.0,
    iterations: int = 1000,
    seed: int = 42,
) -> dict[str, Any]:
    """Sovereign Debt Sustainability Analysis (IMF SRDSF style) with 1,000-path Monte Carlo,
    Gross Financing Needs (GFN) liquidity risk, and exact (r-g) snowball decomposition.

    Law of motion: d_t = ((1 + r_t) / (1 + g_t)) * d_{t-1} - pb_t + sfa_t
    Gross Financing Needs: GFN_t = (r + amortization_rate) * d_{t-1} - pb_t
    """
    params = {
        "initial_debt_gdp": initial_debt_gdp,
        "real_interest_rate_pct": real_interest_rate_pct,
        "real_gdp_growth_pct": real_gdp_growth_pct,
        "primary_balance_gdp": primary_balance_gdp,
        "stock_flow_adj_gdp": stock_flow_adj_gdp,
        "amortization_rate_pct": amortization_rate_pct,
        "horizon_years": horizon_years,
        "rate_vol_pct": rate_vol_pct,
        "growth_vol_pct": growth_vol_pct,
        "debt_ceiling_pct": debt_ceiling_pct,
        "iterations": iterations,
        "seed": seed,
    }

    r = real_interest_rate_pct / 100.0
    g = real_gdp_growth_pct / 100.0
    amort = amortization_rate_pct / 100.0
    r_minus_g = real_interest_rate_pct - real_gdp_growth_pct
    debt_stabilizing_pb = ((r - g) / max(1.0 + g, 0.2)) * initial_debt_gdp

    # Deterministic baseline path + exact snowball decomposition + GFN liquidity path
    det_path = [initial_debt_gdp]
    decomposition = []
    gfn_path = []
    for y in range(1, horizon_years + 1):
        prev = det_path[-1]
        snowball = ((r - g) / max(1.0 + g, 0.2)) * prev
        pb_contrib = -primary_balance_gdp
        sfa_contrib = stock_flow_adj_gdp
        nxt = max(0.0, prev + snowball + pb_contrib + sfa_contrib)
        det_path.append(nxt)

        interest_bill = max(0.0, r) * prev
        amort_bill = amort * prev
        gfn_y = max(0.0, interest_bill + amort_bill - primary_balance_gdp)
        gfn_path.append(gfn_y)
        decomposition.append(
            {
                "year_offset": y,
                "snowball_rg": round(snowball, 2),
                "primary_deficit": round(pb_contrib, 2),
                "sfa": round(sfa_contrib, 2),
                "gfn_gdp": round(gfn_y, 2),
                "interest_gdp": round(interest_bill, 2),
                "amortization_gdp": round(amort_bill, 2),
            }
        )

    # Vectorized correlated Monte Carlo fan chart (negative corr between growth & spreads)
    rng = np.random.default_rng(seed)
    cov = np.array(
        [
            [(rate_vol_pct / 100.0) ** 2, -0.45 * (rate_vol_pct / 100.0) * (growth_vol_pct / 100.0)],
            [-0.45 * (rate_vol_pct / 100.0) * (growth_vol_pct / 100.0), (growth_vol_pct / 100.0) ** 2],
        ]
    )
    shocks = rng.multivariate_normal([0.0, 0.0], cov, size=(iterations, horizon_years))

    paths = np.zeros((iterations, horizon_years + 1), dtype=float)
    paths[:, 0] = initial_debt_gdp
    for t in range(horizon_years):
        r_t = r + shocks[:, t, 0]
        g_t = np.maximum(-0.15, g + shocks[:, t, 1])
        # Automatic stabilizer: primary balance deteriorates by 0.35 * negative growth shock
        pb_t = primary_balance_gdp + 0.35 * (shocks[:, t, 1] * 100.0)
        paths[:, t + 1] = np.maximum(
            0.0, ((1.0 + r_t) / (1.0 + g_t)) * paths[:, t] - pb_t + stock_flow_adj_gdp
        )

    fan_chart = []
    for y in range(horizon_years + 1):
        col = paths[:, y]
        fan_chart.append(
            {
                "year_offset": y,
                "baseline": round(det_path[y], 2),
                "p10": round(float(np.percentile(col, 10)), 2),
                "p25": round(float(np.percentile(col, 25)), 2),
                "p50": round(float(np.percentile(col, 50)), 2),
                "p75": round(float(np.percentile(col, 75)), 2),
                "p90": round(float(np.percentile(col, 90)), 2),
            }
        )

    breach_prob = float(np.mean(np.max(paths, axis=1) > debt_ceiling_pct) * 100.0)
    stabilize_prob = float(np.mean(paths[:, -1] <= paths[:, -2] + 0.15) * 100.0)
    peak_gfn = max(gfn_path) if gfn_path else 0.0
    avg_gfn = float(np.mean(gfn_path)) if gfn_path else 0.0
    liquidity_tier = "low" if peak_gfn < 10.0 else "moderate" if peak_gfn <= 14.0 else "high"

    # (r - g) sensitivity grid (-2pp to +3pp shift in r - g)
    rg_sensitivity = []
    for shift in [-2.0, -1.0, 0.0, 1.0, 2.0, 3.0]:
        r_s = r + shift / 100.0
        d_s = initial_debt_gdp
        for _ in range(horizon_years):
            d_s = max(
                0.0,
                ((1.0 + r_s) / max(1.0 + g, 0.2)) * d_s - primary_balance_gdp + stock_flow_adj_gdp,
            )
        pb_star_s = ((r_s - g) / max(1.0 + g, 0.2)) * initial_debt_gdp
        rg_sensitivity.append(
            {
                "rg_pct": round(r_minus_g + shift, 2),
                "shift_pp": shift,
                "terminal_debt_gdp": round(d_s, 2),
                "pb_star_gdp": round(pb_star_s, 2),
            }
        )

    return {
        "model": "sovereign_dsa",
        "model_class": "accounting_stochastic",
        "snapshot_hash": _hash_payload("sovereign_dsa", params),
        "params": params,
        "summary": {
            "r_minus_g_pct": round(r_minus_g, 2),
            "debt_stabilizing_primary_balance_gdp": round(debt_stabilizing_pb, 2),
            "terminal_debt_gdp_baseline": round(det_path[-1], 2),
            "terminal_debt_gdp_p90": fan_chart[-1]["p90"],
            "prob_breach_ceiling_pct": round(breach_prob, 1),
            "prob_debt_stabilizes_pct": round(stabilize_prob, 1),
            "peak_gfn_gdp": round(peak_gfn, 2),
            "avg_gfn_gdp": round(avg_gfn, 2),
            "liquidity_risk_tier": liquidity_tier,
            "sustainability_flag": "sustainable"
            if breach_prob < 25.0 and det_path[-1] <= debt_ceiling_pct and peak_gfn <= 14.0
            else "elevated_risk",
        },
        "fan_chart": fan_chart,
        "decomposition": decomposition,
        "rg_sensitivity": rg_sensitivity,
        "lucas_critique_note": (
            "Sovereign debt & GFN liquidity identity (IMF SRDSF style) with correlated (r, g) shocks; "
            "extreme debt ratios can trigger endogenous risk-premium jumps beyond linear shocks."
        ),
    }


def solve_oil_fiscal_swf(
    country: Literal["SAU", "NOR"] = "SAU",
    brent_usd: float = 75.0,
    oil_output_mbpd: float = 9.2,
    fiscal_take_pct: float = 72.0,
    non_oil_revenue_local_bn: float = 515.0,
    total_expenditure_local_bn: float = 1392.0,
    total_gdp_local_bn: float = 5364.0,
    non_oil_gdp_local_bn: float = 3450.0,
    swf_assets_usd_bn: float = 930.0,
    swf_rule_draw_pct: float = 0.0,
    fx_local_per_usd: float = 3.75,
) -> dict[str, Any]:
    """Hydrocarbon revenue, fiscal breakeven oil price, and SWF withdrawal simulator.

    Supports both Saudi Arabia (SAR, 3.75 peg, FY2027 budget baseline) and
    Norway (NOK, floating, GPFG 3% handlingsregelen rule) on one unified kernel.
    """
    params = {
        "country": country,
        "brent_usd": brent_usd,
        "oil_output_mbpd": oil_output_mbpd,
        "fiscal_take_pct": fiscal_take_pct,
        "non_oil_revenue_local_bn": non_oil_revenue_local_bn,
        "total_expenditure_local_bn": total_expenditure_local_bn,
        "total_gdp_local_bn": total_gdp_local_bn,
        "non_oil_gdp_local_bn": non_oil_gdp_local_bn,
        "swf_assets_usd_bn": swf_assets_usd_bn,
        "swf_rule_draw_pct": swf_rule_draw_pct,
        "fx_local_per_usd": fx_local_per_usd,
    }

    # Annual oil revenue in local currency billions:
    # mbpd * 1e6 barrels/day * 365 days / 1e9 = mbpd * 0.365 billion barrels/year
    oil_vol_bn_bbl = oil_output_mbpd * 0.365
    take = fiscal_take_pct / 100.0
    local_per_usd_per_bbl = oil_vol_bn_bbl * take * fx_local_per_usd

    oil_rev_local = brent_usd * local_per_usd_per_bbl
    swf_transfer_local = swf_assets_usd_bn * (swf_rule_draw_pct / 100.0) * fx_local_per_usd
    total_rev_local = non_oil_revenue_local_bn + oil_rev_local + swf_transfer_local
    fiscal_balance_local = total_rev_local - total_expenditure_local_bn

    # Breakeven oil price where total_rev == total_expenditure (excluding discretionary debt)
    gap_to_cover = max(0.0, total_expenditure_local_bn - non_oil_revenue_local_bn - swf_transfer_local)
    breakeven_brent = gap_to_cover / max(local_per_usd_per_bbl, 1e-6)

    non_oil_balance_local = non_oil_revenue_local_bn - total_expenditure_local_bn
    balance_pct_gdp = (fiscal_balance_local / max(total_gdp_local_bn, 1.0)) * 100.0
    non_oil_balance_pct_non_oil_gdp = (
        non_oil_balance_local / max(non_oil_gdp_local_bn, 1.0)
    ) * 100.0

    # Brent price sweep ($45 to $115 in $5 steps)
    sweep = []
    for px in range(45, 120, 5):
        rev = non_oil_revenue_local_bn + px * local_per_usd_per_bbl + swf_transfer_local
        bal = rev - total_expenditure_local_bn
        sweep.append(
            {
                "brent_usd": px,
                "oil_revenue_local_bn": round(px * local_per_usd_per_bbl, 1),
                "fiscal_balance_local_bn": round(bal, 1),
                "fiscal_balance_pct_gdp": round((bal / max(total_gdp_local_bn, 1.0)) * 100.0, 2),
            }
        )

    return {
        "model": "oil_fiscal_swf",
        "model_class": "structural",
        "snapshot_hash": _hash_payload("oil_fiscal_swf", params),
        "params": params,
        "summary": {
            "country": country,
            "oil_revenue_local_bn": round(oil_rev_local, 1),
            "swf_transfer_local_bn": round(swf_transfer_local, 1),
            "total_revenue_local_bn": round(total_rev_local, 1),
            "fiscal_balance_local_bn": round(fiscal_balance_local, 1),
            "fiscal_balance_pct_gdp": round(balance_pct_gdp, 2),
            "non_oil_balance_pct_non_oil_gdp": round(non_oil_balance_pct_non_oil_gdp, 2),
            "fiscal_breakeven_brent_usd": round(breakeven_brent, 2),
            "oil_share_of_revenue_pct": round(
                (oil_rev_local / max(total_rev_local, 1e-6)) * 100.0, 1
            ),
        },
        "brent_sweep": sweep,
        "lucas_critique_note": (
            "Fiscal accounting & resource-revenue sensitivity kernel; assumes constant "
            "short-run production quota and non-oil tax base across the Brent sweep."
        ),
    }


def solve_solow_swan(
    savings_rate: float = 0.28,
    alpha: float = 0.35,
    depreciation: float = 0.06,
    labor_growth: float = 0.018,
    tfp_growth: float = 0.015,
    initial_k_ratio: float = 0.65,
    horizon_years: int = 50,
) -> dict[str, Any]:
    """Solow-Swan neoclassical growth transition & Golden Rule audit."""
    params = {
        "savings_rate": savings_rate,
        "alpha": alpha,
        "depreciation": depreciation,
        "labor_growth": labor_growth,
        "tfp_growth": tfp_growth,
        "initial_k_ratio": initial_k_ratio,
        "horizon_years": horizon_years,
    }

    effective_break_even = depreciation + labor_growth + tfp_growth + labor_growth * tfp_growth
    k_star = (savings_rate / max(effective_break_even, 1e-4)) ** (1.0 / (1.0 - alpha))
    y_star = k_star**alpha
    c_star = (1.0 - savings_rate) * y_star

    # Golden rule savings rate equals capital share alpha
    k_gold = (alpha / max(effective_break_even, 1e-4)) ** (1.0 / (1.0 - alpha))
    c_gold = (1.0 - alpha) * (k_gold**alpha)
    mpk_steady_pct = (alpha * (k_star ** (alpha - 1.0))) * 100.0
    break_even_pct = effective_break_even * 100.0
    conv_speed = (1.0 - alpha) * max(effective_break_even, 1e-4)
    half_life_years = float(np.log(2.0) / conv_speed)

    # Golden Rule consumption hump curve across savings rates 5% -> 70%
    golden_rule_curve = []
    for s_pct in range(5, 72, 3):
        s_val = s_pct / 100.0
        k_s = (s_val / max(effective_break_even, 1e-4)) ** (1.0 / (1.0 - alpha))
        y_s = k_s**alpha
        c_s = (1.0 - s_val) * y_s
        golden_rule_curve.append(
            {
                "savings_rate_pct": s_pct,
                "c_steady_state": round(c_s, 4),
                "y_steady_state": round(y_s, 4),
            }
        )

    k = max(0.05, initial_k_ratio * k_star)
    denom = (1.0 + labor_growth) * (1.0 + tfp_growth)
    path = []
    for t in range(horizon_years + 1):
        y = k**alpha
        c = (1.0 - savings_rate) * y
        path.append(
            {
                "year": t,
                "k_per_eff_worker": round(k, 4),
                "y_per_eff_worker": round(y, 4),
                "c_per_eff_worker": round(c, 4),
            }
        )
        k = (savings_rate * y + (1.0 - depreciation) * k) / denom

    return {
        "model": "solow_swan",
        "model_class": "structural",
        "snapshot_hash": _hash_payload("solow_swan", params),
        "params": params,
        "summary": {
            "k_steady_state": round(k_star, 4),
            "y_steady_state": round(y_star, 4),
            "c_steady_state": round(c_star, 4),
            "golden_rule_savings_rate": round(alpha, 3),
            "c_golden_rule": round(c_gold, 4),
            "mpk_steady_state_pct": round(mpk_steady_pct, 2),
            "break_even_rate_pct": round(break_even_pct, 2),
            "convergence_half_life_years": round(half_life_years, 1),
            "dynamically_inefficient": savings_rate > alpha,
        },
        "trajectory": path,
        "golden_rule_curve": golden_rule_curve,
        "lucas_critique_note": (
            "Exogenous savings and TFP growth model; useful for long-run convergence and "
            "capital deepening diagnostics, not short-run demand shocks."
        ),
    }


# Calibrated 6-sector ISIC Rev.4 technical coefficient matrices A (OECD ICIO style)
_IO_SECTORS = [
    {"code": "B06", "en": "Oil & Gas Extraction", "ar": "استخراج النفط والغاز"},
    {"code": "C19_20", "en": "Refining & Petrochemicals", "ar": "التكرير والبتروكيماويات"},
    {"code": "F", "en": "Construction & Giga-Projects", "ar": "التشييد والمشاريع الكبرى"},
    {"code": "G_I", "en": "Trade, Logistics & Tourism", "ar": "التجارة واللوجستيات والسياحة"},
    {"code": "K_M", "en": "Finance, ICT & Business Services", "ar": "المالية والتقنية والخدمات"},
    {"code": "O_Q", "en": "Public & Social Services", "ar": "الخدمات العامة والاجتماعية"},
]

_COUNTRY_A_MATRICES: dict[str, np.ndarray] = {
    "SAU": np.array(
        [
            [0.08, 0.34, 0.04, 0.03, 0.01, 0.02],
            [0.05, 0.14, 0.12, 0.07, 0.02, 0.03],
            [0.04, 0.05, 0.11, 0.05, 0.04, 0.07],
            [0.03, 0.06, 0.14, 0.12, 0.08, 0.06],
            [0.04, 0.05, 0.09, 0.11, 0.14, 0.08],
            [0.01, 0.02, 0.03, 0.04, 0.05, 0.06],
        ],
        dtype=float,
    ),
    "NOR": np.array(
        [
            [0.06, 0.26, 0.02, 0.02, 0.01, 0.01],
            [0.04, 0.11, 0.08, 0.05, 0.02, 0.02],
            [0.05, 0.04, 0.13, 0.05, 0.04, 0.06],
            [0.04, 0.07, 0.12, 0.13, 0.09, 0.07],
            [0.07, 0.08, 0.11, 0.13, 0.17, 0.10],
            [0.01, 0.02, 0.03, 0.04, 0.06, 0.08],
        ],
        dtype=float,
    ),
    "SWE": np.array(
        [
            [0.02, 0.09, 0.01, 0.01, 0.01, 0.01],
            [0.03, 0.16, 0.09, 0.06, 0.03, 0.03],
            [0.02, 0.05, 0.14, 0.05, 0.05, 0.06],
            [0.03, 0.09, 0.13, 0.14, 0.10, 0.07],
            [0.05, 0.11, 0.12, 0.15, 0.19, 0.11],
            [0.01, 0.02, 0.03, 0.04, 0.06, 0.09],
        ],
        dtype=float,
    ),
}


def solve_leontief_io(
    country: Literal["SAU", "NOR", "SWE"] = "SAU",
    shock_sector_code: str = "F",
    demand_shock_bn: float = 10.0,
) -> dict[str, Any]:
    """Leontief Input-Output multi-sector shock propagation: dx = (I - A)^(-1) * df."""
    params = {
        "country": country,
        "shock_sector_code": shock_sector_code,
        "demand_shock_bn": demand_shock_bn,
    }
    A = _COUNTRY_A_MATRICES[country]
    n = A.shape[0]
    L = np.linalg.inv(np.eye(n) - A)

    codes = [s["code"] for s in _IO_SECTORS]
    if shock_sector_code not in codes:
        raise ValueError(f"Unknown sector code '{shock_sector_code}'. Valid: {codes}")
    idx = codes.index(shock_sector_code)

    df = np.zeros(n, dtype=float)
    df[idx] = demand_shock_bn
    dx = L @ df
    indirect = dx - df

    sector_impacts = []
    for i, sec in enumerate(_IO_SECTORS):
        col_mult = float(np.sum(L[:, i]))
        sector_impacts.append(
            {
                "code": sec["code"],
                "name_en": sec["en"],
                "name_ar": sec["ar"],
                "direct_shock_bn": round(float(df[i]), 3),
                "indirect_spillover_bn": round(float(indirect[i]), 3),
                "total_output_delta_bn": round(float(dx[i]), 3),
                "sector_output_multiplier": round(col_mult, 3),
            }
        )

    total_output = float(np.sum(dx))
    total_multiplier = total_output / demand_shock_bn if abs(demand_shock_bn) > 1e-6 else float(np.sum(L[:, idx]))

    return {
        "model": "leontief_io",
        "model_class": "structural",
        "snapshot_hash": _hash_payload("leontief_io", params),
        "params": params,
        "summary": {
            "country": country,
            "shock_sector_code": shock_sector_code,
            "direct_shock_bn": round(demand_shock_bn, 3),
            "indirect_spillover_total_bn": round(float(np.sum(indirect)), 3),
            "total_output_impact_bn": round(total_output, 3),
            "output_multiplier": round(total_multiplier, 3),
        },
        "sectors": sector_impacts,
        "lucas_critique_note": (
            "Leontief fixed-coefficient Input-Output model (OECD ICIO style); assumes "
            "constant input shares and zero price substitution in the short run."
        ),
    }
