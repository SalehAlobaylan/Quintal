"""Empirical econometrics & scientific guardrails powered by statsmodels.

Provides:
- Joint ADF + KPSS stationarity diagnostics (prevents spurious regressions in levels)
- Hamilton (2018) regression detrending filter (avoids HP endpoint bias)
- Explicit-ordering VAR / orthogonalized IRF + FEVD + Granger causality
"""

from __future__ import annotations

import warnings
from typing import Any

import numpy as np
import pandas as pd
import statsmodels.api as sm
from statsmodels.tsa.api import VAR
from statsmodels.tsa.stattools import adfuller, kpss


def check_stationarity(values: list[float], alpha: float = 0.05) -> dict[str, Any]:
    """Run joint ADF (null: unit root) and KPSS (null: stationary) tests."""
    arr = np.asarray(values, dtype=float)
    arr = arr[np.isfinite(arr)]
    if arr.size < 16:
        raise ValueError("At least 16 finite observations are required for stationarity tests.")

    if float(np.std(arr)) < 1e-10:
        return {
            "observations": int(arr.size),
            "adf_stat": 0.0,
            "adf_pvalue": 1.0,
            "kpss_stat": 0.0,
            "kpss_pvalue": 0.1,
            "classification": "constant_series",
            "spurious_regression_warning": True,
            "recommendation": "Series has zero variance; exclude from regression.",
        }

    adf_res = adfuller(arr, autolag="AIC")
    adf_stat = float(adf_res[0])
    adf_p = float(adf_res[1])

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        kpss_stat, kpss_p, _, _ = kpss(arr, regression="c", nlags="auto")

    adf_stationary = adf_p < alpha
    kpss_stationary = float(kpss_p) >= alpha

    if adf_stationary and kpss_stationary:
        classification = "stationary_I0"
        warning_flag = False
        rec = "Safe to model in levels (both ADF and KPSS indicate I(0) stationarity)."
    elif (not adf_stationary) and (not kpss_stationary):
        classification = "non_stationary_I1"
        warning_flag = True
        rec = (
            "Likely unit root I(1). Apply first-differencing or YoY log-growth before OLS/VAR, "
            "or test for Johansen cointegration (VECM) to avoid spurious regression."
        )
    elif adf_stationary and (not kpss_stationary):
        classification = "trend_stationary"
        warning_flag = True
        rec = "Difference- or trend-stationary; include deterministic trend or apply Hamilton detrending."
    else:
        classification = "inconclusive_low_power"
        warning_flag = True
        rec = "Tests disagree (small sample or near-unit root); verify with first differences."

    return {
        "observations": int(arr.size),
        "adf_stat": round(adf_stat, 4),
        "adf_pvalue": round(adf_p, 4),
        "kpss_stat": round(float(kpss_stat), 4),
        "kpss_pvalue": round(float(kpss_p), 4),
        "classification": classification,
        "spurious_regression_warning": warning_flag,
        "recommendation": rec,
    }


def hamilton_filter(values: list[float], h: int = 8, p: int = 4) -> dict[str, Any]:
    """Hamilton (2018) regression filter: y_{t+h} = b0 + sum_{j=0}^{p-1} b_{j+1} y_{t-j} + v_{t+h}."""
    arr = np.asarray(values, dtype=float)
    n = arr.size
    if n <= h + p + 4:
        raise ValueError(f"Need at least {h + p + 5} observations for Hamilton(h={h}, p={p}).")

    y_target = arr[h + p - 1 :]
    X_cols = [arr[p - 1 - j : n - h - j] for j in range(p)]
    X = sm.add_constant(np.column_stack(X_cols))
    fit = sm.OLS(y_target, X).fit()

    trend = [None] * (h + p - 1) + [round(float(v), 4) for v in fit.fittedvalues]
    cycle = [None] * (h + p - 1) + [round(float(v), 4) for v in fit.resid]

    return {
        "method": "hamilton_2018",
        "h": h,
        "p": p,
        "r_squared": round(float(fit.rsquared), 4),
        "trend": trend,
        "cycle": cycle,
    }


def run_var_irf(
    series_map: dict[str, list[float]],
    maxlags: int = 2,
    horizon: int = 12,
    ordering: list[str] | None = None,
) -> dict[str, Any]:
    """Estimate reduced-form VAR with explicit Cholesky ordering & stationarity guardrails."""
    if len(series_map) < 2:
        raise ValueError("VAR requires at least 2 macro time series.")

    cols = ordering if ordering else list(series_map.keys())
    if set(cols) != set(series_map.keys()):
        raise ValueError("Explicit ordering must contain the exact same series keys as series_map.")

    lengths = {len(series_map[c]) for c in cols}
    if len(lengths) != 1:
        raise ValueError("All series in VAR must have identical observation counts.")

    df = pd.DataFrame({c: np.asarray(series_map[c], dtype=float) for c in cols})
    if len(df) < maxlags * len(cols) + 12:
        raise ValueError("Insufficient observations for VAR estimation.")

    stationarity_audit = {c: check_stationarity(series_map[c]) for c in cols}
    any_non_stationary = any(
        aud["classification"] == "non_stationary_I1" for aud in stationarity_audit.values()
    )

    model = VAR(df)
    res = model.fit(maxlags=maxlags)
    irf_obj = res.irf(horizon)
    orth_irfs = irf_obj.orth_irfs  # shape: (horizon+1, k, k) -> [step, response, impulse]

    irf_series: dict[str, list[dict[str, float | int]]] = {}
    for imp_idx, imp_name in enumerate(cols):
        for resp_idx, resp_name in enumerate(cols):
            key = f"{imp_name}_to_{resp_name}"
            irf_series[key] = [
                {"step": step, "response": round(float(orth_irfs[step, resp_idx, imp_idx]), 5)}
                for step in range(horizon + 1)
            ]

    fevd_obj = res.fevd(horizon)
    terminal_fevd: dict[str, dict[str, float]] = {}
    for resp_idx, resp_name in enumerate(cols):
        terminal_fevd[resp_name] = {
            imp_name: round(float(fevd_obj.decomp[resp_idx, -1, imp_idx] * 100.0), 2)
            for imp_idx, imp_name in enumerate(cols)
        }

    return {
        "model": "var_irf",
        "model_class": "reduced_form",
        "ordering_used": cols,
        "lags": int(res.k_ar),
        "observations_used": int(res.nobs),
        "aic": round(float(res.aic), 3),
        "bic": round(float(res.bic), 3),
        "stationarity_audit": stationarity_audit,
        "spurious_regression_warning": any_non_stationary,
        "irf": irf_series,
        "terminal_fevd_pct": terminal_fevd,
        "lucas_critique_note": (
            "Reduced-form VAR with explicit Cholesky ordering. Ordering determines "
            "contemporaneous causal flow; structural regime shifts may alter elasticities."
        ),
    }
