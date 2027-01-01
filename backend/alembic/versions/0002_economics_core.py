"""Add bitemporal economics core tables (country_profiles, economic_documents, economic_observations, policy_events).

Revision ID: 0002_economics_core
Revises: 0001_initial_schema
Create Date: 2027-01-01
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0002_economics_core"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "country_profiles",
        sa.Column("iso3", sa.String(length=8), primary_key=True),
        sa.Column("name_en", sa.String(length=128), nullable=False),
        sa.Column("name_ar", sa.String(length=128), nullable=False),
        sa.Column("currency", sa.String(length=8), nullable=False),
        sa.Column("exchange_regime", sa.String(length=32), nullable=False),
        sa.Column("swf_name", sa.String(length=128), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )

    op.create_table(
        "economic_documents",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False, unique=True),
        sa.Column("country_iso3", sa.String(length=8), sa.ForeignKey("country_profiles.iso3", ondelete="CASCADE"), nullable=False),
        sa.Column("publisher", sa.String(length=64), nullable=False),
        sa.Column("doc_type", sa.String(length=64), nullable=False),
        sa.Column("title_en", sa.String(length=255), nullable=False),
        sa.Column("title_ar", sa.String(length=255), nullable=True),
        sa.Column("publication_date", sa.Date(), nullable=False),
        sa.Column("fiscal_year_label", sa.String(length=64), nullable=True),
        sa.Column("language", sa.String(length=16), nullable=False, server_default="en"),
        sa.Column("source_url", sa.Text(), nullable=True),
        sa.Column("local_blob_path", sa.Text(), nullable=True),
        sa.Column("extracted_assumptions", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("reconciliation_passed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("human_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("superseded_by_doc_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("economic_documents.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_economic_documents_sha256", "economic_documents", ["sha256_hash"], unique=True)
    op.create_index("ix_economic_documents_country", "economic_documents", ["country_iso3"])

    op.create_table(
        "economic_observations",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("country_iso3", sa.String(length=8), sa.ForeignKey("country_profiles.iso3", ondelete="CASCADE"), nullable=False),
        sa.Column("indicator_code", sa.String(length=64), nullable=False),
        sa.Column("period_start", sa.Date(), nullable=False),
        sa.Column("period_end", sa.Date(), nullable=False),
        sa.Column("frequency", sa.String(length=8), nullable=False, server_default="Q"),
        sa.Column("value_numeric", sa.Double(), nullable=False),
        sa.Column("unit_code", sa.String(length=32), nullable=False),
        sa.Column("gdp_scope", sa.String(length=24), nullable=False, server_default="total"),
        sa.Column("adjustment_flag", sa.String(length=16), nullable=False, server_default="NSA"),
        sa.Column("obs_status", sa.String(length=24), nullable=False, server_default="actual"),
        sa.Column("vintage_date", sa.Date(), nullable=False),
        sa.Column("source_doc_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("economic_documents.id", ondelete="SET NULL"), nullable=True),
        sa.Column("source_page_no", sa.Integer(), nullable=True),
        sa.Column("source_bbox", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("ingested_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint(
            "country_iso3",
            "indicator_code",
            "period_start",
            "vintage_date",
            "gdp_scope",
            "obs_status",
            name="uq_econ_obs_bitemporal",
        ),
    )
    op.create_index(
        "ix_econ_obs_country_ind_period",
        "economic_observations",
        ["country_iso3", "indicator_code", "period_start"],
    )

    op.create_table(
        "policy_events",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("country_iso3", sa.String(length=8), sa.ForeignKey("country_profiles.iso3", ondelete="CASCADE"), nullable=False),
        sa.Column("event_date", sa.Date(), nullable=False),
        sa.Column("category", sa.String(length=32), nullable=False),
        sa.Column("title_en", sa.String(length=255), nullable=False),
        sa.Column("title_ar", sa.String(length=255), nullable=True),
        sa.Column("source_doc_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("economic_documents.id", ondelete="SET NULL"), nullable=True),
        sa.Column("metadata", postgresql.JSONB(astext_type=sa.Text()), nullable=False, server_default=sa.text("'{}'::jsonb")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_policy_events_country_date", "policy_events", ["country_iso3", "event_date"])


def downgrade() -> None:
    op.drop_index("ix_policy_events_country_date", table_name="policy_events")
    op.drop_table("policy_events")
    op.drop_index("ix_econ_obs_country_ind_period", table_name="economic_observations")
    op.drop_table("economic_observations")
    op.drop_index("ix_economic_documents_country", table_name="economic_documents")
    op.drop_index("ix_economic_documents_sha256", table_name="economic_documents")
    op.drop_table("economic_documents")
    op.drop_table("country_profiles")
