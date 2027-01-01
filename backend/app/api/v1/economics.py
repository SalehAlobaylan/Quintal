"""FastAPI endpoints for the Quintal Economics Engine (/api/v1/economics/*)."""

from __future__ import annotations

from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.economics import (
    approve_and_persist_observations,
    check_stationarity,
    compare_dossiers,
    hamilton_filter,
    ingest_pdf_report,
    list_stored_reports,
    reconcile_fiscal_table,
    run_var_irf,
    solve_dsa_fiscal,
    solve_leontief_io,
    solve_mundell_fleming,
    solve_new_keynesian_3eq,
    solve_oil_fiscal_swf,
    solve_solow_swan,
)

router = APIRouter(prefix="/api/v1/economics", tags=["economics-lab"])


class MundellFlemingRequest(BaseModel):
    regime: Literal["pegged", "floating"] = "pegged"
    fiscal_shock_pct_gdp: float = Field(default=2.0, ge=-10.0, le=10.0)
    monetary_shock_bps: float = Field(default=0.0, ge=-500.0, le=500.0)
    foreign_rate_shock_bps: float = Field(default=50.0, ge=-500.0, le=500.0)
    mpc: float = Field(default=0.65, ge=0.2, le=0.95)
    tax_rate: float = Field(default=0.15, ge=0.0, le=0.6)
    import_propensity: float = Field(default=0.22, ge=0.02, le=0.6)
    investment_rate_sens: float = Field(default=0.35, ge=0.05, le=1.5)
    nx_fx_elasticity: float = Field(default=0.45, ge=0.05, le=1.5)
    capital_mobility: float = Field(default=0.90, ge=0.1, le=1.0)


class NewKeynesianRequest(BaseModel):
    beta: float = Field(default=0.99, ge=0.9, le=0.999)
    sigma: float = Field(default=1.0, ge=0.2, le=5.0)
    kappa: float = Field(default=0.17, ge=0.02, le=1.0)
    phi_pi: float = Field(default=1.5, ge=0.1, le=4.0)
    phi_x: float = Field(default=0.25, ge=0.0, le=2.0)
    rho_shock: float = Field(default=0.75, ge=0.0, le=0.95)
    shock_type: Literal["cost_push", "demand", "monetary"] = "cost_push"
    shock_size_pct: float = Field(default=1.0, ge=-5.0, le=5.0)
    horizon: int = Field(default=24, ge=8, le=48)


class DsaRequest(BaseModel):
    initial_debt_gdp: float = Field(default=29.8, ge=0.0, le=250.0)
    real_interest_rate_pct: float = Field(default=3.2, ge=-5.0, le=15.0)
    real_gdp_growth_pct: float = Field(default=4.4, ge=-10.0, le=15.0)
    primary_balance_gdp: float = Field(default=-2.1, ge=-20.0, le=20.0)
    stock_flow_adj_gdp: float = Field(default=0.5, ge=-10.0, le=10.0)
    amortization_rate_pct: float = Field(default=12.0, ge=2.0, le=40.0)
    horizon_years: int = Field(default=10, ge=3, le=25)
    rate_vol_pct: float = Field(default=1.1, ge=0.1, le=5.0)
    growth_vol_pct: float = Field(default=1.8, ge=0.1, le=8.0)
    debt_ceiling_pct: float = Field(default=50.0, ge=10.0, le=200.0)
    iterations: int = Field(default=1000, ge=100, le=3000)
    seed: int = Field(default=42, ge=0)


class OilFiscalRequest(BaseModel):
    country: Literal["SAU", "NOR"] = "SAU"
    brent_usd: float = Field(default=75.0, ge=25.0, le=180.0)
    oil_output_mbpd: float = Field(default=9.2, ge=0.2, le=15.0)
    fiscal_take_pct: float = Field(default=72.0, ge=10.0, le=95.0)
    non_oil_revenue_local_bn: float = Field(default=515.0, ge=0.0)
    total_expenditure_local_bn: float = Field(default=1392.0, gt=0.0)
    total_gdp_local_bn: float = Field(default=5364.0, gt=0.0)
    non_oil_gdp_local_bn: float = Field(default=3450.0, gt=0.0)
    swf_assets_usd_bn: float = Field(default=930.0, ge=0.0)
    swf_rule_draw_pct: float = Field(default=0.0, ge=0.0, le=10.0)
    fx_local_per_usd: float = Field(default=3.75, gt=0.0)


class SolowRequest(BaseModel):
    savings_rate: float = Field(default=0.28, ge=0.05, le=0.75)
    alpha: float = Field(default=0.35, ge=0.15, le=0.65)
    depreciation: float = Field(default=0.06, ge=0.01, le=0.25)
    labor_growth: float = Field(default=0.018, ge=-0.02, le=0.08)
    tfp_growth: float = Field(default=0.015, ge=0.0, le=0.08)
    initial_k_ratio: float = Field(default=0.65, ge=0.1, le=2.0)
    horizon_years: int = Field(default=50, ge=10, le=100)


class LeontiefRequest(BaseModel):
    country: Literal["SAU", "NOR", "SWE"] = "SAU"
    shock_sector_code: str = "F"
    demand_shock_bn: float = Field(default=10.0, ge=-500.0, le=500.0)


class StationarityRequest(BaseModel):
    values: list[float]
    alpha: float = Field(default=0.05, ge=0.01, le=0.1)


class HamiltonRequest(BaseModel):
    values: list[float]
    h: int = Field(default=8, ge=1, le=24)
    p: int = Field(default=4, ge=1, le=12)


class VarIrfRequest(BaseModel):
    series_map: dict[str, list[float]]
    maxlags: int = Field(default=2, ge=1, le=8)
    horizon: int = Field(default=12, ge=4, le=36)
    ordering: list[str] | None = None


class ReconcileReportRequest(BaseModel):
    country_iso3: str = "SAU"
    title: str
    fiscal_year_label: str = "FY2027"
    oil_revenue: float
    non_oil_revenue: float
    total_revenue: float
    total_expenditure: float
    reported_fiscal_balance: float
    tolerance_pct: float = Field(default=0.5, ge=0.01, le=5.0)


class ApproveReportRequest(BaseModel):
    doc_id: str | None = None
    country_iso3: str = "SAU"
    title: str
    fiscal_year_label: str = "FY2027"
    oil_revenue: float
    non_oil_revenue: float
    total_revenue: float
    total_expenditure: float
    reported_fiscal_balance: float
    tolerance_pct: float = Field(default=0.5, ge=0.01, le=5.0)
    source_page_map: dict[str, int] | None = None


@router.get("/dossiers")
async def get_country_dossiers(
    countries: str | None = Query(default=None, description="Comma-separated ISO3 codes e.g. SAU,NOR,SWE,EUR"),
    unit_mode: Literal["pct_gdp", "per_capita_usd", "nominal_usd", "ppp_usd"] = Query(default="pct_gdp"),
) -> dict:
    country_list = [c.strip() for c in countries.split(",") if c.strip()] if countries else None
    return compare_dossiers(countries=country_list, unit_mode=unit_mode)


@router.post("/simulate/mundell-fleming")
async def sim_mundell_fleming(payload: MundellFlemingRequest) -> dict:
    return solve_mundell_fleming(**payload.model_dump())


@router.post("/simulate/new-keynesian")
async def sim_new_keynesian(payload: NewKeynesianRequest) -> dict:
    return solve_new_keynesian_3eq(**payload.model_dump())


@router.post("/simulate/dsa")
async def sim_dsa(payload: DsaRequest) -> dict:
    return solve_dsa_fiscal(**payload.model_dump())


@router.post("/simulate/oil-fiscal")
async def sim_oil_fiscal(payload: OilFiscalRequest) -> dict:
    return solve_oil_fiscal_swf(**payload.model_dump())


@router.post("/simulate/solow")
async def sim_solow(payload: SolowRequest) -> dict:
    return solve_solow_swan(**payload.model_dump())


@router.post("/simulate/leontief")
async def sim_leontief(payload: LeontiefRequest) -> dict:
    try:
        return solve_leontief_io(**payload.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/econometrics/stationarity")
async def econ_stationarity(payload: StationarityRequest) -> dict:
    try:
        return check_stationarity(payload.values, alpha=payload.alpha)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/econometrics/hamilton")
async def econ_hamilton(payload: HamiltonRequest) -> dict:
    try:
        return hamilton_filter(payload.values, h=payload.h, p=payload.p)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/econometrics/var-irf")
async def econ_var_irf(payload: VarIrfRequest) -> dict:
    try:
        return run_var_irf(
            series_map=payload.series_map,
            maxlags=payload.maxlags,
            horizon=payload.horizon,
            ordering=payload.ordering,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/reports/reconcile")
async def econ_reconcile_report(payload: ReconcileReportRequest) -> dict:
    return reconcile_fiscal_table(**payload.model_dump())


@router.get("/reports")
async def econ_list_reports(
    country_iso3: str | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> dict:
    reports = await list_stored_reports(db, country_iso3=country_iso3)
    return {"count": len(reports), "reports": reports}


@router.post("/reports/upload")
async def econ_upload_report(
    file: UploadFile = File(...),
    country_iso3: str = Form(default="SAU"),
    publisher: str = Form(default="MOF_SA"),
    title_en: str | None = Form(default=None),
    title_ar: str | None = Form(default=None),
    fiscal_year_label: str = Form(default="FY2027"),
    publication_date: str | None = Form(default=None),
    db: AsyncSession = Depends(get_db),
) -> dict:
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="PDF file exceeds 25 MB limit.")

    parsed_pub_date: date | None = None
    if publication_date:
        try:
            parsed_pub_date = date.fromisoformat(publication_date)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid publication_date (use YYYY-MM-DD).") from exc

    return await ingest_pdf_report(
        db,
        raw_bytes=raw_bytes,
        filename=file.filename or "report.pdf",
        country_iso3=country_iso3,
        publisher=publisher,
        title_en=title_en,
        title_ar=title_ar,
        fiscal_year_label=fiscal_year_label,
        publication_date=parsed_pub_date,
    )


@router.post("/reports/approve")
async def econ_approve_report(
    payload: ApproveReportRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    result = await approve_and_persist_observations(db, **payload.model_dump())
    if not result["approved"]:
        raise HTTPException(status_code=422, detail=result)
    return result
