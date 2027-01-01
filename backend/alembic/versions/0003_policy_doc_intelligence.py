"""Add Vision 2030 & Policy Document Intelligence tables, Arabic normalization, and hybrid search indexes.

Revision ID: 0003_policy_doc_intelligence
Revises: 0002_economics_core
Create Date: 2027-01-01
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0003_policy_doc_intelligence"
down_revision = "0002_economics_core"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm;")
    op.execute(
        """
        DO $$
        BEGIN
            CREATE EXTENSION IF NOT EXISTS vector;
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'pgvector extension not available; lexical + pg_trgm search remains active.';
        END $$;
        """
    )

    op.execute(
        """
        CREATE OR REPLACE FUNCTION normalize_ar(input text)
        RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
          SELECT regexp_replace(
            translate(
              regexp_replace(
                input,
                E'[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]', '', 'g'
              ),
              'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩',
              'اااايهوء0123456789'
            ),
            '\\s+', ' ', 'g'
          );
        $$;
        """
    )

    op.create_table(
        "document_pages",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("document_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("economic_documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("page_number", sa.Integer(), nullable=False),
        sa.Column("width_pt", sa.Double(), nullable=False, server_default="595.0"),
        sa.Column("height_pt", sa.Double(), nullable=False, server_default="842.0"),
        sa.Column("verdict", sa.String(length=24), nullable=False, server_default="ok"),
        sa.Column("extractor_used", sa.String(length=32), nullable=False, server_default="pypdfium2"),
        sa.Column("raw_text", sa.Text(), nullable=False, server_default=""),
        sa.Column("has_tables", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("has_charts", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.UniqueConstraint("document_id", "page_number", name="uq_doc_pages_doc_page"),
    )
    op.create_index("ix_document_pages_doc", "document_pages", ["document_id", "page_number"])

    op.create_table(
        "document_sections",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("document_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("economic_documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("parent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("document_sections.id", ondelete="SET NULL"), nullable=True),
        sa.Column("level", sa.SmallInteger(), nullable=False, server_default="1"),
        sa.Column("heading_en", sa.Text(), nullable=True),
        sa.Column("heading_ar", sa.Text(), nullable=True),
        sa.Column("page_start", sa.Integer(), nullable=False),
        sa.Column("page_end", sa.Integer(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
    )

    op.create_table(
        "document_chunks",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("document_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("economic_documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("section_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("document_sections.id", ondelete="SET NULL"), nullable=True),
        sa.Column("chunk_type", sa.String(length=32), nullable=False, server_default="paragraph"),
        sa.Column("lang", sa.String(length=16), nullable=False, server_default="mixed"),
        sa.Column("page_start", sa.Integer(), nullable=False),
        sa.Column("page_end", sa.Integer(), nullable=False),
        sa.Column("bbox_norm", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("section_title", sa.Text(), nullable=True),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("table_html", sa.Text(), nullable=True),
        sa.Column("table_headers", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.execute(
        """
        ALTER TABLE document_chunks
        ADD COLUMN content_norm text GENERATED ALWAYS AS (normalize_ar(lower(content))) STORED,
        ADD COLUMN fts_ar tsvector GENERATED ALWAYS AS (
            to_tsvector('simple', normalize_ar(coalesce(section_title, '') || ' ' || content))
        ) STORED,
        ADD COLUMN fts_en tsvector GENERATED ALWAYS AS (
            to_tsvector('english', coalesce(section_title, '') || ' ' || content)
        ) STORED;
        """
    )
    op.execute("CREATE INDEX idx_doc_chunks_fts_ar ON document_chunks USING gin (fts_ar);")
    op.execute("CREATE INDEX idx_doc_chunks_fts_en ON document_chunks USING gin (fts_en);")
    op.execute("CREATE INDEX idx_doc_chunks_trgm ON document_chunks USING gin (content_norm gin_trgm_ops);")
    op.create_index("ix_doc_chunks_doc_page", "document_chunks", ["document_id", "page_start"])

    op.create_table(
        "taxonomy_nodes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(length=64), nullable=False, unique=True),
        sa.Column("node_type", sa.String(length=32), nullable=False),
        sa.Column("parent_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("taxonomy_nodes.id", ondelete="SET NULL"), nullable=True),
        sa.Column("name_en", sa.String(length=255), nullable=False),
        sa.Column("name_ar", sa.String(length=255), nullable=False),
        sa.Column("description_en", sa.Text(), nullable=True),
        sa.Column("description_ar", sa.Text(), nullable=True),
    )

    op.create_table(
        "taxonomy_links",
        sa.Column("source_node_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("taxonomy_nodes.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("target_node_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("taxonomy_nodes.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("relation_type", sa.String(length=32), primary_key=True),
    )

    op.create_table(
        "policy_kpis",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("code", sa.String(length=64), nullable=False, unique=True),
        sa.Column("taxonomy_code", sa.String(length=64), nullable=True),
        sa.Column("vrp_code", sa.String(length=64), nullable=True),
        sa.Column("name_en", sa.String(length=255), nullable=False),
        sa.Column("name_ar", sa.String(length=255), nullable=False),
        sa.Column("unit", sa.String(length=32), nullable=False),
        sa.Column("polarity", sa.String(length=24), nullable=False, server_default="higher_is_better"),
        sa.Column("baseline_year", sa.Integer(), nullable=False, server_default="2016"),
        sa.Column("baseline_value", sa.Double(), nullable=False),
        sa.Column("target_year", sa.Integer(), nullable=False, server_default="2030"),
        sa.Column("target_value", sa.Double(), nullable=False),
        sa.Column("is_revised_target", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="on_track"),
        sa.Column("owner_entity", sa.String(length=128), nullable=True),
        sa.Column("tasi_sectors", postgresql.ARRAY(sa.Text()), nullable=False, server_default=sa.text("'{}'::text[]")),
        sa.Column("tasi_tickers", postgresql.ARRAY(sa.Text()), nullable=False, server_default=sa.text("'{}'::text[]")),
        sa.Column("macro_indicator_codes", postgresql.ARRAY(sa.Text()), nullable=False, server_default=sa.text("'{}'::text[]")),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
    )

    op.create_table(
        "policy_kpi_observations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("kpi_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("policy_kpis.id", ondelete="CASCADE"), nullable=False),
        sa.Column("period_label", sa.String(length=32), nullable=False),
        sa.Column("value", sa.Double(), nullable=False),
        sa.Column("vintage_label", sa.String(length=64), nullable=False),
        sa.Column("observation_type", sa.String(length=24), nullable=False, server_default="actual"),
        sa.Column("source_document_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("economic_documents.id", ondelete="SET NULL"), nullable=True),
        sa.Column("source_page", sa.Integer(), nullable=True),
        sa.Column("bbox_norm", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.UniqueConstraint("kpi_id", "period_label", "observation_type", "vintage_label", name="uq_policy_kpi_obs"),
    )

    op.create_table(
        "evidence_claims",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("document_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("economic_documents.id", ondelete="CASCADE"), nullable=False),
        sa.Column("chunk_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("document_chunks.id", ondelete="SET NULL"), nullable=True),
        sa.Column("kpi_code", sa.String(length=64), nullable=True),
        sa.Column("taxonomy_code", sa.String(length=64), nullable=True),
        sa.Column("claim_text_en", sa.Text(), nullable=False),
        sa.Column("claim_text_ar", sa.Text(), nullable=True),
        sa.Column("quote_verbatim", sa.Text(), nullable=False),
        sa.Column("page_number", sa.Integer(), nullable=False),
        sa.Column("bbox_norm", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'[]'::jsonb")),
        sa.Column("verification_status", sa.String(length=24), nullable=False, server_default="verified"),
    )

    op.create_table(
        "research_annotations",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("document_slug", sa.String(length=128), nullable=False, index=True),
        sa.Column("page_number", sa.Integer(), nullable=False),
        sa.Column("bbox_norm", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("annotation_type", sa.String(length=24), nullable=False, server_default="note"),
        sa.Column("title", sa.String(length=255), nullable=True),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("quote", sa.Text(), nullable=True),
        sa.Column("kpi_code", sa.String(length=64), nullable=True),
        sa.Column("tags", postgresql.ARRAY(sa.Text()), nullable=False, server_default=sa.text("'{}'::text[]")),
        sa.Column("review_status", sa.String(length=24), nullable=False, server_default="to_review"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("research_annotations")
    op.drop_table("evidence_claims")
    op.drop_table("policy_kpi_observations")
    op.drop_table("policy_kpis")
    op.drop_table("taxonomy_links")
    op.drop_table("taxonomy_nodes")
    op.drop_index("ix_doc_chunks_doc_page", table_name="document_chunks")
    op.drop_table("document_chunks")
    op.drop_table("document_sections")
    op.drop_index("ix_document_pages_doc", table_name="document_pages")
    op.drop_table("document_pages")
    op.execute("DROP FUNCTION IF EXISTS normalize_ar(text);")
