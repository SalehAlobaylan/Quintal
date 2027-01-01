# Quintal (قنطار) — Economics Engine & Research Infrastructure Plan

> **Focus:** Deep, sensitive, reproducible **economic data infrastructure, report-as-asset ingestion, and quantitative economic simulation & econometrics** inside Quintal (`FastAPI + PostgreSQL 16 + Python 3`), anchored on live Saudi, Nordic, European, and global economic reality.

---

## 1. Core Design Principle: Substance Over Shell

The goal is **not** cosmetic UI reorganization — it is building a **serious, mathematically sensitive economic laboratory** where researchers can:
1. **Treat entire national economies and official economic reports (PDFs, budgets, IMF Article IVs, central bank bulletins) as structured, versioned, `SHA-256`-verified assets** inside PostgreSQL.
2. **Test, break, and build economic theories and policy hypotheses** with real numerical solvers (from sub-20ms structural policy models to multi-sector Leontief shock propagation and empirical VAR/SVAR/causal inference).
3. **Preserve economic sensitivity and scientific rigor** — distinguishing `Nominal` vs. `PPP` vs. `% of GDP`, `Total GDP` vs. `Non-Oil / Mainland GDP`, `Budget` vs. `Estimate` vs. `Actual`, and `valid_period` vs. `vintage_date` (zero look-ahead bias, zero silent unit corruption).

---

## 2. Layer 1 — Bitemporal Economic Data & Report-as-Asset Core (`PostgreSQL`)

### A. Core Schema (`backend/app/models/economics.py`)
1. **`country_profiles`**: `iso3` (`SAU`, `NOR`, `SWE`, `DNK`, `FIN`, `DEU`, `USA`, `EMU`), currency, exchange-rate regime (`pegged_usd`, `floating`, `erm2`, `currency_union`), fiscal year calendar, hydrocarbon/resource flag, SWF structure (`PIF`, `GPFG`, etc.).
2. **`economic_documents`** (Official Reports as Immutable Assets):
   - `doc_id` (UUID PK), `sha256_hash` (UNIQUE), `country_iso3`, `publisher` (`IMF`, `SAMA`, `GASTAT`, `MOF_SA`, `NO_FIN`, `NBIM`, `SCB`, `ECB`, `OECD`), `doc_type` (`article_iv`, `budget_statement`, `quarterly_fiscal`, `annual_report`, `economic_survey`), `publication_date`, `fiscal_year_label` (`FY2027`, `1447-1448H`), `language`, `source_url`, `local_blob_path`, `superseded_by_doc_id`.
3. **`macro_observations`** (Bitemporal Point-in-Time Store):
   - `series_id`, `country_iso3`, `period_start`, `period_end`, `frequency` (`D|W|M|Q|A`), `value_numeric` (`NUMERIC` — never float), `unit_code` (`SAR_BN`, `NOK_BN`, `SEK_BN`, `EUR_BN`, `USD_BN_NOMINAL`, `USD_PPP`, `PCT_GDP`, `PCT_YOY`, `BPS`), `gdp_scope` (`total`, `non_oil`, `mainland`), `adjustment_flag` (`SA|NSA|WDA`), `obs_status` (`actual`, `preliminary`, `estimate`, `budget`, `forecast`), `vintage_date`, `source_doc_id` (nullable FK), `source_page_no`, `source_bbox` (`JSONB`).
4. **`report_tables`**: Extracted normalized `JSONB` tables linked to `doc_id`, `page_no`, `bbox`, `extraction_engine` (`docling|pdfplumber`), `confidence_score`, `reconciliation_passed` (`BOOLEAN`), `human_verified` (`BOOLEAN`).
5. **`macro_assumptions`**: Extracted baseline macro/fiscal assumptions per report (`oil_price_breakeven_usd`, `real_gdp_growth_pct`, `non_oil_gdp_growth_pct`, `swf_withdrawal_pct`, `inflation_pct`, `spending_ceiling_local`).
6. **`policy_events`**: Dated structural & policy shocks (e.g., Saudi VAT `5% → 15%` July 2020, Norway 3% *handlingsregelen* rule, Riksbank `2023-11-27` unit break, OPEC+ quota shifts) usable directly as event markers and causal treatment dates.

### B. Official Data Ingestion Adapters (`backend/app/data/econ_providers/`)
- **Unified Global Core:**
  - `DBnomics` (`api.db.nomics.world/v22/`) — unified open gateway across IMF, WB, OECD, Eurostat, ECB, BIS, SCB with daily vintage archiving.
  - `IMF DataMapper v2` & `SDMX 3.0` (`api.imf.org/external/sdmx/3.0`) — WEO baselines, Non-Oil Fiscal Balance, Current Account, Debt/GDP (snapshot semi-annual April/October vintages).
  - `FRED / ALFRED` (`api.stlouisfed.org/fred/`) — point-in-time vintage history (`realtime_start`, `realtime_end`, `vintagedates`).
  - `World Bank API v2` (`api.worldbank.org/v2/`) — always pass `scale=n` and separate `obs_status=F` forecasts.
  - `BIS SDMX` (`stats.bis.org/api/v1`) — comparable Policy Rates, REER/NEER, Credit-to-GDP gaps across Saudi Arabia, Nordics, and Europe.
  - `UN Comtrade` (`comtradeapi.un.org`) — HS6 bilateral oil vs. non-oil trade decomposition (`1 call/sec` queued worker).
- **Country-Specific Primary Sources:**
  - **Saudi Arabia:** `GASTAT` (`dp.stats.gov.sa` REST API), `SAMA` (Monthly Statistical Bulletins & Annual Reports), `MoF` (Quarterly Budget Performance & Annual Budget Statements — strictly separating `2027B` vs `2026E` vs `2025A`), `open.data.gov.sa`.
  - **Nordics:** `SSB` Norway `PxWebApi v2` (`Mainland GDP`, `CPI-ATE`; never poll `05:00–08:15` Oslo window), `Norges Bank SDMX`, `SCB` Sweden `PxWebApi v2`, `Riksbank SWEA` (server-side proxy; handle `2023-11-27` FX unit break), `StatBank` Denmark, `StatFin` Finland.
  - **Europe:** `Eurostat` (`JSON-stat 2.0 / SDMX 3.0`), `ECB SDMX 2.1`, `OECD SDMX` (batch countries per key to stay under `60 downloads/hour`).

### C. Local PDF Report-to-Asset Extraction Pipeline (`backend/app/services/report_ingest.py`)
1. Hash uploaded/fetched PDF with `SHA-256`; deduplicate against `economic_documents`.
2. Extract layout, multi-level tables, and exact `page_no + bbox` provenance locally via **`IBM Docling`** (`TableFormer` ~97.9% table accuracy) with deterministic **`pdfplumber`** templates for recurring MoF/SAMA bulletins.
3. Run **Automatic Arithmetic Reconciliation Checks** (`oil_revenue + non_oil_revenue == total_revenue`, `total_revenue - total_expenditure == fiscal_balance`, `sum(subsectors) == total_gdp`; flag `> 0.5%` discrepancy) before promoting rows to `macro_observations` or `macro_assumptions`.

---

## 3. Layer 2 — Sensitive Economic Simulation & Modeling Engine (`backend/app/economics/`)

Zero MATLAB/Stata licenses; zero `GPL-3.0` copyleft dependencies (exclude `gEconpy`).

### A. Real-Time Structural & Policy Solvers (`NumPy + SciPy`, `< 20 ms`)
1. **Mundell-Fleming Open Economy (`mundell_fleming.py`)**:
   - Explicitly models regime sensitivity: **Fixed Peg (`SAR-USD 3.75`)** where domestic rates track the Fed + sovereign spread and fiscal policy (`G`) carries full leverage vs. **Floating (`NOK/SEK`)** where monetary policy is independent and fiscal expansion appreciates FX and crowds out net exports (`NX`).
2. **New Keynesian 3-Equation Model (`new_keynesian.py`)**:
   - Dynamic IS + NK Phillips Curve + Taylor Rule solved via `scipy.linalg.ordqz`.
   - Enforces live **Blanchard-Kahn Determinacy Check** — flags indeterminacy immediately when parameter choices violate the Taylor Principle ($\phi_\pi + \frac{1-\beta}{\kappa}\phi_x \le 1$).
3. **Fiscal Multiplier & Sovereign Debt Sustainability Analysis (`dsa.py`)**:
   - Law of motion $d_t = \frac{1+r_t}{1+g_t}d_{t-1} - pb_t + sfa_t$, debt-stabilizing primary balance $pb^*$, endogenous slack-dependent fiscal multiplier, and 1,000-path correlated Monte Carlo fan charts (~10 ms vectorized).
4. **Hydrocarbon / Oil Revenue & Fiscal Breakeven Simulator (`oil_fiscal.py`)**:
   - Parameterizes Brent price, production quota, fiscal take, non-oil revenue growth, SWF withdrawal rule (e.g., Norway 3% *handlingsregelen* vs. Saudi net fiscal drawdown/borrowing), and spending ceiling → computes fiscal breakeven oil price $P^{BE}$, deficit (% GDP), and reserve/debt trajectory.
5. **Solow-Swan Growth (`solow.py`) & IS-LM / AS-AD with ZLB (`islm_asad.py`)**:
   - Steady-state capital $k^*$, Golden Rule ($s_{GR}=\alpha$), demographic/TFP transition paths, and liquidity-trap ($r \ge 0$) dynamics.

### B. Sector Shock Propagation (`leontief_io.py`)
- Uses **OECD ICIO 2025** tables (95 economies including **`SAU`** and Nordics, 1995–2022, ISIC Rev.4 sectors: `B06` crude/gas, `C19` refining, `C20` chemicals, `D` utilities, `F` construction).
- Offline `pymrio` job precomputes technical coefficients $A$ and Leontief inverse $L = (I - A)^{-1}$; runtime shock propagation $\Delta x = L \cdot \Delta f$ executes in **`< 2 ms`** to trace how a demand or supply shock in energy/construction ripples across every domestic and trade-linked sector.

### C. Empirical Econometrics & Causal Policy Evaluation (`econometrics/`)
- **Time-Series & Macro (`statsmodels`):** `VAR`, `SVAR` (explicit user-selected identification — never silent Cholesky ordering), `VECM` (Johansen cointegration), `IRF`, `FEVD`, `Granger`, `hpfilter`, custom `Hamilton (2018)` OLS detrending, and **`DynamicFactorMQ`** for mixed-frequency (monthly CPI + quarterly GDP) nowcasting without interpolation distortion.
- **Local Projections (`localprojections`):** Jordà (2005) IRFs + state-dependent threshold LPs (high-oil vs. low-oil or boom vs. bust regimes).
- **Cross-Country Panels (`linearmodels`):** `PanelOLS` (two-way FE/RE), `IV2SLS / IVGMM` with weak-instrument diagnostics.
- **Causal Natural Experiments:** `CausalPy` (OLS + PyMC Bayesian), `pysyncon` (Canonical/Robust/Augmented Synthetic Control + placebo tests), `DoWhy` (Causal DAGs + refutation checks), `pyfixest` (`did2s / lpdid`) — ready to test real policy events like Saudi VAT `5% → 15%` (July 2020), Vision 2030 labor reforms, or Nordic carbon taxes.
- **Advanced Async Engines:** `Mesa` (Apache-2.0 Agent-Based Macro) and `sequence-jacobian` (MIT HANK/RBC with cached Jacobians).

### D. Mandatory Economic Rigor Guardrails (Enforced in Engine)
- Automatic **ADF / KPSS stationarity checks** before running OLS/VAR (blocks/warns on spurious regressions in levels).
- Explicit **Lucas Critique classification** (`reduced_form` vs. `structural`) on every simulation output.
- Strict **Unit & Scope enforcement** (`Nominal` vs. `PPP` vs. `% GDP` vs. `Per Capita`; `Total` vs. `Non-Oil` vs. `Mainland GDP`) — refuses to aggregate or compare mismatched bases silently.
- **`vintage_date` enforcement** on backtests/replays to prevent macro revision look-ahead bias.

---

## 4. Concrete Engineering Build Sequence (Engine-First)

1. **Step 1 — Economic Core & Real Solvers (`backend/app/economics/` + `/api/v1/economics/*`)**:
   - Build and unit-test (`pytest`) the pure-Python/NumPy/SciPy solvers: `mundell_fleming`, `new_keynesian` (with Blanchard-Kahn check), `dsa` (with Monte Carlo fan chart), `oil_fiscal`, and `solow`.
   - Expose deterministic, `SHA-256`-hashed simulation endpoints in FastAPI + wire `quintal-mcp` tools (`econ_simulate`, `econ_compare_countries`).
2. **Step 2 — Bitemporal PostgreSQL Schema & Live Country Dossier Ingestion**:
   - Alembic migration for `country_profiles`, `economic_documents`, `macro_observations`, `report_tables`, `macro_assumptions`, `policy_events`.
   - Implement live ingestion adapters (`DBnomics`, `IMF DataMapper`, `World Bank v2`, `FRED/ALFRED`, `SSB Norway`, `SCB Sweden`) + seed verified comparative dossiers (`SAU`, `NOR`, `SWE`, `EMU`).
3. **Step 3 — PDF Report-as-Asset Pipeline, Empirical Econometrics & Leontief IO**:
   - Build PDF ingestion & arithmetic reconciliation pipeline (`Docling` / `pdfplumber` → `economic_documents` + `report_tables` + `macro_assumptions`).
   - Add empirical `VAR/SVAR/IRF`, `Local Projections`, `DynamicFactorMQ`, `CausalPy/pysyncon` natural-experiment runners, and precomputed `OECD ICIO` Leontief sector shock propagation.
4. **Step 4 — Interactive Research Workbench Views**:
   - Surface the live backend engines cleanly inside Quintal's existing workbench so researchers can run models, upload/verify reports, inspect equations/diagnostics, and export deterministic briefs (`PDF / LaTeX / Markdown / CSV`).
