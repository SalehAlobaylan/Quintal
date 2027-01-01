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
from app.economics.pdf_ingest import (
    approve_and_persist_observations,
    extract_fiscal_figures,
    extract_pdf_pages,
    ingest_pdf_report,
    list_stored_reports,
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
    "approve_and_persist_observations",
    "extract_fiscal_figures",
    "extract_pdf_pages",
    "ingest_pdf_report",
    "list_stored_reports",
    "solve_mundell_fleming",
    "solve_new_keynesian_3eq",
    "solve_dsa_fiscal",
    "solve_oil_fiscal_swf",
    "solve_solow_swan",
    "solve_leontief_io",
]
