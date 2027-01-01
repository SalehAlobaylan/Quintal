"""PDF Report-as-Asset ingestion, bilingual fiscal extraction, and Postgres persistence.

Pipeline:
1. Compute immutable SHA-256 hash & archive raw PDF bytes under backend/data/econ_reports/{ISO3}/.
2. Extract page-indexed text via pypdf (when installed) or pure-Python zlib/stream parser fallback.
3. Run bilingual (Arabic + English) fiscal figure regex extractor with exact page provenance.
4. Enforce the arithmetic reconciliation gate (oil + non_oil == total_rev, total_rev - exp == bal).
5. Persist EconomicDocument + (on human approval) verified bitemporal EconomicObservation rows.
"""

from __future__ import annotations

import hashlib
import io
import re
import zlib
from datetime import date
from pathlib import Path
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import CountryProfile, EconomicDocument, EconomicObservation
from app.economics.dossiers import COUNTRY_DOSSIERS, reconcile_fiscal_table

REPORTS_STORAGE_DIR = Path(__file__).resolve().parents[2] / "data" / "econ_reports"

_ARABIC_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩٫٬−–—", "0123456789.,---")

_FISCAL_PATTERNS: dict[str, list[re.Pattern[str]]] = {
    "oil_revenue": [
        re.compile(r"(?:oil|hydrocarbon|petroleum)\s+revenues?[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)", re.I),
        re.compile(r"(?:الإيرادات\s+النفطية|إيرادات\s+النفط)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)"),
    ],
    "non_oil_revenue": [
        re.compile(r"(?:non[-\s]?oil|mainland)\s+revenues?[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)", re.I),
        re.compile(r"(?:الإيرادات\s+غير\s+النفطية|إيرادات\s+غير\s+نفطية)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)"),
    ],
    "total_revenue": [
        re.compile(r"(?:total\s+revenues?|total\s+budget\s+revenue)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)", re.I),
        re.compile(r"(?:إجمالي\s+الإيرادات|مجموع\s+الإيرادات)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)"),
    ],
    "total_expenditure": [
        re.compile(r"(?:total\s+expenditures?|total\s+spending)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)", re.I),
        re.compile(r"(?:إجمالي\s+النفقات|إجمالي\s+المصروفات)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)"),
    ],
    "reported_fiscal_balance": [
        re.compile(r"(?:fiscal\s+balance|budget\s+(?:balance|deficit|surplus)|overall\s+balance)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)", re.I),
        re.compile(r"(?:الرصيد\s+المالي|عجز\s+الميزانية|فائض\s+الميزانية|العجز\s*/\s*الفائض)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)"),
    ],
    "nominal_gdp": [
        re.compile(r"(?:nominal\s+gdp|gross\s+domestic\s+product)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)", re.I),
        re.compile(r"(?:الناتج\s+المحلي\s+الإجمالي)[^\n\d\-\(]*(\(?-?[\d,]+(?:\.\d+)?\)?)"),
    ],
}


def _normalize_text(text: str) -> str:
    return text.translate(_ARABIC_DIGITS)


def _parse_number(token: str) -> float | None:
    cleaned = token.strip().replace(",", "")
    neg = False
    if cleaned.startswith("(") and cleaned.endswith(")"):
        neg = True
        cleaned = cleaned[1:-1].strip()
    try:
        val = float(cleaned)
        return -abs(val) if neg else val
    except ValueError:
        return None


def _decode_pdf_literal(raw: bytes) -> str:
    if raw.startswith(b"\xfe\xff"):
        return raw[2:].decode("utf-16-be", errors="ignore")
    # Unescape basic PDF literal escapes
    out = (
        raw.replace(b"\\(", b"(")
        .replace(b"\\)", b")")
        .replace(b"\\n", b"\n")
        .replace(b"\\r", b"\r")
        .replace(b"\\t", b"\t")
        .replace(b"\\\\", b"\\")
    )
    try:
        return out.decode("utf-8")
    except UnicodeDecodeError:
        return out.decode("latin-1", errors="ignore")


def _iter_pdf_literals(buf: bytes) -> list[bytes]:
    """Parse PDF literal strings with balanced nested parentheses per PDF 1.7 §7.3.4.2."""
    results: list[bytes] = []
    i = 0
    n = len(buf)
    while i < n:
        if buf[i : i + 1] == b"(":
            depth = 1
            j = i + 1
            while j < n and depth > 0:
                ch = buf[j : j + 1]
                if ch == b"\\":
                    j += 2
                    continue
                if ch == b"(":
                    depth += 1
                elif ch == b")":
                    depth -= 1
                j += 1
            if depth == 0:
                results.append(buf[i + 1 : j - 1])
                i = j
                continue
        i += 1
    return results


def _extract_text_from_pdf_stream(stream_bytes: bytes) -> str:
    """Extract readable text operators (Tj / TJ) from a decompressed PDF content stream."""
    chunks: list[str] = []
    for arr_m in re.finditer(rb"\[(.*?)\]\s*TJ", stream_bytes, re.S):
        parts = [_decode_pdf_literal(raw) for raw in _iter_pdf_literals(arr_m.group(1))]
        if parts:
            chunks.append("".join(parts))
    cleaned = re.sub(rb"\[(.*?)\]\s*TJ", b" ", stream_bytes, flags=re.S)
    for raw in _iter_pdf_literals(cleaned):
        txt = _decode_pdf_literal(raw).strip()
        if txt:
            chunks.append(txt)
    return "\n".join(c for c in chunks if c)


def extract_pdf_pages(raw_bytes: bytes) -> dict[str, Any]:
    """Extract page-indexed text using pypdf if installed, else pure-Python PDF stream parser."""
    # 1. Primary path: pypdf (when installed in venv)
    try:
        from pypdf import PdfReader  # type: ignore

        reader = PdfReader(io.BytesIO(raw_bytes))
        pages = []
        for idx, page in enumerate(reader.pages, start=1):
            pages.append({"page": idx, "text": _normalize_text(page.extract_text() or "")})
        return {"extractor": "pypdf", "page_count": len(pages), "pages": pages}
    except Exception:
        pass

    # 2. Pure-Python PDF stream parser (zero external binary dependencies)
    if raw_bytes.lstrip().startswith(b"%PDF"):
        pages: list[dict[str, Any]] = []
        page_idx = 0
        for m in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", raw_bytes, re.S):
            body = m.group(1)
            decoded_stream = body
            try:
                decoded_stream = zlib.decompress(body)
            except zlib.error:
                pass
            txt = _extract_text_from_pdf_stream(decoded_stream)
            if txt:
                page_idx += 1
                pages.append({"page": page_idx, "text": _normalize_text(txt)})
        if not pages:
            # Fallback: scan uncompressed literal text
            txt = _extract_text_from_pdf_stream(raw_bytes)
            pages = [{"page": 1, "text": _normalize_text(txt)}]
        return {"extractor": "stdlib_pdf_stream", "page_count": len(pages), "pages": pages}

    # 3. Plain text / CSV budget statement fallback
    plain = _normalize_text(raw_bytes.decode("utf-8", errors="ignore"))
    return {"extractor": "plain_text", "page_count": 1, "pages": [{"page": 1, "text": plain}]}


def extract_fiscal_figures(pages: list[dict[str, Any]]) -> dict[str, Any]:
    """Extract bilingual fiscal figures with exact page number and matched source line."""
    extracted: dict[str, float | None] = {k: None for k in _FISCAL_PATTERNS}
    provenance: dict[str, dict[str, Any]] = {}

    for page_obj in pages:
        page_no = int(page_obj["page"])
        lines = [ln.strip() for ln in str(page_obj["text"]).splitlines() if ln.strip()]
        for field_name, patterns in _FISCAL_PATTERNS.items():
            if extracted[field_name] is not None:
                continue
            for line in lines:
                for pat in patterns:
                    m = pat.search(line)
                    if m:
                        val = _parse_number(m.group(1))
                        if val is not None:
                            # If line explicitly says "Deficit" or "عجز" and parsed positive, negate it
                            if field_name == "reported_fiscal_balance" and val > 0:
                                if re.search(r"\bdeficit\b|عجز", line, re.I):
                                    val = -val
                            extracted[field_name] = val
                            provenance[field_name] = {
                                "page": page_no,
                                "matched_line": line[:180],
                            }
                            break
                if extracted[field_name] is not None:
                    break

    required = [
        "oil_revenue",
        "non_oil_revenue",
        "total_revenue",
        "total_expenditure",
        "reported_fiscal_balance",
    ]
    missing = [k for k in required if extracted.get(k) is None]
    return {
        "fields": extracted,
        "provenance": provenance,
        "missing_required_fields": missing,
    }


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", name).strip("_")
    return cleaned or "report.pdf"


def _fiscal_year_bounds(fiscal_year_label: str) -> tuple[date, date]:
    m = re.search(r"(20\d{2})", fiscal_year_label or "")
    yr = int(m.group(1)) if m else date.today().year
    return date(yr, 1, 1), date(yr, 12, 31)


async def ensure_country_profiles_seeded(db: AsyncSession) -> None:
    """Idempotently seed baseline CountryProfile rows (SAU, NOR, SWE, EUR)."""
    for iso3, d in COUNTRY_DOSSIERS.items():
        stmt = (
            pg_insert(CountryProfile)
            .values(
                iso3=iso3,
                name_en=d["name_en"],
                name_ar=d["name_ar"],
                currency=d["currency"],
                exchange_regime=d["exchange_regime"],
                swf_name=d["swf_name"],
                metadata_={
                    "gdp_scope_note_en": d["gdp_scope_note_en"],
                    "gdp_scope_note_ar": d["gdp_scope_note_ar"],
                    "swf_mandate_en": d["swf_mandate_en"],
                },
            )
            .on_conflict_do_nothing(index_elements=["iso3"])
        )
        await db.execute(stmt)


async def ingest_pdf_report(
    db: AsyncSession | None,
    *,
    raw_bytes: bytes,
    filename: str,
    country_iso3: str = "SAU",
    publisher: str = "MOF_SA",
    title_en: str | None = None,
    title_ar: str | None = None,
    fiscal_year_label: str = "FY2027",
    publication_date: date | None = None,
    doc_type: str = "budget_statement",
    language: str = "bilingual",
) -> dict[str, Any]:
    """Ingest a PDF report as an immutable SHA-256 asset, extract figures, and run reconciliation."""
    iso3 = country_iso3.upper()
    sha256_hash = hashlib.sha256(raw_bytes).hexdigest()
    pub_date = publication_date or date.today()
    resolved_title = title_en or Path(filename).stem.replace("_", " ").strip() or f"{iso3} Fiscal Report"

    # 1. Archive immutable raw file on local disk
    target_dir = REPORTS_STORAGE_DIR / iso3
    target_dir.mkdir(parents=True, exist_ok=True)
    stored_path = target_dir / f"{sha256_hash[:12]}_{_safe_filename(filename)}"
    if not stored_path.exists():
        stored_path.write_bytes(raw_bytes)

    # 2. Extract pages & bilingual fiscal figures
    parsed = extract_pdf_pages(raw_bytes)
    extraction = extract_fiscal_figures(parsed["pages"])
    fields = extraction["fields"]
    missing = extraction["missing_required_fields"]

    # 3. Run mandatory arithmetic reconciliation gate if all 5 core figures were extracted
    reconciliation: dict[str, Any]
    if not missing:
        reconciliation = reconcile_fiscal_table(
            country_iso3=iso3,
            title=resolved_title,
            fiscal_year_label=fiscal_year_label,
            oil_revenue=float(fields["oil_revenue"]),
            non_oil_revenue=float(fields["non_oil_revenue"]),
            total_revenue=float(fields["total_revenue"]),
            total_expenditure=float(fields["total_expenditure"]),
            reported_fiscal_balance=float(fields["reported_fiscal_balance"]),
        )
    else:
        reconciliation = {
            "country_iso3": iso3,
            "title": resolved_title,
            "fiscal_year_label": fiscal_year_label,
            "sha256_hash": sha256_hash[:16],
            "reconciliation_passed": False,
            "tolerance_pct": 0.5,
            "checks": [],
            "action_required": f"Missing extracted fields ({', '.join(missing)}) — complete values in Review Gate.",
        }

    assumptions_payload = {
        "extractor": parsed["extractor"],
        "page_count": parsed["page_count"],
        "extracted_fields": fields,
        "provenance": extraction["provenance"],
        "missing_required_fields": missing,
        "reconciliation_checks": reconciliation["checks"],
    }

    doc_id: str | None = None
    persisted_in_db = False

    if db is not None:
        try:
            await ensure_country_profiles_seeded(db)
            existing = await db.scalar(
                select(EconomicDocument).where(EconomicDocument.sha256_hash == sha256_hash)
            )
            if existing is None:
                doc = EconomicDocument(
                    sha256_hash=sha256_hash,
                    country_iso3=iso3 if iso3 in COUNTRY_DOSSIERS else "SAU",
                    publisher=publisher,
                    doc_type=doc_type,
                    title_en=resolved_title,
                    title_ar=title_ar,
                    publication_date=pub_date,
                    fiscal_year_label=fiscal_year_label,
                    language=language,
                    local_blob_path=str(stored_path),
                    extracted_assumptions=assumptions_payload,
                    reconciliation_passed=bool(reconciliation["reconciliation_passed"]),
                    human_verified=False,
                )
                db.add(doc)
                await db.commit()
                await db.refresh(doc)
                doc_id = str(doc.id)
            else:
                doc_id = str(existing.id)
            persisted_in_db = True
        except Exception:
            await db.rollback()

    preview_snippets = [
        {"page": p["page"], "excerpt": p["text"][:320]}
        for p in parsed["pages"][:3]
        if p["text"].strip()
    ]

    return {
        "doc_id": doc_id,
        "persisted_in_db": persisted_in_db,
        "sha256_hash": sha256_hash,
        "country_iso3": iso3,
        "publisher": publisher,
        "title_en": resolved_title,
        "title_ar": title_ar,
        "fiscal_year_label": fiscal_year_label,
        "publication_date": pub_date.isoformat(),
        "extractor": parsed["extractor"],
        "page_count": parsed["page_count"],
        "extracted_fields": fields,
        "provenance": extraction["provenance"],
        "missing_required_fields": missing,
        "reconciliation": reconciliation,
        "preview_snippets": preview_snippets,
    }


async def approve_and_persist_observations(
    db: AsyncSession | None,
    *,
    doc_id: str | None,
    country_iso3: str,
    title: str,
    fiscal_year_label: str,
    oil_revenue: float,
    non_oil_revenue: float,
    total_revenue: float,
    total_expenditure: float,
    reported_fiscal_balance: float,
    tolerance_pct: float = 0.5,
    source_page_map: dict[str, int] | None = None,
) -> dict[str, Any]:
    """Human-in-the-loop approval: verify arithmetic gate and write bitemporal EconomicObservations."""
    iso3 = country_iso3.upper()
    rec = reconcile_fiscal_table(
        country_iso3=iso3,
        title=title,
        fiscal_year_label=fiscal_year_label,
        oil_revenue=oil_revenue,
        non_oil_revenue=non_oil_revenue,
        total_revenue=total_revenue,
        total_expenditure=total_expenditure,
        reported_fiscal_balance=reported_fiscal_balance,
        tolerance_pct=tolerance_pct,
    )
    if not rec["reconciliation_passed"]:
        return {
            "approved": False,
            "persisted_observations": 0,
            "reconciliation": rec,
            "error": "Arithmetic reconciliation failed (> tolerance). Fix values before approving.",
        }

    currency = COUNTRY_DOSSIERS.get(iso3, {}).get("currency", "USD")
    unit_code = f"{currency}_BN"
    period_start, period_end = _fiscal_year_bounds(fiscal_year_label)
    today = date.today()
    page_map = source_page_map or {}

    series_rows = [
        ("FISCAL_OIL_REVENUE", oil_revenue, "oil"),
        ("FISCAL_NON_OIL_REVENUE", non_oil_revenue, "non_oil"),
        ("FISCAL_TOTAL_REVENUE", total_revenue, "total"),
        ("FISCAL_TOTAL_EXPENDITURE", total_expenditure, "total"),
        ("FISCAL_BALANCE", reported_fiscal_balance, "total"),
    ]

    persisted_count = 0
    resolved_doc_uuid: UUID | None = None
    if doc_id:
        try:
            resolved_doc_uuid = UUID(doc_id)
        except ValueError:
            resolved_doc_uuid = None

    if db is not None:
        try:
            await ensure_country_profiles_seeded(db)
            if resolved_doc_uuid is not None:
                doc = await db.get(EconomicDocument, resolved_doc_uuid)
                if doc is not None:
                    doc.reconciliation_passed = True
                    doc.human_verified = True
                    merged = dict(doc.extracted_assumptions or {})
                    merged["verified_fields"] = {
                        "oil_revenue": oil_revenue,
                        "non_oil_revenue": non_oil_revenue,
                        "total_revenue": total_revenue,
                        "total_expenditure": total_expenditure,
                        "reported_fiscal_balance": reported_fiscal_balance,
                    }
                    doc.extracted_assumptions = merged

            for ind_code, val, scope in series_rows:
                stmt = (
                    pg_insert(EconomicObservation)
                    .values(
                        country_iso3=iso3 if iso3 in COUNTRY_DOSSIERS else "SAU",
                        indicator_code=ind_code,
                        period_start=period_start,
                        period_end=period_end,
                        frequency="A",
                        value_numeric=float(val),
                        unit_code=unit_code,
                        gdp_scope=scope,
                        adjustment_flag="NSA",
                        obs_status="verified",
                        vintage_date=today,
                        source_doc_id=resolved_doc_uuid,
                        source_page_no=page_map.get(ind_code),
                    )
                    .on_conflict_do_update(
                        constraint="uq_econ_obs_bitemporal",
                        set_={
                            "value_numeric": float(val),
                            "source_doc_id": resolved_doc_uuid,
                            "source_page_no": page_map.get(ind_code),
                        },
                    )
                )
                await db.execute(stmt)
                persisted_count += 1

            await db.commit()
        except Exception:
            await db.rollback()
            persisted_count = 0

    return {
        "approved": True,
        "doc_id": str(resolved_doc_uuid) if resolved_doc_uuid else doc_id,
        "country_iso3": iso3,
        "fiscal_year_label": fiscal_year_label,
        "vintage_date": today.isoformat(),
        "unit_code": unit_code,
        "persisted_observations": persisted_count,
        "reconciliation": rec,
    }


async def list_stored_reports(
    db: AsyncSession | None,
    country_iso3: str | None = None,
) -> list[dict[str, Any]]:
    """List uploaded EconomicDocuments from Postgres (plus baseline dossier reports if needed)."""
    rows: list[dict[str, Any]] = []
    if db is not None:
        try:
            stmt = select(EconomicDocument).order_by(EconomicDocument.created_at.desc()).limit(50)
            if country_iso3:
                stmt = stmt.where(EconomicDocument.country_iso3 == country_iso3.upper())
            result = await db.execute(stmt)
            for doc in result.scalars().all():
                rows.append(
                    {
                        "id": str(doc.id),
                        "sha256_hash": doc.sha256_hash,
                        "country_iso3": doc.country_iso3,
                        "publisher": doc.publisher,
                        "doc_type": doc.doc_type,
                        "title_en": doc.title_en,
                        "title_ar": doc.title_ar,
                        "publication_date": doc.publication_date.isoformat(),
                        "fiscal_year_label": doc.fiscal_year_label,
                        "reconciliation_passed": doc.reconciliation_passed,
                        "human_verified": doc.human_verified,
                        "extracted_fields": (doc.extracted_assumptions or {}).get("extracted_fields", {}),
                        "source": "postgres",
                    }
                )
        except Exception:
            pass

    return rows
