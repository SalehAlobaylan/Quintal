# Quintal (قنطار) — Economics Research Lab Blueprint (50/50 Dual-Pillar Architecture)

> **Status:** Architectural Master Plan (Verified 2027-01-01)  
> **Vision:** Elevate **Economics** from a secondary tab into a co-equal **50% Research & Simulation Pillar** alongside **Financial Markets (50%)**, united by a **Shared Bridge** (`Macro ↔ Markets` transmission, `SHA-256` content-addressed provenance, unified Policy & Investment Brief exporter, and `quintal-mcp` agent tools).  
> **Stack Constraints:** Local-first Python 3 (`FastAPI`, `SQLAlchemy 2.0`, `PostgreSQL 16`, `NumPy/SciPy/statsmodels`), React 18 + TypeScript + Tailwind CSS v3, zero paid MATLAB/Stata licenses, zero GPL-3.0 copyleft lock-in, native Arabic RTL & English LTR.

---

## 1. Strategic Whitespace & Competitive Positioning

Existing platforms force economists and researchers to choose between fragmented silos:
- **Policy simulators** (`En-ROADS`, `PolicyEngine`, `Atlanta Fed Taylor Rule / GDPNow`) are either single-domain (climate, US/UK tax) or single-country.
- **Institutional macro terminals** (`Macrobond`, `Trading Economics`) are expensive, closed, and opaque (black-box forecasts).
- **Pedagogical resources** (`CORE Econ`, `Our World in Data`) excel at clarity but cannot execute live custom models, version official PDF reports, or transmit shocks into capital markets.
- **Developer SDKs** (`OpenBB`) lack a calm, bilingual Arabic/English visual research workbench.

**Quintal's Defensible Wedge:** The first **local-first, bilingual (Arabic RTL / English LTR), open-methodology dual workbench** uniting:
1. **National Economies & Official Reports as First-Class Assets** (`SHA-256` hashed PDFs + bitemporal `vintage_date` time series in PostgreSQL).
2. **Transparent Real-Time Theory & Policy Simulators** tailored to both **resource/pegged economies** (Saudi Arabia / GCC: SAR-USD peg, oil-fiscal breakeven, Vision 2030 Non-Oil GDP, PIF dual mandate) and **floating welfare/diversified economies** (Norway GPFG 3% rule & Mainland GDP, Sweden, Denmark, Finland, Eurozone).
3. **Empirical Econometrics, Causal Policy Evaluation & Sector Input-Output Propagation** (`statsmodels`, `linearmodels`, `localprojections`, `CausalPy`, `pysyncon`, `pyfixest`, `OECD ICIO / pymrio`).
4. **Direct Macro-to-Markets Transmission (`MacroShockVector`)** bridging economic shocks into TASI and global equity strategy testing.

---

## 2. 50/50 Dual-Pillar UX Architecture (Zero Header Bloat)

Preserve Quintal's calm **3-pill top navigation** (`DESIGN.md v2.0`) — no 15-tab terminal sprawl:

| Top Navigation Pill | Weight | Core Scope |
| :--- | :---: | :--- |
| **1. مختبر الأسواق (`Markets Lab`)** | **50%** | TASI & global equities, `DSL / Python` strategy studio, `AST VERIFIED`, live equity/drawdown, `Beeswarm / MST / RRG`, robustness & stress testing. |
| **2. مختبر الاقتصاد (`Economics Lab`)** | **50%** | **Identical visual grammar:** Country Dossier / Model selector pills → Dark Obsidian KPI strip (`SHA-256` + `Vintage Date` + mandatory Unit/Scope selector) → Inline plain-language explainer → 4 analytical lenses → Right-hand live Policy/Theory Slider & Equation bay (`Formula / Python`). |
| **3. الجسر والتقارير (`Bridge & Briefs`)** | **Shared** | `MacroShockVector` transmission into Markets Lab, cross-domain side-by-side comparison tray (Country scenarios + Market backtests), and 4-format deterministic exporter (`PDF / LaTeX / Markdown / CSV`). |

**Utility Cluster (Unchanged):** `التعلم ▾` (expanded to **8 Quant + 8 Economics Theory/Policy modules** + Live Explain Mode switch + Interactive 5-Station Guide) + grouped `[⌘K | MCP | EN]`.

---

## 3. Official Macro Data APIs & Ingestion Strategy

### Phase-1 Priority Adapters (3 Unified Adapters + Local Country Adapters)
1. **Global Unified Core (covers ~85% of cross-country baselines):**
   - **DBnomics (`api.db.nomics.world/v22/`)** — Free, no key; unified REST gateway across IMF, WB, OECD, Eurostat, ECB, BIS, SCB with daily revision archives.
   - **IMF DataMapper v2 & SDMX 3.0 (`api.imf.org/external/sdmx/3.0`)** — Free, no key; WEO headline & Non-Oil Fiscal Balance series (snapshot semi-annual April/October vintages).
   - **FRED / ALFRED (`api.stlouisfed.org/fred/`)** — Free 32-char key (`120 req/min`); gold-standard point-in-time vintage history (`realtime_start`, `realtime_end`, `vintagedates`).
   - **World Bank API v2 (`api.worldbank.org/v2/`)** — Free, no key (max 60 indicators/call, 4,000-char URL); **always pass `scale=n`** and filter `obs_status=F` (forecasts).
   - **BIS SDMX (`stats.bis.org/api/v1`)** — Free, no key; Policy Rates, REER/NEER, Credit-to-GDP gaps across Saudi Arabia, Nordics, and EU.
   - **UN Comtrade (`comtradeapi.un.org`)** — Free key (`500 calls/day`, `1 call/sec`); HS6 bilateral oil vs. non-oil export decomposition.
2. **Saudi Arabia Primary Sources:**
   - **GASTAT (`dp.stats.gov.sa`)** — REST API (free account/Nafath app key); Real/Nominal GDP, **Non-Oil GDP**, CPI, PPI, Labor Force.
   - **SAMA (`sama.gov.sa`)** — Monthly Statistical Bulletins & Annual Reports (Excel/PDF ETL); Repo/Reverse Repo, M1–M3, Net Foreign Assets, Banking Credit.
   - **Ministry of Finance (`mof.gov.sa/en/open-data`)** — Quarterly Budget Performance & Annual Budget Statements (Excel/PDF ETL); Oil vs. Non-Oil Revenues, CapEx/OpEx, Deficit, Public Debt.
   - **Saudi Open Data (`open.data.gov.sa`)** — 289+ agencies, 11,439+ datasets.
3. **Nordic & European Primary Sources:**
   - **Norway — SSB PxWebApi v2 (`data.ssb.no/api/pxwebapi/v2`)** (`800k cells`, `30 req/min`, Mainland GDP, CPI-ATE) + **Norges Bank SDMX** (`data.norges-bank.no/api/data/...`) + **Norway National Budget (`regjeringen.no`)** for GPFG 3% fiscal rule benchmarks.
     - *Critical SSB Trap:* Never poll between `05:00–08:15` Oslo time (values under revision display as `0` or `.`).
   - **Sweden — SCB PxWebApi v2** (`150k cells`, `30 calls/10s`) + **Riksbank SWEA API** (`api.riksbank.se/swea/v1`, no CORS — proxy via FastAPI; account for **2023-11-27 FX unit break** from 100 units to 1 unit).
   - **Denmark — StatBank API v1** (`api.statbank.dk/v1/data`, `1M cells` or unlimited streaming) & **Finland — StatFin PxWeb** (`40 calls/60s`, `120k cells`).
   - **Eurozone / EU — Eurostat (JSON-stat 2.0 / SDMX 3.0)**, **ECB SDMX 2.1**, and **OECD SDMX** (strict `60 downloads/hour` — always batch countries per SDMX key).

---

## 4. Official Economic Reports (PDF) as First-Class `SHA-256` Lab Assets

### Bitemporal PostgreSQL Schema
1. **`economic_documents`**: `doc_id` (UUID), `sha256_hash` (UNIQUE), `country_iso3`, `publisher` (`IMF`, `SAMA`, `MOF_SA`, `NO_FIN`, `NBIM`, `OECD`), `doc_type` (`article_iv`, `budget_statement`, `annual_report`, `quarterly_fiscal`, `economic_survey`), `publication_date`, `fiscal_year_label` (`FY2027`, `1447-1448H`), `language`, `source_url`, `local_blob_path`, `superseded_by_doc_id`.
2. **`macro_observations`** (Bitemporal): `series_id`, `period_start`, `period_end`, `frequency` (`D|W|M|Q|A`), `value_numeric` (`NUMERIC`), `unit_code` (`SAR_BN`, `NOK_BN`, `USD_BN_NOMINAL`, `USD_PPP`, `PCT_GDP`, `PCT_YOY`, `BPS`), `gdp_scope` (`total`, `non_oil`, `mainland`), `adjustment_flag` (`SA|NSA|WDA`), `obs_status` (`actual`, `estimate`, `budget`, `forecast`, `preliminary`), `vintage_date`, `source_doc_id`, `source_page_no`, `source_bbox` (`JSONB`).
3. **`report_tables`**: Extracted normalized `JSONB` tables linked to `doc_id`, `page_no`, `bbox`, `extraction_engine` (`docling|pdfplumber`), `confidence_score`, and `human_verified` (`BOOLEAN`).
4. **`macro_assumptions`**: Structured scenario baselines (`oil_price_breakeven_usd`, `real_gdp_growth_pct`, `non_oil_gdp_growth_pct`, `gpfg_withdrawal_pct`, `inflation_pct`, `spending_ceiling_local`).
5. **`policy_events`**: Dated structural/policy milestones (e.g., Saudi VAT `5% → 15%` July 2020, Norway 3% *handlingsregelen* revision, Riksbank unit break) rendered as vertical markers on charts and usable as treatment dates in causal models.

### Local Extraction & Verification Pipeline
- **Primary Engine:** `IBM Docling` (local, open-source, `TableFormer` ~97.9% table accuracy, emits exact `page_no + bbox` provenance; run via FastAPI async worker).
- **Deterministic Template Fallback:** `pdfplumber` for recurring MoF Quarterly Fiscal & SAMA bulletin tables.
- **Human-in-the-Loop Arithmetic Gate:** Display original PDF crop (`page_no`, `bbox`) side-by-side with parsed rows and run automatic identity checks (`oil_rev + non_oil_rev == total_rev`, `rev - exp == fiscal_balance`; flag `> 0.5%` tolerance) before setting `human_verified = true`.

---

## 5. Three-Tier Python Economic Modeling & Simulation Engine

### Tier A — Sub-20ms Real-Time Theory & Policy Simulators (`NumPy + SciPy` Only)
1. **Solow-Swan Growth Model:** $K_{t+1} = s A_t K_t^\alpha L_t^{1-\alpha} + (1-\delta)K_t$; steady state $k^*$, Golden Rule ($s_{GR}=\alpha$), demographic/TFP paths.
2. **IS-LM / AS-AD:** Closed-economy fiscal/monetary equilibrium with Zero Lower Bound ($r \ge 0$) liquidity-trap mode.
3. **New Keynesian 3-Equation Model (IS + Phillips Curve + Taylor Rule):** Solved via `scipy.linalg.ordqz` with live **Blanchard-Kahn Determinacy Check** (warns immediately if sliders violate the Taylor Principle $\phi_\pi + \frac{1-\beta}{\kappa}\phi_x > 1$).
4. **Mundell-Fleming Open Economy (Fixed Peg vs. Floating):**
   - **Saudi `SAR-USD` Peg (`3.75`):** Domestic rate tracks Fed rate + spread; $M$ adjusts endogenously; Fiscal Policy (`G`) maximizes multiplier.
   - **Nordic Floating (`NOK/SEK`):** Independent monetary policy; Fiscal expansion appreciates currency and crowds out `NX`.
5. **Fiscal Multiplier & Sovereign Debt Sustainability Analysis (DSA):** $d_t = \frac{1+r_t}{1+g_t}d_{t-1} - pb_t + sfa_t$ with debt-stabilizing primary balance $pb^*$ and 1,000-path vectorized Monte Carlo fan chart (~10 ms).
6. **Oil Revenue & Fiscal Breakeven Shock Simulator:** Live sliders for Brent (`$40–$120/bbl`), OPEC+ quota, non-oil revenue growth, and spending cap → deficit (% GDP), breakeven oil price $P^{BE}$, and financing mix.

### Tier B — Empirical Econometrics & Causal Policy Evaluation
- **`statsmodels` (BSD-3):** `VAR`, `SVAR`, `VECM`, `IRF`, `FEVD`, `Granger`, `hpfilter`, custom 10-line `Hamilton (2018)` detrending OLS wrapper, and **`DynamicFactorMQ`** for mixed-frequency (monthly CPI + quarterly GDP) nowcasting.
- **`localprojections` (`elenev` MIT / `suahjl`):** Jordà (2005) IRFs + state-dependent threshold LPs (high-oil vs. low-oil regimes).
- **`linearmodels` (NCSA):** Cross-country `PanelOLS` (Fixed/Random Effects) and `IV2SLS / IVGMM`.
- **Causal Policy Lab:** `CausalPy` (Apache-2.0, fast OLS + Bayesian PyMC), `pysyncon` (MIT, Synthetic Control), `DoWhy` (MIT, Causal DAGs & refutation tests), `pyfixest` (MIT, staggered DiD `did2s / lpdid`).

### Tier C — Sector Propagation, Agent-Based & Structural Macro
- **Leontief Input-Output (`OECD ICIO 2025` + `pymrio` LGPL-3.0):** Covers 95 economies including **Saudi Arabia (`SAU`)** and Nordics (1995–2022) across ISIC Rev.4 sectors (`B06` oil/gas, `C19` refining, `C20` chemicals, `D` utilities, `F` construction). Precompute $L=(I-A)^{-1}$ offline; live demand shock $\Delta x = L \cdot \Delta f$ executes in **`< 2 ms`**.
- **Agent-Based & HANK/DSGE (Async Jobs):** `Mesa` (Apache-2.0, Python ≥ 3.12), `sequence-jacobian` (MIT, cached Jacobians for fast linear IRFs), `pydsge` (MIT). **Exclude `gEconpy` (`GPL-3.0` copyleft).**

### Mandatory Scientific Guardrails in the UI
- Auto-run **ADF / KPSS stationarity tests** before OLS/VAR to flag spurious regressions on raw levels.
- Explicit **Lucas Critique badge** distinguishing reduced-form (`VAR/LP`) from structural (`NK/HANK`) simulations.
- Mandatory **Unit & Scope Selector** (`Nominal USD` | `PPP Int'l $` | `% of GDP` | `Per Capita` | `Index=100`; `Total` vs. `Non-Oil` vs. `Mainland GDP`) — never mix bases or render dual-axis spaghetti charts.
- Explicit **SVAR identification controls** (never silent Cholesky ordering) and **`vintage_date` anti-look-ahead protection**.

---

## 6. Three-Phase Execution Roadmap

1. **Phase 1 — Economics Lab Foundation (50/50 Pillar + 4 Country Dossiers + 4 Instant Theory Simulators):**
   - Evolve top navigation to **`مختبر الأسواق` | `مختبر الاقتصاد` | `الجسر والتقارير`**.
   - Ship 4 normalized comparative Country Dossiers (`SAU`, `NOR`, `SWE`, `EUR`) with unit/scope toggles (`% GDP / PPP / Nominal / Per Capita`, `Total vs. Non-Oil/Mainland`).
   - Ship 4 pure-Python/TS sub-20ms interactive labs: `Mundell-Fleming (Peg vs. Float)`, `New Keynesian 3-Eq + Taylor Rule`, `Oil & Fiscal Breakeven + DSA`, and `Solow-Swan Growth`.
2. **Phase 2 — Live Macro Ingestion, PDF-to-Asset Pipeline & Empirical Econometrics:**
   - Implement FastAPI + PostgreSQL bitemporal schema (`economic_documents`, `macro_observations`, `report_tables`, `macro_assumptions`, `policy_events`) and adapters for `DBnomics + IMF DataMapper + FRED/ALFRED`.
   - Add PDF report upload & verification workbench (`Docling / pdfplumber` + arithmetic reconciliation).
   - Add `VAR / IRF / Local Projections` and precomputed `OECD ICIO` Leontief sector-shock explorer.
3. **Phase 3 — Full `Macro ↔ Markets` Bridge, Causal Lab & `quintal-mcp` Economist Tools:**
   - Wire `Send Shock to Markets Lab` (`MacroShockVector` → TASI sector sensitivity).
   - Add `CausalPy / pysyncon` Natural Experiment studio and unified 4-format Policy + Market Brief exporter.
   - Expose `macro.get_series`, `econ.simulate`, and `bridge.transmit_shock` over `quintal-mcp`.
