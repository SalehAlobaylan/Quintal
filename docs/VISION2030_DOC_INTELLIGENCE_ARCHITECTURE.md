# Quintal (قنطار) — Vision 2030 Economic Document Intelligence & Study Workbench Architecture

> **Date:** 2027-01-01  
> **Scope:** Heavyweight document-intelligence, bilingual Arabic/English PDF study workbench, and structured economic KPI decomposition for **Saudi Vision 2030 ("Thriving Economy" / اقتصاد مزدهر)**, Vision 2030 Annual Reports (2024–2025), and economic Vision Realization Programs (VRPs), built natively on Quintal's lean stack (`FastAPI + SQLAlchemy 2.0 + PostgreSQL 16 + React 18 + Vite 6`, strictly zero Redis/Celery/Elasticsearch).

---

## 1. Strategic Positioning Inside Quintal

Quintal already has the foundation of an **Economics Engine** (`backend/app/economics/pdf_ingest.py`, `dossiers.py`, `solvers.py`, `econometrics.py`, `EconomicDocument`, `EconomicObservation`, and the `postgres-skip-locked` worker).  
This architecture upgrades `EconomicDocument` from a single-purpose fiscal regex extractor into a **full institutional-grade Policy & Document Intelligence Engine** modeled after four proven benchmarks:

| Reference Platform | Core Pattern Adopted in Quintal |
| :--- | :--- |
| **AlphaSense (`GenGrid` & Combination Search)** | Pair structured filters (Pillar / L1-L3 / VRP / TASI Sector) with hybrid keyword + semantic search returning page-grouped snippets with exact hit offsets and structured cross-document KPI matrices. |
| **Semantic Reader / PaperMage (AllenAI)** | Separate visual layout regions from text spans; store viewport-independent normalized bounding boxes (`[0..1]` `TOPLEFT`); render toggleable categorical skimming highlights (`TGT`, `ACT`, `GAP`, `NOTE`) with margin labels rather than color alone. |
| **IMF / OECD SDMX Data Platforms** | Decouple narrative PDF chunks from structured time-series KPI observations with explicit **vintages** (`2016 Founding`, `AR-2024`, `AR-2025`, `Q1-2026`), units, polarity (`higher_is_better` vs `lower_is_better`), and revised-target flags. |
| **NotebookLM (Source-Grounded Studio)** | Checkbox source scoping (e.g., Founding Vision 2030 vs. AR 2025 vs. FSDP Delivery Plan), inline clickable citations `[C1]` with hover verbatim quotes and click-to-jump + highlight pulse, and "Save to Review Queue" preserving live citations. |

---

## 2. Official Saudi Vision 2030 Economic Corpus & Open Data Map

### 2.1 Primary Documents to Ingest (Tier 1 — Core Foundation & Progress)

| Document | Lang | Verified Official URL | Analytical Role |
| :--- | :--- | :--- | :--- |
| **Founding Vision 2030 Document** | AR | `https://www.vision2030.gov.sa/media/5ptbkbxn/saudi_vision2030_ar.pdf` | Founding 2016 strategic intent, Thriving Economy pillar narrative, original baselines & 2030 commitments. |
| **Founding Vision 2030 Document** | EN | `https://www.vision2030.gov.sa/media/rc0b5ch1/saudi_vision2030_en.pdf` (alt hash `qh3fb54i`) | Clean English text twin for exact number verification and cross-language alignment. |
| **Vision 2030 Annual Report 2025 (Full)** | EN | `https://www.vision2030.gov.sa/media/ecdjfopq/vision2030_annual_report_2025_en.pdf` | 2025 economic actuals (non-oil GDP >50%, 4.5% real GDP growth, 4.9% non-oil growth, 7.2% Q4 unemployment) and Phase 3 (2026–2030) transition. |
| **Vision 2030 Annual Report 2025 (Exec Summary)** | EN | `https://www.vision2030.gov.sa/media/vcjnuhsn/vision2030_annual_report_2025-executive_summary_en.pdf` | High-density KPI progress snapshot (52 KPIs at 85–99% of target). |
| **Vision 2030 Annual Report 2024** | EN / AR | `.../r3ij40wu/en-annual-report-vision2030-2024.pdf` / `.../iv3f11uf/annual-report-2024.pdf` | Prior vintage for multi-year KPI trajectory comparison. |
| **Vision 2030 Open Data Portal** | EN / AR | `https://www.vision2030.gov.sa/en/open-data` & `/ar/open-data` | Structured L1 & L2 KPI downloads including dedicated **Thriving Economy** dataset. |

### 2.2 Tier 2 — Economic VRPs & National Strategies (Phase 2 Expansion)

- **FSDP (Financial Sector Development Program):** `.../24hj2de5/2021-2025-financial-sector-development-program-delivery-plan-en.pdf` & `.../v5xd0qol/financial-sector-development-program-delivery-plan-ar-new.pdf`
- **NIDLP (Industrial Development & Logistics):** `.../bsan2azp/2021-2025-national-industrial-development-and-logistics-program-delivery-plan-en.pdf`
- **PIF Program Delivery Plan:** `.../mdppqvmv/v2030_pif_2025_en.pdf`
- **National Privatization Strategy (NCP):** `.../tuomh31d/national-privatization-strategy.pdf`
- **National Transformation Program (NTP):** `.../nhyo0lix/ntp_eng_opt.pdf` & `.../uxhfb5if/ntp_en_annual_report_2025.pdf`
- **National Investment Strategy (NIS):** `https://investsaudi.sa/documents/national-strategies/national-investment-strategy.pdf`
- **National Industrial Strategy (NIndS):** `https://www.vision2030.gov.sa/media/t0uiiudv/nsd_en.pdf`
- **Live Macro Feeds:** GASTAT Developer Portal (`https://dp.stats.gov.sa/`), SAMA Monthly Statistical Bulletin (`https://www.sama.gov.sa/en-US/Statistics/Pages/MonthlyStatistics.aspx`), MoF FY2026/FY2027 Budget Statements, `open.data.gov.sa`.

### 2.3 Confirmed Corpus Pitfalls (Must Handle in Pipeline)

1. **Arabic PDF Glyph/Ligature Corruption:** Official Arabic PDFs (`saudi_vision2030_ar.pdf`, `annual-report-2024.pdf`) contain custom font `/ToUnicode` and presentation-form artifacts (e.g., broken lam-alef and kashida). Raw `pypdf`/`pdfplumber` extraction silently corrupts text.
2. **Rotating `/media/{hash}/` Slugs:** `vision2030.gov.sa` rotates media GUID hashes; anchor ingestion on canonical parent pages and deduplicate by `sha256_hash`.
3. **Baseline Drift & Revised Targets:** E.g., Saudi unemployment baseline appears as 11.6% vs. 12.3% across editions and surpassed its 7% target early (6.4% Q1 2026); PIF AUM varies across reporting cut-offs ($749B vs. $913B YE2024 vs. $0.94T KPI) with a revised $2.67T 2030 target. Every KPI observation must store `vintage_date`, `definition_version`, `is_revised_target`, and `source_document_id`.
4. **Many-to-Many VRP ↔ L3 Objective Mapping:** A VRP owns a few direct L3 objectives while contributing indirectly to dozens more (e.g., FSDP: 3 direct, 21 indirect).

---

## 3. Backend Infrastructure (PostgreSQL 16 + FastAPI)

### 3.1 Hybrid Bilingual PDF Ingestion Pipeline (`backend/app/economics/doc_pipeline.py`)

Runs inside Quintal's existing `postgres-skip-locked` worker (spawning an isolated subprocess per large PDF to guarantee OS-level RAM reclamation without Redis/Celery):

1. **Stage 0 — Archive & Linearize:** Compute `SHA-256`, store immutable PDF under `backend/data/econ_reports/{ISO3}/`, optionally linearize (`qpdf --linearize`) for fast web streaming.
2. **Stage 1 — Per-Page Triage & Digital Extraction:**
   - Arabic / bilingual PDFs: use **`qalam`** (Rust core + Python wheel; reorders glyphs before NFKC so lam-alef `ﻻ` never flips `ولا` → `وال`; emits explicit per-page verdict `ok | degraded | needs_ocr`).
   - English PDFs & geometry: **`PyMuPDF` (`fitz`)** for word/line bounding boxes and 150–200 DPI page PNG rendering.
   - Never silently store empty strings for failed pages — persist `document_pages.verdict`.
3. **Stage 2 — Selective Escalation (Tables & Infographics):**
   - Route *only* `needs_ocr`, `degraded`, or borderless KPI infographic pages (10–30% of pages) to a structured Vision-LLM extractor returning clean Markdown/HTML tables + KPI JSON.
   - Never split `<table>` chunks mid-row; preserve `table_html` + repeated header context in `table_headers`.
4. **Stage 3 — Canonical `bbox` Normalization:**
   - Normalize every bounding box to `[x0, y0, x1, y1]` in `[0.0, 1.0]` with **`TOPLEFT` origin** using `(page.width_pt, page.height_pt)` so React/Canvas overlays are zoom- and DPR-independent.
5. **Stage 4 — HTTP Byte-Range Streaming:**
   - Serve PDFs from FastAPI with RFC 9110 `Accept-Ranges: bytes`, `206 Partial Content`, `Content-Range`, and `ETag` (`sha256_hash`) so `pdfjs-dist` renders Page 1 immediately without downloading 50–200 MB upfront.

### 3.2 PostgreSQL 16 Native Search & Hybrid Retrieval (Zero Elasticsearch)

- **Docker Upgrade:** Switch `docker-compose.yml` from `postgres:16-alpine` to pinned `pgvector/pgvector:0.8.7-pg16` with `shm_size: 512m` (drop-in compatible with `/var/lib/postgresql/data`).
- **Arabic Normalization Function (`normalize_ar`):** `IMMUTABLE STRICT PARALLEL SAFE` SQL function stripping tashkeel (`U+064B..U+065F`, `U+0670`) and tatweel (`U+0640`), normalizing alef/yaa/taa marbuta (`أإآٱ -> ا`, `ى -> ي`, `ة -> ه`), and converting Arabic-Indic digits (`٠-٩ -> 0-9`).
- **Triple-Signal Hybrid Search via SQL Reciprocal Rank Fusion (`RRF`, `k = 60`):**
  1. `fts_ar` (`to_tsvector('simple', normalize_ar(...))` GIN) & `fts_en` (`to_tsvector('english', ...)` GIN)
  2. `pg_trgm` fuzzy similarity (`content_norm gin_trgm_ops`)
  3. Optional `pgvector` HNSW on `embedding halfvec(1536)` (`halfvec_cosine_ops`) — kept nullable so lexical + trigram search remains 100% operational even without embeddings.

### 3.3 Relational Schema Extension (Alembic Migration)

Extends existing `economic_documents` & `economic_observations`:
1. **`document_pages`**: `(id, document_id, page_number, width_pt, height_pt, verdict, extractor_used, raw_text, has_tables, has_charts)`
2. **`document_sections`**: `(id, document_id, parent_id, level, heading_en, heading_ar, page_start, page_end, sort_order)`
3. **`document_chunks`**: `(id, document_id, section_id, chunk_type, lang, page_start, page_end, bbox_norm JSONB, content, table_html, table_headers JSONB, content_norm GENERATED, fts_ar GENERATED, fts_en GENERATED, embedding halfvec(1536))`
4. **`taxonomy_nodes`** & **`taxonomy_links`**: Vision 2030 hierarchy (`pillar -> objective_l1 -> objective_l2 -> objective_l3 -> vrp -> national_strategy`) with `relationship_type IN ('direct', 'indirect', 'cross_cutting')`.
5. **`policy_kpis`** & **`policy_kpi_observations`**: Structured Thriving Economy KPIs (`code, name_en, name_ar, unit, polarity, baseline_year, baseline_value, target_year, target_value, is_revised_target, interim_targets JSONB, status, owner_entity, tasi_sectors text[], macro_indicator_codes text[]`) + versioned actuals (`period_label, value, vintage_date, observation_type, source_document_id, source_chunk_id`).
6. **`evidence_claims`**: `(id, document_id, chunk_id, kpi_id, taxonomy_node_id, claim_text, quote_verbatim, page_number, bbox_norm, confidence, verification_status)`
7. **`research_annotations`**: `(id, document_id, page_number, bbox_norm, annotation_type [highlight|note|bookmark|flag_error], body, tags text[], review_status [to_review|verified|flagged])`

### 3.4 FastAPI & `quintal-mcp` Endpoints

- `GET /api/v1/policy-docs/{doc_id}/file` (RFC 9110 `206 Partial Content` PDF stream)
- `POST /api/v1/policy-docs/search` (RRF hybrid search across scoped `doc_ids`, pillars, VRPs, chunk types)
- `GET /api/v1/policy-docs/vision2030/taxonomy` (Pillar → L1/L2/L3 → VRP graph)
- `GET /api/v1/policy-docs/vision2030/kpis` (Thriving Economy KPIs with 2016 baseline, 2025/2026 actuals, 2030 target, time-pace delta, linked TASI tickers & macro series, and exact `DocCitation[]`)
- `CRUD /api/v1/policy-docs/{doc_id}/annotations` (Researcher notes, bookmarks, review queue)
- **MCP Tools (`quintal-mcp`):** `search_policy_docs`, `get_vision2030_kpi`, `get_policy_evidence`, `link_policy_to_tasi` — returning structured `DocCitation[]` so Copilot responses render clickable `[C1]` pills that jump the PDF viewer.

---

## 4. Frontend Study Workbench UX (`DESIGN.md` v2.0 Aligned)

Built as a dedicated workspace mode (**Policy & Vision Lab / مختبر السياسات والرؤية**) inside Quintal using `react-resizable-panels` + direct `pdfjs-dist` + `@tanstack/react-virtual`:

1. **Start Rail — Outline, Taxonomy & Source Scoping (`18%`, collapsible, Frosted Mist `#F4F9FF`):**
   - Tabs: `Outline` (PDF sections), `Thriving Economy Tree` (L1/L2/L3 & VRPs), `Sources` (checkbox scoping for search & Copilot), `Review Queue` (bookmarks/flagged notes).
2. **Center Canvas — Virtualized PDF Viewport (`52%`, Ice Mist `#EAF4FF` recessed well):**
   - Direct `pdfjs-dist` with Vite `?url` worker import, bundled `cmaps/` + `standard_fonts/`, `visiblePages ± 2` virtualization, `outputScale = Math.min(devicePixelRatio, 2)`, and **strict `dir="ltr"` isolation on `.pdf-page`** so `pdf.js` coordinates never invert in Arabic UI mode.
   - Toggleable Scim-style highlight layers (`TGT`, `ACT`, `GAP`, `NOTE`) with margin pills.
   - Click-to-Cite `jumpToCitation(citation)`: auto-switches source doc → virtualizer `scrollToIndex(page - 1)` → renders normalized `bbox_norm` overlay with 1.8s **Electric Azure (`#2584F5`)** highlight pulse.
3. **End Rail — Structured Economic Inspector (`30%`, Deep Obsidian `#0B0F14` focal KPI cards):**
   - **KPI Progress & Time-Pace Bullet Charts (Recharts):** Horizontal bullet graphs (`2016 Baseline` marker, `2025/2026 Actual` Electric Azure bar, `2030 Target` vertical line, `Time-Pace` indicator showing 64.3% elapsed window, `polarity` aware for inverted metrics like unemployment, and IMF-style vintage badges).
   - **Market & Macro Links:** Clickable TASI sector/ticker pills (`2222.SR`, `1120.SR`, `1211.SR`, `7010.SR`) opening inline TradingView Lightweight Charts (`dir="ltr"` wrapper) + SAMA/GASTAT macro series.
   - **Annotations & Copilot (`⌘J`):** Highlight selection popover (`Highlight | Add Note | Link to KPI | Ask Copilot`), plus Copilot responses with hover-quote / click-jump `[C1]` chips and "Save to Review Queue".

---

## 5. Phased Implementation Plan

- **Phase 1 — Corpus Acquisition & Database Foundation:** Upgrade Postgres image to `pgvector/pgvector:0.8.7-pg16`, create Alembic migration for the 7 policy-intelligence tables + `normalize_ar()` + GIN/trgm/HNSW indexes, download & archive Founding Vision 2030 (AR & EN) + Annual Report 2025 (EN) + Open Data KPIs.
- **Phase 2 — Bilingual Extraction, RRF Search & Streaming API:** Build `doc_pipeline.py` (`qalam` + `PyMuPDF` + normalized `TOPLEFT` bboxes + structured Thriving Economy taxonomy & KPI seed), implement `206 Partial Content` PDF streaming, RRF hybrid search endpoint, annotations CRUD, and `quintal-mcp` tools.
- **Phase 3 — Interactive Vision 2030 Study Workbench UI:** Install `pdfjs-dist`, `@tanstack/react-virtual`, `react-resizable-panels`; build the tri-pane **Policy & Vision Lab** with virtualized PDF canvas, Click-to-Cite Azure pulse overlays, Recharts Bullet Charts (with Time-Pace & vintage badges), TASI Market Links, and Review Queue.
- **Phase 4 — Verification & Copilot Integration:** End-to-end visual QA on Arabic RTL + English LTR modes, verify click-to-jump bbox alignment across zoom levels, test Arabic search normalization (`اقتصاد` / `الإقتصاد` / `توطين` / `الناتج غير النفطي`), and wire live `[C1]` citations into `McpCopilotDrawer`.
