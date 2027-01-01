"""Unit & API tests for the Vision 2030 & Saudi Economic Policy Document Intelligence Engine."""

from __future__ import annotations

import json

from fastapi.testclient import TestClient

from app.economics.policy_docs import (
    CORPUS_INDEX_PATH,
    POLICY_DOCS_DIR,
    _load_corpus_raw,
    get_vision_taxonomy,
    list_policy_documents,
    list_vision_kpis,
    normalize_ar,
    search_policy_corpus,
)
from app.main import app


def test_arabic_and_sar_glyph_normalization():
    assert normalize_ar("الإقتصادُ المزدهِرُ ٢٠٢٦") == "الاقتصاد المزدهر 2026"
    assert normalize_ar("المُنشآت الصّغيرة والمتوسّطة") == "المنشات الصغيره والمتوسطه"
    assert normalize_ar("\ue0001,240 billion") == "sar 1,240 billion"
    assert normalize_ar("^3,396 billion") == "sar 3,396 billion"


def test_corpus_loaded_and_batch1_and_batch2_pdfs_available():
    docs = list_policy_documents()
    assert len(docs) >= 30
    slugs = {d["slug"] for d in docs}
    for required in (
        "vision2030-founding-ar",
        "vision2030-founding-en",
        "vision2030-ar-2025-ar",
        "vision2030-ar-2025-en",
        "fsdp-ar-2025-en",
        "pif-ar-2025-en",
        "ntp-ar-2025-en",
        "sama-fsr-2026-en",
        "jadwa-budget-2027-en",
        "wb-mpo-sau-oct2026-en",
        "mof-budget-2027-en",
        "mof-budget-2027-ar",
        "mof-q3-2026-en",
        "ndmc-abp-2027-en",
        "mep-q1-2026-en",
        "gastat-gdp-q2-2026-en",
        "misa-guide-2026-ar",
        "imf-art4-2026-en",
        "imf-reforms-2026-en",
    ):
        assert required in slugs
    assert all(d["file_available"] for d in docs)
    assert all(
        d["category"] in {"vision_core", "vrp_reports", "fiscal_monetary", "gastat_real_data", "markets_intl"}
        for d in docs
    )
    assert sum(d["page_count"] for d in docs) >= 1750


def test_bilingual_rrf_search():
    ar_res = search_policy_corpus("القطاع الخاص", limit=5)
    assert ar_res["total_hits"] > 0
    assert ar_res["hits"][0]["page_number"] >= 1

    en_res = search_policy_corpus("Private Sector Contribution", limit=5)
    assert en_res["total_hits"] > 0
    assert any(h["doc_slug"] in {"vision2030-ar-2025-en", "fsdp-ar-2025-en"} for h in en_res["hits"])

    # Verify newly ingested Batch 2 official MoF FY2027 & IMF Article IV reports are searchable
    mof_res = search_policy_corpus("1,202", doc_slugs=["mof-budget-2027-en"], limit=5)
    assert mof_res["total_hits"] > 0

    imf_res = search_policy_corpus("Article IV", doc_slugs=["imf-art4-2026-en"], limit=5)
    assert imf_res["total_hits"] > 0


def test_thriving_economy_kpis_and_taxonomy():
    tax = get_vision_taxonomy()
    assert tax["code"] == "P2"
    assert len(tax["vrps"]) >= 7
    assert len(tax["macro_authorities"]) >= 5

    kpis = list_vision_kpis()
    assert kpis["summary"]["total"] == 28
    assert kpis["summary"]["surpassed"] >= 4

    unemp = next(k for k in kpis["kpis"] if k["code"] == "V2030_SAUDI_UNEMPLOYMENT")
    assert unemp["polarity"] == "lower_is_better"
    assert unemp["target_value"] == 5.0
    assert unemp["is_revised_target"] is True

    cpi = next(k for k in kpis["kpis"] if k["code"] == "V2030_CPI_INFLATION")
    assert cpi["latest_actual"] == 1.7
    assert "582" in (cpi.get("methodology_note") or "")


def test_api_byte_range_streaming_and_endpoints():
    client = TestClient(app)
    r_docs = client.get("/api/v1/policy-docs/documents")
    assert r_docs.status_code == 200
    assert r_docs.json()["count"] >= 30

    # Verify RFC 9110 206 Partial Content PDF streaming
    r_range = client.get(
        "/api/v1/policy-docs/documents/mof-budget-2027-en/file",
        headers={"Range": "bytes=0-1023"},
    )
    assert r_range.status_code == 206
    assert r_range.headers["accept-ranges"] == "bytes"
    assert r_range.headers["content-range"].startswith("bytes 0-1023/")
    assert r_range.content.startswith(b"%PDF")

    r_search = client.post("/api/v1/policy-docs/search", json={"query": "Public Investment Fund", "limit": 5})
    assert r_search.status_code == 200
    assert r_search.json()["total_hits"] > 0


def test_api_local_pdf_upload_drop_in():
    client = TestClient(app)
    original_corpus = CORPUS_INDEX_PATH.read_text(encoding="utf-8")
    uploaded_slug: str | None = None
    try:
        minimal_pdf = b"%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R >> endobj\n%%EOF\n"
        r_up = client.post(
            "/api/v1/policy-docs/upload",
            files={"file": ("gastat_test_dropin_2027.pdf", minimal_pdf, "application/pdf")},
            data={"category": "gastat_real_data", "language": "ar", "title": "GASTAT Test Drop-In"},
        )
        assert r_up.status_code == 200
        body = r_up.json()
        assert body["status"] == "ingested"
        uploaded_slug = body["document"]["slug"]
        assert body["document"]["page_count"] >= 1
        assert body["document"]["category"] == "gastat_real_data"
        assert (POLICY_DOCS_DIR / f"{uploaded_slug}.pdf").exists()

        # Verify invalid non-PDF rejected cleanly with 400
        r_bad = client.post(
            "/api/v1/policy-docs/upload",
            files={"file": ("not_a_pdf.txt", b"hello world", "text/plain")},
        )
        assert r_bad.status_code == 400
    finally:
        if uploaded_slug:
            temp_pdf = POLICY_DOCS_DIR / f"{uploaded_slug}.pdf"
            if temp_pdf.exists():
                temp_pdf.unlink()
        CORPUS_INDEX_PATH.write_text(original_corpus, encoding="utf-8")
        _load_corpus_raw.cache_clear()
        assert len(json.loads(CORPUS_INDEX_PATH.read_text(encoding="utf-8"))) >= 30


def test_entity_vector_map_and_intelligence_endpoints():
    client = TestClient(app)
    r_map = client.get("/api/v1/policy-docs/vision2030/vector-map")
    assert r_map.status_code == 200
    payload = r_map.json()
    assert payload["stats"]["total_entities"] == 48
    assert payload["stats"]["vocab_size"] > 100
    assert len(payload["nodes"]) == 48
    for node in payload["nodes"]:
        assert -1.0 <= node["x"] <= 1.0
        assert -1.0 <= node["y"] <= 1.0
        assert len(node["top_neighbors"]) == 5

    # Verify slash-containing and standard entity codes resolve cleanly via query param
    for code in ("MoF / NDMC", "FSDP", "SRC", "OPEC+"):
        r_ent = client.get("/api/v1/policy-docs/vision2030/entity-intelligence", params={"code": code})
        assert r_ent.status_code == 200, f"Failed for code={code}"
        dossier = r_ent.json()
        assert dossier["entity"]["code"] == code
        assert len(dossier["vector_neighbors"]) == 6
        assert dossier["macro_bridge"]["engine_id"] in {
            "debt_dsa",
            "oil_sovereign",
            "solow",
            "fx_peg",
            "taylor_nk",
            "io_sectors",
        }
        assert len(dossier["suggested_queries"]) == 3

    r_missing = client.get("/api/v1/policy-docs/vision2030/entity-intelligence", params={"code": "NONEXISTENT_999"})
    assert r_missing.status_code == 404

