"""Quintal (قنطار) Economics Engine — structural solvers, econometrics & country dossiers."""

from app.economics.dossiers import (
    COUNTRY_DOSSIERS,
    compare_dossiers,
    reconcile_fiscal_table,
)
from app.economics.econometrics import (
    check_stationarity,
    hamilton_filter,
    run_var_irf,
)
from app.economics.solvers import (
    solve_dsa_fiscal,
    solve_leontief_io,
    solve_mundell_fleming,
    solve_new_keynesian_3eq,
    solve_oil_fiscal_swf,
    solve_solow_swan,
)

__all__ = [
    "COUNTRY_DOSSIERS",
    "compare_dossiers",
    "reconcile_fiscal_table",
    "check_stationarity",
    "hamilton_filter",
    "run_var_irf",
    "solve_mundell_fleming",
    "solve_new_keynesian_3eq",
    "solve_dsa_fiscal",
    "solve_oil_fiscal_swf",
    "solve_solow_swan",
    "solve_leontief_io",
]
