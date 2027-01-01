"""FastAPI endpoints for Saudi Vision 2030 & Policy Document Intelligence (/api/v1/policy-docs/*).

Supports RFC 9110 HTTP Byte-Range (206 Partial Content) streaming for large PDFs,
bilingual Arabic/English RRF hybrid search, Thriving Economy taxonomy & KPIs,
and researcher review queue annotations.
"""

from __future__ import annotations

import os
import re
from typing import Literal

from fastapi import APIRouter, File, Form, HTTPException, Query, Request, Response, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.economics.policy_docs import (
    create_annotation,
    delete_annotation,
    get_document_page,
    get_entity_intelligence,
    get_entity_vector_map,
    get_policy_document_path,
    get_vision_taxonomy,
    ingest_local_pdf,
    list_annotations,
    list_policy_documents,
    list_vision_kpis,
    search_policy_corpus,
    update_annotation_status,
)

router = APIRouter(prefix="/api/v1/policy-docs", tags=["policy-docs"])

_RANGE_RE = re.compile(r"bytes=(\d*)-(\d*)")


class PolicySearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=300)
    doc_slugs: list[str] | None = None
    limit: int = Field(default=20, ge=1, le=50)


class CreateAnnotationRequest(BaseModel):
    document_slug: str
    page_number: int = Field(ge=1)
    bbox_norm: list[dict] | None = None
    annotation_type: Literal["highlight", "note", "bookmark", "flag_error"] = "note"
    title: str | None = None
    body: str = Field(min_length=1, max_length=4000)
    quote: str | None = None
    kpi_code: str | None = None
    tags: list[str] = Field(default_factory=list)
    review_status: Literal["to_review", "verified", "flagged"] = "to_review"


class UpdateAnnotationStatusRequest(BaseModel):
    review_status: Literal["to_review", "verified", "flagged"]


@router.get("/documents")
async def get_documents() -> dict:
    docs = list_policy_documents()
    return {"count": len(docs), "documents": docs}


@router.post("/upload")
async def upload_policy_document(
    file: UploadFile = File(...),
    category: str = Form("gastat_real_data"),
    language: str = Form("ar"),
    title: str | None = Form(None),
    publisher: str = Form("Local Upload"),
) -> dict:
    """Upload and index a local PDF (e.g. WAF-protected GASTAT, Tadawul, or Monsha'at report)."""
    raw_bytes = await file.read()
    try:
        doc_meta = ingest_local_pdf(
            filename=file.filename or "document.pdf",
            raw_bytes=raw_bytes,
            title_en=title,
            title_ar=title,
            category=category,
            language=language,
            publisher=publisher,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"status": "ingested", "document": doc_meta}


@router.get("/documents/{slug}/file")
async def stream_document_pdf(slug: str, request: Request) -> Response:
    """RFC 9110 Byte-Range (206 Partial Content) PDF streamer for instant pdf.js page-1 rendering."""
    resolved = get_policy_document_path(slug)
    if resolved is None:
        raise HTTPException(status_code=404, detail=f"Policy document '{slug}' not found.")
    fpath, meta = resolved
    file_size = os.path.getsize(fpath)
    etag = f'"{meta["sha256_hash"][:16]}"'

    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag, "Accept-Ranges": "bytes"})

    range_header = request.headers.get("range")
    start = 0
    end = file_size - 1
    status_code = 200

    if range_header:
        m = _RANGE_RE.match(range_header.strip())
        if m:
            s_str, e_str = m.groups()
            if s_str:
                start = int(s_str)
            if e_str:
                end = min(int(e_str), file_size - 1)
            elif not s_str and e_str:
                # suffix range
                suffix_len = int(e_str)
                start = max(0, file_size - suffix_len)
            if start >= file_size or start > end:
                raise HTTPException(
                    status_code=416,
                    detail="Requested Range Not Satisfiable",
                    headers={"Content-Range": f"bytes */{file_size}"},
                )
            status_code = 206

    content_length = end - start + 1

    def _file_iterator(chunk_size: int = 256 * 1024):
        with open(fpath, "rb") as f:
            f.seek(start)
            remaining = content_length
            while remaining > 0:
                chunk = f.read(min(chunk_size, remaining))
                if not chunk:
                    break
                remaining -= len(chunk)
                yield chunk

    headers = {
        "Accept-Ranges": "bytes",
        "Content-Length": str(content_length),
        "Content-Disposition": f'inline; filename="{fpath.name}"',
        "ETag": etag,
        "Cache-Control": "public, max-age=86400",
    }
    if status_code == 206:
        headers["Content-Range"] = f"bytes {start}-{end}/{file_size}"

    return StreamingResponse(
        _file_iterator(),
        status_code=status_code,
        media_type="application/pdf",
        headers=headers,
    )


@router.get("/documents/{slug}/pages/{page_number}")
async def read_document_page(slug: str, page_number: int) -> dict:
    page = get_document_page(slug, page_number)
    if page is None:
        raise HTTPException(status_code=404, detail="Page not found.")
    return page


@router.post("/search")
async def search_documents(payload: PolicySearchRequest) -> dict:
    return search_policy_corpus(
        query=payload.query,
        doc_slugs=payload.doc_slugs,
        limit=payload.limit,
    )


@router.get("/vision2030/taxonomy")
async def read_vision_taxonomy() -> dict:
    return get_vision_taxonomy()


@router.get("/vision2030/vector-map")
async def read_entity_vector_map() -> dict:
    """Return 2D SVD coordinates and semantic cosine-similarity neighbors across all 48 monitored entities."""
    return get_entity_vector_map()


@router.get("/vision2030/entity-intelligence")
async def read_entity_intelligence(code: str = Query(..., min_length=1, max_length=80)) -> dict:
    """Return interactive vectorized dossier, corpus evidence, KPIs, and Macro Simulator bridge for an entity."""
    dossier = get_entity_intelligence(code)
    if dossier is None:
        raise HTTPException(status_code=404, detail=f"Monitored entity '{code}' not found.")
    return dossier


@router.get("/vision2030/kpis")
async def read_vision_kpis(
    vrp: str | None = Query(default=None),
    pace_status: str | None = Query(default=None),
    taxonomy_code: str | None = Query(default=None),
) -> dict:
    return list_vision_kpis(vrp=vrp, pace_status=pace_status, taxonomy_code=taxonomy_code)


@router.get("/annotations")
async def get_annotations(
    document_slug: str | None = Query(default=None),
    review_status: str | None = Query(default=None),
) -> dict:
    items = list_annotations(document_slug=document_slug, review_status=review_status)
    return {"count": len(items), "annotations": items}


@router.post("/annotations")
async def add_annotation(payload: CreateAnnotationRequest) -> dict:
    return create_annotation(payload.model_dump())


@router.patch("/annotations/{annotation_id}")
async def patch_annotation(annotation_id: str, payload: UpdateAnnotationStatusRequest) -> dict:
    updated = update_annotation_status(annotation_id, payload.review_status)
    if updated is None:
        raise HTTPException(status_code=404, detail="Annotation not found.")
    return updated


@router.delete("/annotations/{annotation_id}", status_code=204)
async def remove_annotation(annotation_id: str) -> Response:
    ok = delete_annotation(annotation_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Annotation not found.")
    return Response(status_code=204)
