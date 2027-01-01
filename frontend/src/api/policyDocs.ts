export interface NormalizedRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DocCitation {
  id: string;
  doc_slug: string;
  page: number;
  rects: NormalizedRect[];
  exact_quote: string;
  kind: "target" | "actual" | "baseline" | "policy" | "user_note" | "search";
  vintage?: string;
  kpi_code?: string;
}

export interface DocOutlineItem {
  id: string;
  title_ar: string;
  title_en: string;
  page: number;
  tag: string;
}

export type DocCategory =
  | "vision_core"
  | "vrp_reports"
  | "fiscal_monetary"
  | "gastat_real_data"
  | "markets_intl";

export interface PolicyDocumentMeta {
  slug: string;
  filename: string;
  title_en: string;
  title_ar: string;
  publisher: string;
  doc_type: string;
  category?: DocCategory;
  language: "ar" | "en" | string;
  fiscal_year_label: string;
  publication_date: string;
  source_url: string;
  sha256_hash: string;
  file_size_bytes: number;
  page_count: number;
  verdict_summary: { ok: number; degraded: number; needs_ocr: number };
  file_available: boolean;
  outline: DocOutlineItem[];
}

export interface PolicyPageDetail {
  doc_slug: string;
  title_en: string;
  title_ar: string;
  page_number: number;
  width_pt: number;
  height_pt: number;
  verdict: string;
  extractor_used: string;
  text: string;
  linked_kpis: VisionKpi[];
}

export interface PolicySearchHit {
  citation_id: string;
  doc_slug: string;
  doc_title_en: string;
  doc_title_ar: string;
  language: string;
  fiscal_year_label: string;
  page_number: number;
  verdict: string;
  rrf_score: number;
  lexical_score: number;
  trigram_score: number;
  snippet: string;
  bbox_norm: NormalizedRect[];
}

export interface PolicySearchResponse {
  query: string;
  normalized_query: string;
  total_hits: number;
  hits: PolicySearchHit[];
}

export interface VisionKpi {
  code: string;
  taxonomy_code: string;
  vrp_code: string;
  name_en: string;
  name_ar: string;
  unit: string;
  polarity: "higher_is_better" | "lower_is_better";
  baseline_year: number;
  baseline_value: number;
  latest_actual: number;
  latest_period: string;
  interim_2025_target: number;
  target_year: number;
  target_value: number;
  is_revised_target: boolean;
  methodology_note?: string;
  vintage_label: string;
  owner_entity: string;
  tasi_sectors: string[];
  tasi_tickers: string[];
  macro_indicator_codes: string[];
  note_ar: string;
  note_en: string;
  progress_pct: number;
  elapsed_pace_pct: number;
  remaining_gap: number;
  pace_status: "surpassed" | "ahead_of_pace" | "on_track" | "behind_pace";
  citations: DocCitation[];
}

export interface VisionKpiResponse {
  summary: {
    total: number;
    surpassed: number;
    ahead_of_pace: number;
    on_track: number;
    behind_pace: number;
  };
  kpis: VisionKpi[];
}

export interface VisionTaxonomyL2 {
  code: string;
  name_en: string;
  name_ar: string;
  vrps: string[];
  tasi_sectors: string[];
  default_citation: { doc_slug: string; page: number };
}

export interface VisionTaxonomyTheme {
  code: string;
  name_en: string;
  name_ar: string;
  l2_objectives: VisionTaxonomyL2[];
}

export type EntityMonitorCategory =
  | "all"
  | "vrp"
  | "national_strategy"
  | "authority"
  | "development_fund"
  | "intl_monitor";

export interface VisionVrpItem {
  code: string;
  entity_type?: "vrp" | "national_strategy" | string;
  phase3_status?: "active" | "completed" | string;
  name_ar: string;
  name_en: string;
  direct_l3: number;
  indirect_l3: number;
  report_cadence_ar?: string;
  report_cadence_en?: string;
  key_metrics_ar?: string;
  key_metrics_en?: string;
  doc_slugs?: string[];
  tasi_tickers: string[];
}

export interface MacroAuthorityItem {
  code: string;
  entity_type?: "economic_authority" | "sector_regulator" | "development_fund" | "intl_monitor" | string;
  name_ar: string;
  name_en: string;
  role_ar: string;
  role_en: string;
  report_cadence_ar?: string;
  report_cadence_en?: string;
  key_metrics_ar?: string;
  key_metrics_en?: string;
  doc_slugs: string[];
  tasi_tickers: string[];
}

export interface VisionTaxonomy {
  code: string;
  name_en: string;
  name_ar: string;
  description_en: string;
  description_ar: string;
  phase3_note_ar: string;
  phase3_note_en: string;
  themes: VisionTaxonomyTheme[];
  vrps: VisionVrpItem[];
  macro_authorities?: MacroAuthorityItem[];
}

export interface PolicyAnnotation {
  id: string;
  document_slug: string;
  page_number: number;
  bbox_norm: NormalizedRect[];
  annotation_type: "highlight" | "note" | "bookmark" | "flag_error";
  title: string;
  body: string;
  quote?: string;
  kpi_code?: string | null;
  tags: string[];
  review_status: "to_review" | "verified" | "flagged";
  created_at: string;
}

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(typeof body.detail === "string" ? body.detail : res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface EntityVectorNeighbor {
  code: string;
  name_ar: string;
  name_en: string;
  bucket: Exclude<EntityMonitorCategory, "all">;
  similarity: number;
  shared_tickers: string[];
  shared_docs: string[];
}

export interface EntityVectorNode {
  code: string;
  bucket: Exclude<EntityMonitorCategory, "all">;
  phase3_status: string;
  name_ar: string;
  name_en: string;
  x: number;
  y: number;
  mention_pages: number;
  doc_count: number;
  kpi_count: number;
  top_neighbors: EntityVectorNeighbor[];
}

export interface EntityVectorMapResponse {
  stats: {
    total_entities: number;
    total_docs: number;
    total_pages: number;
    vocab_size: number;
    embedding_dim: number;
    method: string;
  };
  nodes: EntityVectorNode[];
}

export interface EntityEvidenceHit {
  doc_slug: string;
  doc_title_ar: string;
  doc_title_en: string;
  category: DocCategory;
  fiscal_year_label: string;
  page_number: number;
  score: number;
  snippet: string;
  bbox_norm: NormalizedRect[];
}

export interface EntityMacroBridge {
  engine_id: "debt_dsa" | "oil_sovereign" | "solow" | "fx_peg" | "taylor_nk" | "io_sectors";
  label_ar: string;
  label_en: string;
  rationale_ar: string;
  rationale_en: string;
}

export interface EntityIntelligenceResponse {
  entity: {
    code: string;
    bucket: Exclude<EntityMonitorCategory, "all">;
    phase3_status: string;
    name_ar: string;
    name_en: string;
    role_ar: string;
    role_en: string;
    cadence_ar: string;
    cadence_en: string;
    metrics_ar: string;
    metrics_en: string;
    doc_slugs: string[];
    tasi_tickers: string[];
    x: number;
    y: number;
  };
  corpus_footprint: {
    mention_pages: number;
    doc_count: number;
    total_corpus_docs: number;
    total_corpus_pages: number;
    category_distribution: Record<DocCategory, number>;
    top_documents: Array<{
      slug: string;
      title_ar: string;
      title_en: string;
      category: DocCategory;
      fiscal_year_label: string;
      language: string;
      mention_pages: number;
    }>;
  };
  vector_neighbors: EntityVectorNeighbor[];
  evidence_hits: EntityEvidenceHit[];
  linked_kpis: VisionKpi[];
  kpi_avg_progress: number | null;
  macro_bridge: EntityMacroBridge;
  suggested_queries: Array<{
    label_ar: string;
    label_en: string;
    query_ar: string;
    query_en: string;
  }>;
}

export const policyDocsApi = {
  listDocuments: () => req<{ count: number; documents: PolicyDocumentMeta[] }>("/api/v1/policy-docs/documents"),
  pdfFileUrl: (slug: string) => `/api/v1/policy-docs/documents/${encodeURIComponent(slug)}/file`,
  getPage: (slug: string, page: number) =>
    req<PolicyPageDetail>(`/api/v1/policy-docs/documents/${encodeURIComponent(slug)}/pages/${page}`),
  search: (payload: { query: string; doc_slugs?: string[]; limit?: number }) =>
    req<PolicySearchResponse>("/api/v1/policy-docs/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  getTaxonomy: () => req<VisionTaxonomy>("/api/v1/policy-docs/vision2030/taxonomy"),
  getVectorMap: () => req<EntityVectorMapResponse>("/api/v1/policy-docs/vision2030/vector-map"),
  getEntityIntelligence: (code: string) =>
    req<EntityIntelligenceResponse>(
      `/api/v1/policy-docs/vision2030/entity-intelligence?code=${encodeURIComponent(code)}`
    ),
  getKpis: (params?: { vrp?: string; pace_status?: string; taxonomy_code?: string }) => {
    const qs = new URLSearchParams();
    if (params?.vrp) qs.set("vrp", params.vrp);
    if (params?.pace_status) qs.set("pace_status", params.pace_status);
    if (params?.taxonomy_code) qs.set("taxonomy_code", params.taxonomy_code);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return req<VisionKpiResponse>(`/api/v1/policy-docs/vision2030/kpis${suffix}`);
  },
  listAnnotations: (params?: { document_slug?: string; review_status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.document_slug) qs.set("document_slug", params.document_slug);
    if (params?.review_status) qs.set("review_status", params.review_status);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return req<{ count: number; annotations: PolicyAnnotation[] }>(`/api/v1/policy-docs/annotations${suffix}`);
  },
  createAnnotation: (payload: {
    document_slug: string;
    page_number: number;
    annotation_type: "highlight" | "note" | "bookmark" | "flag_error";
    title?: string;
    body: string;
    quote?: string;
    kpi_code?: string | null;
    tags?: string[];
    review_status?: "to_review" | "verified" | "flagged";
  }) =>
    req<PolicyAnnotation>("/api/v1/policy-docs/annotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  updateAnnotationStatus: (id: string, review_status: "to_review" | "verified" | "flagged") =>
    req<PolicyAnnotation>(`/api/v1/policy-docs/annotations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ review_status }),
    }),
  deleteAnnotation: (id: string) =>
    req<void>(`/api/v1/policy-docs/annotations/${encodeURIComponent(id)}`, { method: "DELETE" }),
  uploadDocument: async (formData: FormData): Promise<{ status: string; document: PolicyDocumentMeta }> => {
    const res = await fetch("/api/v1/policy-docs/upload", {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(typeof body.detail === "string" ? body.detail : res.statusText);
    }
    return res.json();
  },
};
