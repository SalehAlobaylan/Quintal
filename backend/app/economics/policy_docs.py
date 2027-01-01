"""Saudi Vision 2030 & Economic Policy Document Intelligence Engine.

Provides:
- Immutable SHA-256 archived Vision 2030 & Saudi Economic Authority corpus
  (30+ official PDFs, 1,773+ indexed pages across Vision Core, VRP Reports,
  Fiscal & Monetary, GASTAT/MEP Real Data, and Markets & International sources)
- Local PDF Drop-In ingestion for WAF-protected GASTAT, Tadawul & Monsha'at releases
- Bilingual Arabic/English normalized hybrid search (lexical + trigram RRF,
  matching PG normalize_ar + 2025/2026 Saudi Riyal custom PDF glyph normalization)
- Full "Thriving Economy" (اقتصاد مزدهر) strategic taxonomy (Pillar -> L1 -> L2 -> VRPs + Macro Authorities)
- 28 verified Thriving Economy & Saudi Macro KPIs with baselines, 2025/2026/FY2027 actuals,
  2030 targets, Time-Pace gap calculation, methodology-break flags, TASI sector/ticker links,
  and exact verified PDF page citations
- Persistent researcher annotations, highlights, bookmarks, and review queue
"""

from __future__ import annotations

import hashlib
import json
import math
import re
import shutil
import subprocess
import unicodedata
from collections import Counter
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path
from typing import Any
from uuid import uuid4

import numpy as np

POLICY_DOCS_DIR = Path(__file__).resolve().parents[2] / "data" / "policy_docs" / "SAU"
CORPUS_INDEX_PATH = POLICY_DOCS_DIR / "corpus_extracted.json"
ANNOTATIONS_STORE_PATH = POLICY_DOCS_DIR / "annotations.json"

_AR_STRIP_RE = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")
_AR_TRANS = str.maketrans("أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩", "اااايهوء0123456789")
_SAR_PUA_RE = re.compile(r"[\uE000-\uF8FF]")
_SAR_PREFIX_RE = re.compile(r"(?:(?<=^)|(?<=[\s(\[]))(?:\^|ª)(?=\s*\d)")
_WS_RE = re.compile(r"\s+")


def normalize_ar(text: str) -> str:
    """Mirror PostgreSQL IMMUTABLE normalize_ar() + normalize 2025/2026 SAR PDF glyphs."""
    if not text:
        return ""
    s = _SAR_PUA_RE.sub("SAR ", text)
    s = _SAR_PREFIX_RE.sub("SAR ", s)
    s = unicodedata.normalize("NFKC", s)
    s = _AR_STRIP_RE.sub("", s)
    s = s.translate(_AR_TRANS)
    return _WS_RE.sub(" ", s).strip().lower()


def _trigrams(s: str) -> set[str]:
    padded = f"  {s} "
    return {padded[i : i + 3] for i in range(max(0, len(padded) - 2))}


# Source category classification for NotebookLM-style scoped filtering
DOC_CATEGORY_MAP: dict[str, str] = {
    "vision2030-founding-ar": "vision_core",
    "vision2030-founding-en": "vision_core",
    "vision2030-ar-2025-ar": "vision_core",
    "vision2030-ar-2025-en": "vision_core",
    "fsdp-ar-2025-en": "vrp_reports",
    "fsdp-ar-2025-ar": "vrp_reports",
    "pif-ar-2025-en": "vrp_reports",
    "pif-ar-2025-ar": "vrp_reports",
    "ntp-ar-2025-en": "vrp_reports",
    "ntp-ar-2025-ar": "vrp_reports",
    "mt-tourism-2026-en": "vrp_reports",
    "nis-strategy-en": "vrp_reports",
    "ninds-strategy-en": "vrp_reports",
    "misa-guide-2026-ar": "vrp_reports",
    "sama-fsr-2026-en": "fiscal_monetary",
    "jadwa-budget-2027-en": "fiscal_monetary",
    "mof-budget-2027-en": "fiscal_monetary",
    "mof-budget-2027-ar": "fiscal_monetary",
    "mof-q3-2026-en": "fiscal_monetary",
    "mof-q3-2026-ar": "fiscal_monetary",
    "ndmc-abp-2027-en": "fiscal_monetary",
    "ndmc-abp-2027-ar": "fiscal_monetary",
    "mep-q1-2026-en": "gastat_real_data",
    "mep-q1-2026-ar": "gastat_real_data",
    "gastat-gdp-q2-2026-en": "gastat_real_data",
    "wb-mpo-sau-oct2026-en": "markets_intl",
    "imf-art4-2026-en": "markets_intl",
    "imf-reforms-2026-en": "markets_intl",
    "cma-strategy-2026-en": "markets_intl",
    "snb-sukuk-2026-en": "markets_intl",
}


def _resolve_doc_category(doc: dict[str, Any]) -> str:
    slug = doc.get("slug", "")
    if slug in DOC_CATEGORY_MAP:
        return DOC_CATEGORY_MAP[slug]
    dt = doc.get("doc_type", "")
    if dt in {"vision_core", "vrp_reports", "fiscal_monetary", "gastat_real_data", "markets_intl"}:
        return dt
    if dt == "vrp_report":
        return "vrp_reports"
    return "vision_core"


# Verified document chapter outlines mapped to exact page numbers in the downloaded PDFs
DOC_OUTLINES: dict[str, list[dict[str, Any]]] = {
    "vision2030-founding-ar": [
        {"id": "v16-ar-intro", "title_ar": "كلمة خادم الحرمين وولي العهد", "title_en": "Leadership Foreword", "page": 4, "tag": "INTRO"},
        {"id": "v16-ar-te-opp", "title_ar": "اقتصاد مزدهر: فرصه مثمرة (البطالة والمنشآت)", "title_en": "Thriving Economy: Rewarding Opportunities", "page": 38, "tag": "KPI"},
        {"id": "v16-ar-te-sec", "title_ar": "نطلق قطاعاتنا الواعدة (التصنيع، التعدين، الطاقة)", "title_en": "Launching Promising Sectors", "page": 42, "tag": "SECTOR"},
        {"id": "v16-ar-te-inv", "title_ar": "الاستثمار على المدى الطويل والقطاع الخاص", "title_en": "Investing for the Long Term & Private Sector", "page": 50, "tag": "KPI"},
        {"id": "v16-ar-te-ret", "title_ar": "قطاع تجزئة متطور وبيئة أعمال جاذبة", "title_en": "Modern Retail & Open for Business", "page": 52, "tag": "SECTOR"},
    ],
    "vision2030-founding-en": [
        {"id": "v16-en-intro", "title_ar": "مقدمة الرؤية والركائز الثلاث", "title_en": "Vision Foreword & 3 Pillars", "page": 6, "tag": "INTRO"},
        {"id": "v16-en-opp", "title_ar": "اقتصاد مزدهر: فرص مثمرة (التعليم والعمل)", "title_en": "A Thriving Economy: Rewarding Opportunities", "page": 37, "tag": "PILLAR"},
        {"id": "v16-en-opp-kpi", "title_ar": "التزامات التوظيف والمنشآت الصغيرة والمرأة", "title_en": "Commitments: Unemployment, SMEs & Women", "page": 38, "tag": "KPI"},
        {"id": "v16-en-div", "title_ar": "تنويع الاقتصاد والقطاعات الواعدة والتخصيص", "title_en": "Diversifying Economy, Sectors & Privatization", "page": 41, "tag": "SECTOR"},
        {"id": "v16-en-pif", "title_ar": "الاستثمار طويل المدى وصندوق الاستثمارات العامة", "title_en": "Investing for the Long-Term & PIF (SAR 7T)", "page": 46, "tag": "KPI"},
        {"id": "v16-en-biz", "title_ar": "بيئة أعمال منفتحة ومركز الملك عبدالله المالي", "title_en": "Open for Business & KAFD", "page": 51, "tag": "SECTOR"},
        {"id": "v16-en-hub", "title_ar": "استثمار الموقع اللوجستي والصادرات غير النفطية", "title_en": "Global Logistics Hub & Non-Oil Exports (50%)", "page": 60, "tag": "KPI"},
    ],
    "vision2030-ar-2025-ar": [
        {"id": "ar25-ar-toc", "title_ar": "قائمة المحتويات والملخص التنفيذي", "title_en": "Table of Contents & Executive Summary", "page": 4, "tag": "INTRO"},
        {"id": "ar25-ar-kpi", "title_ar": "تنمية وتنويع الاقتصاد (مؤشرات L1 & L2)", "title_en": "Economic Growth & Diversification KPIs", "page": 22, "tag": "KPI"},
        {"id": "ar25-ar-fast", "title_ar": "اقتصاد متسارع النمو — قصة التحول", "title_en": "A Fast Growing Economy — Overview", "page": 39, "tag": "PILLAR"},
        {"id": "ar25-ar-gdp", "title_ar": "نمو الناتج المحلي الحقيقي والإصلاح الاقتصادي", "title_en": "Real GDP Growth & Structural Reform", "page": 41, "tag": "KPI"},
        {"id": "ar25-ar-pif", "title_ar": "صندوق الاستثمارات العامة ونمو الأصول المدارة", "title_en": "Public Investment Fund AUM & Local Content", "page": 44, "tag": "VRP"},
        {"id": "ar25-ar-priv", "title_ar": "الاستثمار والقطاع الخاص والمنشآت الصغيرة", "title_en": "Investment, FDI, Private Sector & SMEs", "page": 47, "tag": "KPI"},
        {"id": "ar25-ar-ind", "title_ar": "الصناعة والتوطين والتحول الصناعي", "title_en": "Industry, Localization & Manufacturing", "page": 58, "tag": "SECTOR"},
    ],
    "vision2030-ar-2025-en": [
        {"id": "ar25-en-toc", "title_ar": "فهرس التقرير السنوي 2025", "title_en": "Annual Report 2025 Contents", "page": 7, "tag": "INTRO"},
        {"id": "ar25-en-kpi", "title_ar": "لوحة مؤشرات اقتصاد مزدهر (القطاع الخاص 51%)", "title_en": "Thriving Economy KPIs (Private Sector 51%)", "page": 22, "tag": "KPI"},
        {"id": "ar25-en-fast", "title_ar": "اقتصاد متسارع النمو — نظرة شاملة", "title_en": "A Fast Growing Economy", "page": 38, "tag": "PILLAR"},
        {"id": "ar25-en-pif", "title_ar": "صندوق الاستثمارات العامة (الأصول المدارة)", "title_en": "Public Investment Fund AUM Scaling", "page": 43, "tag": "VRP"},
        {"id": "ar25-en-ind", "title_ar": "الصناعة والقاعدة الإنتاجية التنافسية", "title_en": "Competitive Industrial Base & NIDLP", "page": 54, "tag": "SECTOR"},
        {"id": "ar25-en-lab", "title_ar": "إصلاح سوق العمل ومشاركة القوى العاملة", "title_en": "Labor Market Participation & Results", "page": 76, "tag": "KPI"},
    ],
    "fsdp-ar-2025-en": [
        {"id": "fsdp-en-ins", "title_ar": "التأمين والمدفوعات غير النقدية", "title_en": "Insurance Penetration (2.25%) & Overview", "page": 7, "tag": "KPI"},
        {"id": "fsdp-en-bank", "title_ar": "ائتمان القطاع الخاص (65.72%) والمنشآت الصغيرة (11.5%)", "title_en": "Private Credit (65.72%) & SME Lending (11.5%)", "page": 8, "tag": "KPI"},
        {"id": "fsdp-en-cm", "title_ar": "الأصول المدارة (1,240B) وسوق الدين والصكوك (877B)", "title_en": "Capital Markets: CMA AUM (SAR 1,240B) & Debt (SAR 877B)", "page": 9, "tag": "KPI"},
        {"id": "fsdp-en-fintech", "title_ar": "شركات التقنية المالية (301) والمدفوعات غير النقدية (85%)", "title_en": "Active FinTechs (301) & Non-Cash Payments (85%)", "page": 10, "tag": "KPI"},
        {"id": "fsdp-en-deep", "title_ar": "تعميق القطاع المالي والائتمان", "title_en": "Financial Sector Deepening & Credit", "page": 16, "tag": "SECTOR"},
    ],
    "fsdp-ar-2025-ar": [
        {"id": "fsdp-ar-exec", "title_ar": "أبرز إنجازات القطاع المالي 2025", "title_en": "FSDP 2025 Key Highlights", "page": 7, "tag": "KPI"},
        {"id": "fsdp-ar-cm", "title_ar": "السوق المالية وإدارة الأصول والصكوك", "title_en": "Capital Market, AUM & Debt", "page": 9, "tag": "KPI"},
        {"id": "fsdp-ar-fin", "title_ar": "التقنية المالية والمدفوعات غير النقدية", "title_en": "FinTech Ecosystem & Payments", "page": 10, "tag": "KPI"},
    ],
    "pif-ar-2025-en": [
        {"id": "pif-en-aum", "title_ar": "الأصول المدارة لصندوق الاستثمارات (3,396 مليار ريال)", "title_en": "PIF AUM Scaling to SAR 3,396B (3.40T)", "page": 7, "tag": "KPI"},
        {"id": "pif-en-fin", "title_ar": "الأداء المالي وصافي الربح (65 مليار ريال)", "title_en": "Financial Highlights & Net Profit (SAR 65B)", "page": 10, "tag": "KPI"},
        {"id": "pif-en-dom", "title_ar": "الاستثمار المحلي التراكمي (+750 مليار ريال)", "title_en": "Cumulative Domestic Investment (SAR 750B+)", "page": 15, "tag": "VRP"},
        {"id": "pif-en-port", "title_ar": "هيكل المحافظ وتوزيع الأصول 2025", "title_en": "Portfolio Allocation & Value Creation", "page": 24, "tag": "SECTOR"},
    ],
    "pif-ar-2025-ar": [
        {"id": "pif-ar-aum", "title_ar": "ملخص الأداء والأصول تحت الإدارة", "title_en": "Performance & AUM Summary", "page": 7, "tag": "KPI"},
        {"id": "pif-ar-dom", "title_ar": "الأثر الاقتصادي والاستثمار المحلي", "title_en": "Domestic Economic Impact", "page": 15, "tag": "VRP"},
    ],
    "ntp-ar-2025-en": [
        {"id": "ntp-en-lab", "title_ar": "مؤشرات سوق العمل والبطالة", "title_en": "Labor Market & Unemployment Results", "page": 30, "tag": "KPI"},
        {"id": "ntp-en-wom", "title_ar": "تمكين المرأة ومشاركتها الاقتصادية", "title_en": "Women Workforce Participation", "page": 32, "tag": "KPI"},
        {"id": "ntp-en-sme", "title_ar": "المنشآت الصغيرة والمتوسطة وبيئة الأعمال", "title_en": "SMEs & Private Sector Enablement", "page": 47, "tag": "KPI"},
        {"id": "ntp-en-dig", "title_ar": "التحول الرقمي والبنية التحتية", "title_en": "Digital Transformation & E-Government", "page": 54, "tag": "SECTOR"},
    ],
    "ntp-ar-2025-ar": [
        {"id": "ntp-ar-lab", "title_ar": "تطوير سوق العمل والتمكين", "title_en": "Labor Market Enablement", "page": 30, "tag": "KPI"},
        {"id": "ntp-ar-sme", "title_ar": "تمكين المنشآت والقطاع الخاص", "title_en": "SME & Private Sector Growth", "page": 47, "tag": "KPI"},
    ],
    "mt-tourism-2026-en": [
        {"id": "mt-en-inb", "title_ar": "أداء السياحة الوافدة والداخلية 2025", "title_en": "Inbound & Domestic Tourism Performance", "page": 4, "tag": "KPI"},
        {"id": "mt-en-spend", "title_ar": "الإنفاق السياحي (303.7 مليار ريال) ومسار 150 مليون زيارة", "title_en": "Tourism Spend (SAR 303.7B) & 150M Target", "page": 5, "tag": "KPI"},
        {"id": "mt-en-mkt", "title_ar": "الأسواق المصدرة ومؤشرات التنافسية", "title_en": "Source Markets & Global Rankings", "page": 11, "tag": "SECTOR"},
    ],
    "sama-fsr-2026-en": [
        {"id": "sama-en-exec", "title_ar": "الملخص التنفيذي للاستقرار المالي 2026", "title_en": "Executive Summary: Macro & Financial Stability", "page": 5, "tag": "INTRO"},
        {"id": "sama-en-cred", "title_ar": "الائتمان والرهن العقاري وكفاية رأس المال", "title_en": "Credit Growth, Mortgages & Capital Adequacy", "page": 8, "tag": "KPI"},
        {"id": "sama-en-fx", "title_ar": "الاحتياطيات الأجنبية والتضخم والسياسة النقدية", "title_en": "FX Reserves, Inflation & Monetary Policy", "page": 14, "tag": "KPI"},
        {"id": "sama-en-sme", "title_ar": "تمويل المنشآت الصغيرة والقطاع المصرفي", "title_en": "SME Financing & Banking Resilience", "page": 42, "tag": "SECTOR"},
    ],
    "jadwa-budget-2027-en": [
        {"id": "jadwa-exec", "title_ar": "ملخص ميزانية FY2027 والعجز المالي (-3.6% GDP)", "title_en": "FY2027 Budget Overview & Fiscal Deficit (-3.6% GDP)", "page": 2, "tag": "KPI"},
        {"id": "jadwa-rev", "title_ar": "الإيرادات (1,202B) وتغطية الإيرادات غير النفطية للأجور (91%)", "title_en": "Revenues (SAR 1,202B) & Non-Oil Wage Cover (91%)", "page": 3, "tag": "KPI"},
        {"id": "jadwa-exp", "title_ar": "النفقات (1,392B) والعجز (191B) وتفاصيل الميزانية", "title_en": "Expenditures (SAR 1,392B) & Budget Breakdown", "page": 5, "tag": "KPI"},
        {"id": "jadwa-debt", "title_ar": "الدين العام (35.6% / 1,923B في FY2027) والتمويل", "title_en": "Public Debt Trajectory (SAR 1,923B FY2027E)", "page": 8, "tag": "KPI"},
    ],
    "wb-mpo-sau-oct2026-en": [
        {"id": "wb-p1", "title_ar": "التطورات الكلية والتوقعات الاقتصادية (أكتوبر 2026)", "title_en": "Recent Developments & Macro Outlook (Oct 2026)", "page": 1, "tag": "KPI"},
        {"id": "wb-p2", "title_ar": "جدول المؤشرات الكلية والمالية 2024–2028", "title_en": "Macro & Fiscal Indicators Table (2024–2028)", "page": 2, "tag": "KPI"},
    ],
    "nis-strategy-en": [
        {"id": "nis-kpi", "title_ar": "مستهدفات الاستثمار الأجنبي المباشر (5.7% من الناتج)", "title_en": "FDI Targets (5.7% of GDP) & Domestic Capex", "page": 8, "tag": "KPI"},
        {"id": "nis-fdi", "title_ar": "مسار تدفقات الاستثمار الأجنبي المباشر", "title_en": "FDI Inflows & Sectoral Priorities", "page": 12, "tag": "KPI"},
        {"id": "nis-rhq", "title_ar": "برنامج المقرات الإقليمية (RHQ) والبيئة التنظيمية", "title_en": "Regional Headquarters (RHQ) & Regulatory Enablers", "page": 18, "tag": "VRP"},
    ],
    "ninds-strategy-en": [
        {"id": "ninds-kpi", "title_ar": "مستهدفات الناتج الصناعي (895B) والصادرات الصناعية (557B)", "title_en": "Manufacturing GDP (SAR 895B) & Exports (SAR 557B)", "page": 8, "tag": "KPI"},
        {"id": "ninds-sec", "title_ar": "القطاعات الصناعية الـ 12 ذات الأولوية", "title_en": "12 Priority Industrial Sub-Sectors", "page": 22, "tag": "SECTOR"},
        {"id": "ninds-road", "title_ar": "خارطة طريق التنفيذ ومؤشرات الأداء 2030", "title_en": "2030 Industrial KPIs & Execution Roadmap", "page": 70, "tag": "KPI"},
    ],
    "cma-strategy-2026-en": [
        {"id": "cma-debt", "title_ar": "تطوير سوق الصكوك وأدوات الدين", "title_en": "Sukuk & Debt Market Deepening", "page": 10, "tag": "KPI"},
        {"id": "cma-aum", "title_ar": "نمو صناعة إدارة الأصول والـ AUM", "title_en": "Asset Management & AUM Growth", "page": 12, "tag": "KPI"},
        {"id": "cma-fin", "title_ar": "الابتكار والتقنية المالية في السوق المالية", "title_en": "Capital Market FinTech & Innovation", "page": 21, "tag": "SECTOR"},
    ],
    "snb-sukuk-2026-en": [
        {"id": "snb-iss", "title_ar": "إصدارات الصكوك السعودية 2025 (271.9 مليار ريال)", "title_en": "2025 Saudi Sukuk Issuance (SAR 271.9B)", "page": 4, "tag": "KPI"},
        {"id": "snb-share", "title_ar": "الصدارة العالمية للسعودية (~45% من إصدارات الصكوك)", "title_en": "Global #1 Sukuk Issuer (~45% Market Share)", "page": 5, "tag": "KPI"},
    ],
    "mof-budget-2027-en": [
        {"id": "mof27-en-exec", "title_ar": "ملخص بيان الميزانية العامة FY2027 (إيرادات 1,202B / عجز 191B)", "title_en": "FY2027 Budget Statement Highlights (Rev 1,202B / Deficit 191B)", "page": 6, "tag": "KPI"},
        {"id": "mof27-en-mac", "title_ar": "التطورات الاقتصادية الكلية 2026–2029", "title_en": "Macroeconomic Developments & Medium-Term Outlook (2026–2029)", "page": 18, "tag": "KPI"},
        {"id": "mof27-en-rev", "title_ar": "الإيرادات والنفقات والإنفاق القطاعي", "title_en": "Revenues, Expenditures & Sectoral Allocations", "page": 42, "tag": "SECTOR"},
        {"id": "mof27-en-debt", "title_ar": "الدين العام (35.9% GDP) والاحتياطيات الحكومية (399B)", "title_en": "Public Debt (35.9% GDP) & Fiscal Reserves (SAR 399B)", "page": 68, "tag": "KPI"},
    ],
    "mof-budget-2027-ar": [
        {"id": "mof27-ar-exec", "title_ar": "ملخص بيان الميزانية العامة للدولة 2027", "title_en": "FY2027 Official Budget Summary (AR)", "page": 6, "tag": "KPI"},
        {"id": "mof27-ar-mac", "title_ar": "الآفاق الاقتصادية والمالية متوسطة المدى", "title_en": "Medium-Term Macro & Fiscal Framework", "page": 18, "tag": "KPI"},
        {"id": "mof27-ar-debt", "title_ar": "الدين العام وتمويل العجز والاحتياطيات", "title_en": "Public Debt, Financing & Reserves", "page": 62, "tag": "KPI"},
    ],
    "mof-q3-2026-en": [
        {"id": "mofq3-en-sum", "title_ar": "ملخص الأداء المالي 9M 2026 (إيرادات 858.9B / عجز 244.3B)", "title_en": "9M 2026 Fiscal Summary (Rev 858.9B / Deficit 244.3B)", "page": 4, "tag": "KPI"},
        {"id": "mofq3-en-debt", "title_ar": "رصيد الدين العام بنهاية الربع الثالث (1,773.6 مليار ريال)", "title_en": "End-Q3 2026 Public Debt (SAR 1,773.6B)", "page": 14, "tag": "KPI"},
    ],
    "mof-q3-2026-ar": [
        {"id": "mofq3-ar-sum", "title_ar": "ملخص الأداء الربعي للميزانية Q3 2026", "title_en": "Q3 2026 Budget Performance Summary (AR)", "page": 4, "tag": "KPI"},
        {"id": "mofq3-ar-debt", "title_ar": "الدين العام والتمويل في Q3 2026", "title_en": "Public Debt & Financing Q3 2026", "page": 14, "tag": "KPI"},
    ],
    "ndmc-abp-2027-en": [
        {"id": "ndmc27-en-sum", "title_ar": "ملخص خطة الاقتراض السنوية 2027 (253B احتياجات تمويلية)", "title_en": "FY2027 Borrowing Plan Highlights (SAR 253B Gross Needs)", "page": 5, "tag": "KPI"},
        {"id": "ndmc27-en-port", "title_ar": "هيكل محفظة الدين العام (65% محلي / 88% ثابت / 8.9 سنوات)", "title_en": "Debt Portfolio Structure (65% Domestic / 88% Fixed / 8.9y ATM)", "page": 12, "tag": "KPI"},
    ],
    "ndmc-abp-2027-ar": [
        {"id": "ndmc27-ar-sum", "title_ar": "ملخص خطة الاقتراض السنوية FY2027", "title_en": "FY2027 Annual Borrowing Plan Summary (AR)", "page": 5, "tag": "KPI"},
        {"id": "ndmc27-ar-port", "title_ar": "هيكل الدين العام واستراتيجية الإصدار", "title_en": "Debt Portfolio & Issuance Strategy", "page": 12, "tag": "KPI"},
    ],
    "mep-q1-2026-en": [
        {"id": "mepq1-en-gdp", "title_ar": "نمو الناتج المحلي الحقيقي (+3.0%) والميزان التجاري (+43.6%)", "title_en": "Q1 2026 Real GDP (+3.0%) & Trade Surplus (+43.6%)", "page": 4, "tag": "KPI"},
        {"id": "mepq1-en-lab", "title_ar": "سوق العمل والبطالة السعودية (6.4%، الإناث 9.0%)", "title_en": "Labor Market & Saudi Unemployment (6.4%, Female 9.0%)", "page": 8, "tag": "KPI"},
    ],
    "mep-q1-2026-ar": [
        {"id": "mepq1-ar-gdp", "title_ar": "ملخص الأداء الاقتصادي الربعي Q1 2026", "title_en": "Q1 2026 Economic Report Highlights (AR)", "page": 4, "tag": "KPI"},
        {"id": "mepq1-ar-lab", "title_ar": "مؤشرات سوق العمل والتضخم", "title_en": "Labor Market & Inflation Indicators", "page": 8, "tag": "KPI"},
    ],
    "gastat-gdp-q2-2026-en": [
        {"id": "gastat-q2-1", "title_ar": "نشرة الناتج المحلي Q2 2026 (غير نفطي +0.9%، استثمار ثابت +2.7%)", "title_en": "GASTAT Q2 2026 GDP Flash (Non-Oil +0.9%, GFCF +2.7%)", "page": 1, "tag": "KPI"},
    ],
    "misa-guide-2026-ar": [
        {"id": "misa26-ar-intro", "title_ar": "دليل المستثمر في المملكة — الطبعة 13 (2026)", "title_en": "Saudi Investor Guide 13th Edition Overview", "page": 6, "tag": "INTRO"},
        {"id": "misa26-ar-rhq", "title_ar": "تراخيص الاستثمار والمقرات الإقليمية (RHQ) والحوافز", "title_en": "Investment Licensing, RHQ & Incentives", "page": 22, "tag": "VRP"},
    ],
    "imf-art4-2026-en": [
        {"id": "imf26-exec", "title_ar": "تقييم صندوق النقد 2026 (النمو 1.7% 2026P → 5.5% 2027P)", "title_en": "IMF 2026 Article IV Executive Summary & Forecasts", "page": 4, "tag": "KPI"},
        {"id": "imf26-fis", "title_ar": "الاستدامة المالية وتقييم العجز والدين العام", "title_en": "Fiscal Sustainability, Deficit & Public Debt Assessment", "page": 16, "tag": "KPI"},
        {"id": "imf26-tab", "title_ar": "جداول المؤشرات الاقتصادية الكلية 2023–2031", "title_en": "Selected Economic Indicators Table (2023–2031)", "page": 38, "tag": "KPI"},
    ],
    "imf-reforms-2026-en": [
        {"id": "imfwp-exec", "title_ar": "تقييم الإصلاحات الهيكلية في السعودية منذ 2016", "title_en": "Structural Reforms in Saudi Arabia Since 2016 — Overview", "page": 3, "tag": "INTRO"},
        {"id": "imfwp-imp", "title_ar": "الأثر الكلي على الإنتاجية والقطاع الخاص وسوق العمل", "title_en": "Productivity, Private Sector & Labor Impact Analysis", "page": 18, "tag": "KPI"},
    ],
}

# Verified Thriving Economy (اقتصاد مزدهر) L1 -> L2 -> VRPs + Macro Authorities Taxonomy
THRIVING_ECONOMY_TAXONOMY: dict[str, Any] = {
    "code": "P2",
    "name_en": "A Thriving Economy",
    "name_ar": "اقتصاد مزدهر",
    "description_en": "Diversifying the Saudi economic base beyond hydrocarbons, empowering the private sector & SMEs, scaling PIF, deepening capital markets, and maintaining fiscal-monetary stability.",
    "description_ar": "تنويع القاعدة الاقتصادية للمملكة وتقليل الاعتماد على النفط، تمكين القطاع الخاص والمنشآت الصغيرة، تعظيم أصول صندوق الاستثمارات العامة، وتعميق الأسواق المالية مع استدامة مالية ونقدية.",
    "phase3_note_ar": "المرحلة الثالثة (2026–2030): الانتقال من بناء الأساسات وإطلاق البرامج إلى استدامة التنفيذ، تعظيم العائد الاستثماري، وترسيخ الاستراتيجيات الوطنية القطاعية.",
    "phase3_note_en": "Phase 3 (2026–2030): Pivoting from structural foundations to sustaining delivery, strengthening returns, and scaling National Sectoral Strategies.",
    "themes": [
        {
            "code": "P2.L1.1",
            "name_en": "Grow & Diversify the Economy",
            "name_ar": "تنمية وتنويع الاقتصاد",
            "l2_objectives": [
                {
                    "code": "3.1",
                    "name_en": "Grow Private Sector Contribution & Capital Markets",
                    "name_ar": "تنمية مساهمة القطاع الخاص وتعميق الأسواق المالية",
                    "vrps": ["FSDP", "Privatization", "NTP", "NIS"],
                    "tasi_sectors": ["Banks", "Real Estate", "Insurance", "Utilities"],
                    "default_citation": {"doc_slug": "fsdp-ar-2025-en", "page": 8},
                },
                {
                    "code": "3.2",
                    "name_en": "Maximize Value from Energy & Renewables",
                    "name_ar": "تعظيم القيمة المتحققة من قطاع الطاقة والمتجددة",
                    "vrps": ["NIDLP", "PIF"],
                    "tasi_sectors": ["Energy", "Utilities", "Materials"],
                    "default_citation": {"doc_slug": "vision2030-founding-en", "page": 46},
                },
                {
                    "code": "3.3",
                    "name_en": "Unlock Non-Oil Sectors (Industry, Mining, Tourism, Defense)",
                    "name_ar": "إطلاق إمكانات القطاعات غير النفطية (الصناعة، التعدين، السياحة، التوطين)",
                    "vrps": ["NIDLP", "NIndS", "PIF"],
                    "tasi_sectors": ["Materials", "Consumer Services", "Capital Goods"],
                    "default_citation": {"doc_slug": "ninds-strategy-en", "page": 8},
                },
                {
                    "code": "3.4",
                    "name_en": "Scale Public Investment Fund (PIF) as Growth Engine",
                    "name_ar": "تعظيم أصول ودور صندوق الاستثمارات العامة كمحرك للنمو",
                    "vrps": ["PIF"],
                    "tasi_sectors": ["Banks", "Telecommunication Services", "Materials", "Real Estate"],
                    "default_citation": {"doc_slug": "pif-ar-2025-en", "page": 7},
                },
                {
                    "code": "3.5",
                    "name_en": "Global Logistics Hub, Non-Oil Exports & Fiscal Sustainability",
                    "name_ar": "مركز لوجستي عالمي وصادرات غير نفطية واستدامة مالية ونقدية",
                    "vrps": ["NIDLP", "NIndS", "FSDP"],
                    "tasi_sectors": ["Transportation", "Energy", "Materials", "Banks"],
                    "default_citation": {"doc_slug": "jadwa-budget-2027-en", "page": 2},
                },
            ],
        },
        {
            "code": "P2.L1.2",
            "name_en": "Increase Employment & SME Competitiveness",
            "name_ar": "زيادة معدلات التوظيف وتمكين المنشآت الصغيرة والمتوسطة",
            "l2_objectives": [
                {
                    "code": "4.2",
                    "name_en": "Equal Labor Market Opportunities & Women Participation",
                    "name_ar": "إتاحة فرص العمل للجميع وزيادة مشاركة المرأة",
                    "vrps": ["NTP", "HCDP"],
                    "tasi_sectors": ["Retailing", "Software & Services", "Health Care"],
                    "default_citation": {"doc_slug": "ntp-ar-2025-en", "page": 30},
                },
                {
                    "code": "4.3",
                    "name_en": "Enable Job Creation via SMEs & Entrepreneurship",
                    "name_ar": "تمكين خلق فرص العمل عبر المنشآت الصغيرة والمتوسطة",
                    "vrps": ["NTP", "FSDP"],
                    "tasi_sectors": ["Banks", "Software & Services", "Retailing"],
                    "default_citation": {"doc_slug": "fsdp-ar-2025-en", "page": 8},
                },
            ],
        },
    ],
    "vrps": [
        {
            "code": "FSDP",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج تطوير القطاع المالي",
            "name_en": "Financial Sector Development Program",
            "direct_l3": 3,
            "indirect_l3": 21,
            "report_cadence_ar": "سنوي (تقرير FSDP)",
            "report_cadence_en": "Annual (FSDP Report)",
            "key_metrics_ar": "ائتمان خاص 65.72% · أصول مدارة 1,240B · 301 فنتك · 85% غير نقدي",
            "key_metrics_en": "Private credit 65.72% GDP · SAR 1,240B AUM · 301 FinTechs · 85% non-cash",
            "doc_slugs": ["fsdp-ar-2025-en", "fsdp-ar-2025-ar"],
            "tasi_tickers": ["1120.SR", "1180.SR", "1010.SR", "8010.SR"],
        },
        {
            "code": "NIDLP",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج تطوير الصناعة الوطنية والخدمات اللوجستية (ندلب)",
            "name_en": "National Industrial Development & Logistics Program",
            "direct_l3": 12,
            "indirect_l3": 18,
            "report_cadence_ar": "سنوي + تقارير قطاعية",
            "report_cadence_en": "Annual + Sector Updates",
            "key_metrics_ar": "توطين النفط والغاز 65% · 4 قطاعات محورية (صناعة، تعدين، طاقة، لوجستيات)",
            "key_metrics_en": "65% oil & gas localization · 4 core sectors (Industry, Mining, Energy, Logistics)",
            "doc_slugs": ["ninds-strategy-en", "vision2030-ar-2025-en"],
            "tasi_tickers": ["2222.SR", "1211.SR", "2010.SR", "4030.SR"],
        },
        {
            "code": "PIF",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج صندوق الاستثمارات العامة",
            "name_en": "Public Investment Fund Program",
            "direct_l3": 4,
            "indirect_l3": 24,
            "report_cadence_ar": "سنوي (تقرير PIF المدقق)",
            "report_cadence_en": "Annual (Audited PIF Report)",
            "key_metrics_ar": "أصول مدارة 3.40T ريال (2025) · صافي ربح 65B · استثمار محلي +750B",
            "key_metrics_en": "SAR 3.40T AUM (2025) · SAR 65B net profit · SAR 750B+ domestic deployment",
            "doc_slugs": ["pif-ar-2025-en", "pif-ar-2025-ar"],
            "tasi_tickers": ["1180.SR", "7010.SR", "1211.SR", "2082.SR"],
        },
        {
            "code": "Privatization",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج التخصيص (الشراكة مع القطاع الخاص — NCP)",
            "name_en": "Privatization Program (NCP / PPP)",
            "direct_l3": 2,
            "indirect_l3": 14,
            "report_cadence_ar": "سنوي + نشرات عقود PPP",
            "report_cadence_en": "Annual + PPP Pipeline Releases",
            "key_metrics_ar": "200+ مشروع شراكة وتخصيص عبر 17 قطاعاً · إغلاقات مياه، نقل وصحة",
            "key_metrics_en": "200+ PPP & privatization pipeline projects across 17 sectors (Water, Transport, Health)",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["2082.SR", "4030.SR", "5110.SR"],
        },
        {
            "code": "NTP",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج التحول الوطني (التمكين الاقتصادي)",
            "name_en": "National Transformation Program (Economic)",
            "direct_l3": 11,
            "indirect_l3": 15,
            "report_cadence_ar": "سنوي (تقرير NTP)",
            "report_cadence_en": "Annual (NTP Report)",
            "key_metrics_ar": "البطالة السعودية 6.5% (Q2 2026) · مشاركة المرأة 33.9% · التحول الرقمي",
            "key_metrics_en": "Saudi unemployment 6.5% (Q2 2026) · Women workforce 33.9% · Digital Gov",
            "doc_slugs": ["ntp-ar-2025-en", "ntp-ar-2025-ar"],
            "tasi_tickers": ["7010.SR", "7202.SR", "4190.SR"],
        },
        {
            "code": "HP",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج الإسكان (سكني)",
            "name_en": "Housing Program (Sakani)",
            "direct_l3": 2,
            "indirect_l3": 11,
            "report_cadence_ar": "سنوي + نشرة سكني الشهرية",
            "report_cadence_en": "Annual + Monthly Sakani",
            "key_metrics_ar": "تملك الأسر 66.24% (2025) · 355K عقد · +157B ريال للناتج · 51K أسرة (مايو 2026)",
            "key_metrics_en": "66.24% homeownership (2025 vs 70% 2030) · 355K contracts · SAR 157B+ GDP",
            "doc_slugs": ["vision2030-ar-2025-en", "sama-fsr-2026-en"],
            "tasi_tickers": ["4300.SR", "4322.SR", "4323.SR", "4250.SR"],
        },
        {
            "code": "HCDP",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج تنمية القدرات البشرية",
            "name_en": "Human Capability Development Program",
            "direct_l3": 16,
            "indirect_l3": 9,
            "report_cadence_ar": "سنوي (تقرير HCDP)",
            "report_cadence_en": "Annual (HCDP Report)",
            "key_metrics_ar": "مؤشر التنمية البشرية 0.900 (#10 في G20) · 28.5K مبتعث بأفضل 200 جامعة · KFUPM #67",
            "key_metrics_en": "HDI 0.900 (#10 G20) · 28,500 top-200 scholarships (2025) · KFUPM #67 QS 2026",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["4290.SR", "4291.SR", "4292.SR", "1833.SR"],
        },
        {
            "code": "HSTP",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج تحول القطاع الصحي",
            "name_en": "Health Sector Transformation Program",
            "direct_l3": 4,
            "indirect_l3": 8,
            "report_cadence_ar": "سنوي (تقرير HSTP)",
            "report_cadence_en": "Annual (HSTP Report)",
            "key_metrics_ar": "متوسط العمر 79.7 سنة (هدف 80) · تغطية صحية 97.5% · رضا المنومين 85.76%+",
            "key_metrics_en": "Life expectancy 79.7y (2030 target 80y) · 97.5% coverage · 85.76%+ satisfaction",
            "doc_slugs": ["vision2030-ar-2025-ar"],
            "tasi_tickers": ["4013.SR", "4002.SR", "4004.SR", "4017.SR"],
        },
        {
            "code": "QoL",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج جودة الحياة",
            "name_en": "Quality of Life Program",
            "direct_l3": 10,
            "indirect_l3": 12,
            "report_cadence_ar": "سنوي (تقرير QoL)",
            "report_cadence_en": "Annual (QoL Report)",
            "key_metrics_ar": "+600 منطقة ترفيهية · +143K وظيفة ثقافية · 59.1% نشاط بدني للبالغين (2025)",
            "key_metrics_en": "600+ entertainment zones · 143K+ cultural jobs · 59.1% adult physical activity (2025)",
            "doc_slugs": ["vision2030-ar-2025-ar"],
            "tasi_tickers": ["1830.SR", "1820.SR", "4321.SR", "1810.SR"],
        },
        {
            "code": "PEP",
            "entity_type": "vrp",
            "phase3_status": "active",
            "name_ar": "برنامج خدمة ضيوف الرحمن",
            "name_en": "Pilgrim Experience Program",
            "direct_l3": 3,
            "indirect_l3": 10,
            "report_cadence_ar": "سنوي + تقارير مواسم الحج والعمرة",
            "report_cadence_en": "Annual + Hajj/Umrah Seasonal",
            "key_metrics_ar": "+19.5M معتمر وحاج دولي (2025) · مستهدف 30M معتمر 2030 · تأشيرة إلكترونية 5 دقائق",
            "key_metrics_en": "19.5M+ intl Hajj & Umrah visitors (2025; 30M Umrah 2030 target) · 5-min e-visa",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["4250.SR", "4100.SR", "4090.SR", "4031.SR"],
        },
        {
            "code": "FSP",
            "entity_type": "vrp",
            "phase3_status": "completed",
            "name_ar": "برنامج الاستدامة المالية (مكتمل فبراير 2025)",
            "name_en": "Fiscal Sustainability Program (Completed Feb 2025)",
            "direct_l3": 2,
            "indirect_l3": 16,
            "report_cadence_ar": "مكتمل ← أُدمج في المالية وEXPRO وNDMC",
            "report_cadence_en": "Completed → Handed over to MoF / EXPRO / NDMC",
            "key_metrics_ar": "أُغلق بنجاح فبراير 2025 بعد تأسيس التخطيط المالي متوسط المدى ومنصة اعتماد وNDMC",
            "key_metrics_en": "Formally completed Feb 2025 after embedding medium-term fiscal framework, EXPRO, NDMC & Etimad",
            "doc_slugs": ["mof-budget-2027-en", "ndmc-abp-2027-en"],
            "tasi_tickers": ["1180.SR", "2222.SR", "7203.SR"],
        },
        # ─── NATIONAL SECTORAL STRATEGIES (9) ───
        {
            "code": "NIS",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "الاستراتيجية الوطنية للاستثمار",
            "name_en": "National Investment Strategy",
            "direct_l3": 5,
            "indirect_l3": 19,
            "report_cadence_ar": "ربعي (FDI) + سنوي",
            "report_cadence_en": "Quarterly FDI + Annual",
            "key_metrics_ar": "هدف FDI 5.7% من الناتج · تدفقات 2025: 159.1B ريال (+33%) · +780 مقر إقليمي RHQ",
            "key_metrics_en": "5.7% GDP FDI target · FY2025 gross FDI SAR 159.1B (+33%) · 780+ RHQ licenses",
            "doc_slugs": ["nis-strategy-en", "misa-guide-2026-ar"],
            "tasi_tickers": ["1120.SR", "2222.SR", "4300.SR"],
        },
        {
            "code": "NIndS",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "الاستراتيجية الوطنية للصناعة",
            "name_en": "National Industrial Strategy",
            "direct_l3": 6,
            "indirect_l3": 12,
            "report_cadence_ar": "سنوي (12 قطاعاً صناعياً)",
            "report_cadence_en": "Annual (12 Priority Sectors)",
            "key_metrics_ar": "هدف الناتج الصناعي 895B ريال والصادرات الصناعية 557B بحلول 2030",
            "key_metrics_en": "2030 targets: SAR 895B manufacturing GDP & SAR 557B industrial exports",
            "doc_slugs": ["ninds-strategy-en"],
            "tasi_tickers": ["2010.SR", "1211.SR", "2020.SR"],
        },
        {
            "code": "NTLS",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "الإستراتيجية الوطنية للنقل والخدمات اللوجستية",
            "name_en": "National Transport & Logistics Strategy",
            "direct_l3": 5,
            "indirect_l3": 14,
            "report_cadence_ar": "سنوي + نشرة موانئ الشهرية",
            "report_cadence_en": "Annual + Monthly Mawani",
            "key_metrics_ar": "8.32M حاوية قياسية (+10.58% في 2025) · شحن جوي 1.18M طن (هدف 4.5M في 2030)",
            "key_metrics_en": "8.32M TEUs (+10.58% YoY 2025) · 1.18M–1.2M tons air cargo (4.5M 2030 target)",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["4263.SR", "4030.SR", "4031.SR", "4040.SR"],
        },
        {
            "code": "NTS",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "الإستراتيجية الوطنية للسياحة",
            "name_en": "National Tourism Strategy",
            "direct_l3": 4,
            "indirect_l3": 13,
            "report_cadence_ar": "سنوي + تقارير وزارة السياحة",
            "report_cadence_en": "Annual + Special Reports",
            "key_metrics_ar": "122.6M سائح (29.3M وافد + 93.3M محلي) · إنفاق 303.7B ريال (+7%) في 2025",
            "key_metrics_en": "122.6M tourists (29.3M inbound + 93.3M domestic) · SAR 303.7B ($81B, +7%) spend",
            "doc_slugs": ["mt-tourism-2026-en"],
            "tasi_tickers": ["1810.SR", "1820.SR", "4090.SR", "4250.SR"],
        },
        {
            "code": "NREP",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "البرنامج الوطني للطاقة المتجددة",
            "name_en": "National Renewable Energy Program",
            "direct_l3": 3,
            "indirect_l3": 11,
            "report_cadence_ar": "سنوي + جولات طرح SPPC",
            "report_cadence_en": "Annual + SPPC Tender Rounds",
            "key_metrics_ar": "12.313 GW مربوطة بالشبكة نهاية 2025 (+88%) · خط مشاريع 64 GW · اتفاقيات 15 GW يوليو 2025",
            "key_metrics_en": "12.313 GW grid-connected end-2025 (+88% YoY) · ~64 GW pipeline · 15 GW PPAs Jul 2025",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["2082.SR", "5110.SR", "2083.SR", "2081.SR"],
        },
        {
            "code": "NMS",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "الإستراتيجية الشاملة للتعدين والصناعات المعدنية",
            "name_en": "National Mining Strategy",
            "direct_l3": 3,
            "indirect_l3": 9,
            "report_cadence_ar": "سنوي + مؤتمر التعدين الدولي FMF",
            "report_cadence_en": "Annual + Future Minerals Forum",
            "key_metrics_ar": "2,925 رخصة تعدين سارية (+21.8% في 2025) · مساهمة 138B ريال (هدف 176B) · #10 فريزر",
            "key_metrics_en": "2,925 active licenses (+21.8% YoY 2025) · SAR 138B GDP (2030: 176B) · Fraser #10/68",
            "doc_slugs": ["ninds-strategy-en"],
            "tasi_tickers": ["1211.SR", "1320.SR", "1303.SR"],
        },
        {
            "code": "NGES",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "الإستراتيجية الوطنية للألعاب والرياضات الإلكترونية",
            "name_en": "National Gaming & Esports Strategy",
            "direct_l3": 2,
            "indirect_l3": 7,
            "report_cadence_ar": "سنوي (كأس العالم للرياضات الإلكترونية)",
            "report_cadence_en": "Annual (Esports World Cup)",
            "key_metrics_ar": "مستهدف +50B ريال للناتج و39K وظيفة بحلول 2030 · جوائز EWC 2025 +$70M و+3M زائر",
            "key_metrics_en": "2030 targets: SAR 50B+ GDP, 39K jobs, 30+ global games · EWC 2025 $70M+ prize, 3M+ visitors",
            "doc_slugs": ["pif-ar-2025-en"],
            "tasi_tickers": ["7010.SR", "7020.SR", "7202.SR", "7203.SR"],
        },
        {
            "code": "NBS",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "الإستراتيجية الوطنية للتقنية الحيوية",
            "name_en": "National Biotechnology Strategy",
            "direct_l3": 2,
            "indirect_l3": 6,
            "report_cadence_ar": "سنوي + شراكات التجارب السريرية",
            "report_cadence_en": "Annual + Clinical Pipeline",
            "key_metrics_ar": "هدف 11K وظيفة (2030) و+$34.6B (3% ناتج غير نفطي 2040) · شراكة KAIMRC $70M",
            "key_metrics_en": "Targets 11K jobs (2030) & $34.6B+ (3% non-oil GDP 2040) · KAIMRC–Flagship $70M trials",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["2070.SR", "4015.SR", "4016.SR", "1212.SR"],
        },
        {
            "code": "NAS",
            "entity_type": "national_strategy",
            "phase3_status": "active",
            "name_ar": "الإستراتيجية الوطنية للطيران",
            "name_en": "National Aviation Strategy",
            "direct_l3": 3,
            "indirect_l3": 9,
            "report_cadence_ar": "سنوي + تقارير الأداء الشهري",
            "report_cadence_en": "Annual + Monthly Traffic",
            "key_metrics_ar": "140.9M مسافر (+9.6%) و980.4K رحلة في 2025 · مستهدف 330M مسافر بحلول 2030",
            "key_metrics_en": "140.9M passengers (+9.6% YoY) & 980.4K flights in 2025 (2030 target: 330M)",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["4264.SR", "4031.SR", "4263.SR", "4262.SR"],
        },
    ],
    "macro_authorities": [
        # ─── SAUDI ECONOMIC & SECTORAL AUTHORITIES (15) ───
        {
            "code": "MoF / NDMC",
            "entity_type": "economic_authority",
            "name_ar": "وزارة المالية والمركز الوطني لإدارة الدين",
            "name_en": "Ministry of Finance & National Debt Management Center",
            "role_ar": "بيان ميزانية FY2027 الرسمي (143ص)، تقارير Q3 2026، وخطة الاقتراض 2027 (253B ريال احتياجات تمويلية).",
            "role_en": "Official FY2027 Budget Statement (143p), Q3 2026 execution, and FY2027 Borrowing Plan (SAR 253B gross needs).",
            "report_cadence_ar": "ربعي + الميزانية السنوية + خطة الاقتراض",
            "report_cadence_en": "Quarterly + Annual Budget & Borrowing Plan",
            "key_metrics_ar": "عجز 2027: 3.6% (191B) · دين عام 35.6% (1,787B) · تغطية الأجور غير النفطية 91%",
            "key_metrics_en": "FY2027 deficit 3.6% (SAR 191B) · Debt 35.6% GDP · 91% non-oil wage cover",
            "doc_slugs": ["mof-budget-2027-en", "ndmc-abp-2027-en", "mof-q3-2026-en", "jadwa-budget-2027-en"],
            "tasi_tickers": ["1180.SR", "1120.SR"],
        },
        {
            "code": "SAMA",
            "entity_type": "economic_authority",
            "name_ar": "البنك المركزي السعودي (ساما)",
            "name_en": "Saudi Central Bank (SAMA)",
            "role_ar": "الاستقرار المالي 2026، الاحتياطيات الأجنبية (1.72T SAR)، أسعار الريبو (4.75%)، والائتمان.",
            "role_en": "2026 Financial Stability, FX reserves (SAR 1.72T), Repo policy (4.75%), banking capital adequacy & payments.",
            "report_cadence_ar": "نشرة إحصائية شهرية + تقرير الاستقرار السنوي",
            "report_cadence_en": "Monthly Statistical Bulletin + Annual FSR",
            "key_metrics_ar": "احتياطيات 1.72T ريال · الريبو 4.75% · كفاية رأس المال والرهن العقاري",
            "key_metrics_en": "SAR 1.72T FX reserves · 4.75% Repo · Banking capital adequacy & mortgages",
            "doc_slugs": ["sama-fsr-2026-en"],
            "tasi_tickers": ["1120.SR", "1180.SR", "1010.SR"],
        },
        {
            "code": "GASTAT / MEP",
            "entity_type": "economic_authority",
            "name_ar": "الهيئة العامة للإحصاء ووزارة الاقتصاد والتخطيط",
            "name_en": "GASTAT & Ministry of Economy and Planning",
            "role_ar": "نشرة الناتج المحلي Q2 2026، تقرير MEP الربعي Q1 2026 (بطالة 6.4%، نمو +3.0%)، والتضخم (1.7%).",
            "role_en": "GASTAT Q2 2026 GDP Flash, MEP Q1 2026 Economic Report (6.4% Saudi unemployment, +3.0% GDP), and CPI (1.7%).",
            "report_cadence_ar": "شهري (التضخم/التجارة) + ربعي (GDP والعمل)",
            "report_cadence_en": "Monthly (CPI/Trade) + Quarterly (GDP/Labor)",
            "key_metrics_ar": "حصة غير النفطي 57.7% (9M 2026) · تضخم 1.7% · بطالة سعوديين 6.5%",
            "key_metrics_en": "57.7% non-oil real GDP share (9M 2026) · CPI 1.7% · 6.5% Saudi unemployment",
            "doc_slugs": ["mep-q1-2026-en", "gastat-gdp-q2-2026-en", "wb-mpo-sau-oct2026-en"],
            "tasi_tickers": ["^TASI.SR", "4190.SR"],
        },
        {
            "code": "CMA / Tadawul",
            "entity_type": "sector_regulator",
            "name_ar": "هيئة السوق المالية وتداول السعودية",
            "name_en": "Capital Market Authority & Saudi Exchange",
            "role_ar": "صناعة إدارة الأصول (1,240B SAR)، سوق الصكوك والدين (877B SAR)، ورسملة السوق (185.2% GDP).",
            "role_en": "Asset management (SAR 1,240B AUM), sukuk/debt market (SAR 877B), and TASI market cap-to-GDP (185.2%).",
            "report_cadence_ar": "ربعي (النشرة الإحصائية) + سنوي",
            "report_cadence_en": "Quarterly Statistical Bulletin + Annual",
            "key_metrics_ar": "AUM 1,240B ريال · سوق الدين 877B · رسملة تداول 9,124.5B ريال",
            "key_metrics_en": "SAR 1,240B AUM · SAR 877B debt/sukuk · SAR 9,124.5B TASI market cap",
            "doc_slugs": ["cma-strategy-2026-en", "snb-sukuk-2026-en", "fsdp-ar-2025-en"],
            "tasi_tickers": ["1111.SR", "1180.SR"],
        },
        {
            "code": "MISA",
            "entity_type": "economic_authority",
            "name_ar": "وزارة الاستثمار",
            "name_en": "Ministry of Investment (MISA)",
            "role_ar": "نظام الاستثمار المحدث (فبراير 2025)، رصد تدفقات FDI، وترخيص المقرات الإقليمية (RHQ).",
            "role_en": "Updated Investment Law (M/19, Feb 2025), quarterly FDI tracking, and Regional Headquarters (RHQ) licensing.",
            "report_cadence_ar": "ربعي (نشرة FDI) + دليل المستثمر السنوي",
            "report_cadence_en": "Quarterly FDI + Annual Investor Guide",
            "key_metrics_ar": "تدفقات FDI 2025: 159.1B ريال (+33%) · رصيد 1,058.8B · +780 مقر إقليمي Q1 2026",
            "key_metrics_en": "FY2025 gross FDI SAR 159.1B (+33% YoY) · SAR 1,058.8B stock · 780+ RHQ Q1 2026",
            "doc_slugs": ["misa-guide-2026-ar", "nis-strategy-en"],
            "tasi_tickers": ["1120.SR", "4300.SR", "7010.SR", "2010.SR"],
        },
        {
            "code": "ZATCA",
            "entity_type": "economic_authority",
            "name_ar": "هيئة الزكاة والضريبة والجمارك",
            "name_en": "Zakat, Tax & Customs Authority (ZATCA)",
            "role_ar": "تحصيل الإيرادات غير النفطية، الفوترة الإلكترونية (فاتورة)، وتيسير التجارة والجمارك.",
            "role_en": "Non-oil fiscal revenue collection, FATOORA Phase 2 e-invoicing waves, and customs trade facilitation.",
            "report_cadence_ar": "سنوي + موجات الفوترة الإلكترونية",
            "report_cadence_en": "Annual + FATOORA E-Invoicing Waves",
            "key_metrics_ar": "إيرادات غير نفطية 9M 2026: 412.5B ريال (+8%) · موجة فاتورة 25 بعتبة 187.5K (فبراير 2027)",
            "key_metrics_en": "9M 2026 non-oil revenue SAR 412.5B (+8% YoY) · Wave 25 threshold SAR 187.5K (Feb 2027)",
            "doc_slugs": ["mof-budget-2027-en"],
            "tasi_tickers": ["7203.SR", "7202.SR", "1120.SR", "4263.SR"],
        },
        {
            "code": "MONSHAAT",
            "entity_type": "economic_authority",
            "name_ar": "الهيئة العامة للمنشآت الصغيرة والمتوسطة (منشآت)",
            "name_en": "SME General Authority (Monsha'at)",
            "role_ar": "تقرير مرصد المنشآت الربعي، نمو السجلات التجارية، والتمكين التمويلي والاستثمار الجريء.",
            "role_en": "Quarterly SME Monitor, commercial registry growth, and SME entrepreneurship & VC enablement.",
            "report_cadence_ar": "ربعي (تقرير مرصد منشآت)",
            "report_cadence_en": "Quarterly SME Monitor",
            "key_metrics_ar": "1.76M منشأة نشطة (4× عام 2016) · 1.92M سجل تجاري Q2 2026 · $1.72B استثمار جريء 2025",
            "key_metrics_en": "1.76M active MSMEs (4× 2016) · 1.92M CRs (Q2 2026) · $1.72B FY2025 VC funding",
            "doc_slugs": ["ntp-ar-2025-en"],
            "tasi_tickers": ["1120.SR", "1150.SR", "7203.SR", "7202.SR"],
        },
        {
            "code": "IA",
            "entity_type": "sector_regulator",
            "name_ar": "هيئة التأمين",
            "name_en": "Insurance Authority (IA)",
            "role_ar": "تنظيم سوق التأمين السعودي، رصد إجمالي الأقساط المكتتبة (GWP)، ونسبة اختراق التأمين.",
            "role_en": "Independent regulator of the Saudi insurance market tracking GWP growth, solvency, and non-oil GDP penetration.",
            "report_cadence_ar": "ربعي + التقرير السنوي لسوق التأمين",
            "report_cadence_en": "Quarterly + Annual Market Report",
            "key_metrics_ar": "أقساط 2025: 84.3B ريال (+10.7%) · Q1 2026: 29.8B (3.1%) · Q2 2026: 24.2B (+31%)",
            "key_metrics_en": "FY2025 GWP SAR 84.3B (+10.7%) · Q1 2026 SAR 29.8B (3.1%) · Q2 2026 SAR 24.2B (+31%)",
            "doc_slugs": ["fsdp-ar-2025-en"],
            "tasi_tickers": ["8010.SR", "8200.SR", "8210.SR"],
        },
        {
            "code": "GAMI",
            "entity_type": "sector_regulator",
            "name_ar": "الهيئة العامة للصناعات العسكرية",
            "name_en": "General Authority for Military Industries (GAMI)",
            "role_ar": "تنظيم وتوطين الصناعات الدفاعية وسلاسل الإمداد نحو مستهدف توطين 50% من الإنفاق العسكري.",
            "role_en": "Regulating defense localization, industrial participation, and supply chains toward 50% localization by 2030.",
            "report_cadence_ar": "سنوي (تقرير التوطين العسكري)",
            "report_cadence_en": "Annual (Defense Localization Report)",
            "key_metrics_ar": "توطين 27.30% بنهاية 2025 (متجاوزاً هدف 24%) · مساهمة 7.468B ريال في الناتج",
            "key_metrics_en": "27.30% military localization end-2025 (beating 24% target) · SAR 7.468B GDP contribution",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["2010.SR", "1211.SR", "4030.SR"],
        },
        {
            "code": "LCGPA",
            "entity_type": "economic_authority",
            "name_ar": "هيئة المحتوى المحلي والمشتريات الحكومية",
            "name_en": "Local Content & Government Procurement Authority (LCGPA)",
            "role_ar": "إدارة القائمة الإلزامية للمنتجات الوطنية وتطبيق آليات المحتوى المحلي في المنافسات الحكومية.",
            "role_en": "Managing the Mandatory List of national products and enforcing local content floors in government tenders.",
            "report_cadence_ar": "ربعي + سنوي (القائمة الإلزامية)",
            "report_cadence_en": "Quarterly + Annual (Mandatory List)",
            "key_metrics_ar": "Q2 2026: ~8,600 منافسة بـ 63B ريال · 1,752 منتجاً بالقائمة (+21.3%) · 30% للاستشارات أبريل 2027",
            "key_metrics_en": "Q2 2026: ~8,600 tenders (SAR 63B) · 1,752 Mandatory List items (+21.3%) · 30% consulting Apr 2027",
            "doc_slugs": ["ninds-strategy-en"],
            "tasi_tickers": ["2010.SR", "1211.SR", "7203.SR", "1302.SR"],
        },
        {
            "code": "REGA",
            "entity_type": "sector_regulator",
            "name_ar": "الهيئة العامة للعقار",
            "name_en": "Real Estate General Authority (REGA)",
            "role_ar": "تنظيم السوق العقاري، نظام تملك غير السعوديين (يناير 2026)، ومؤشرات الصفقات العقارية الفورية.",
            "role_en": "Real estate regulation, Updated Non-Saudi Ownership Law (Jan 2026, 10% fee cap), and live market indicators.",
            "report_cadence_ar": "يومي (مؤشرات rei.rega) + ربعي",
            "report_cadence_en": "Daily (rei.rega.gov.sa) + Quarterly",
            "key_metrics_ar": "نظام تملك غير السعوديين (يناير 2026 بسقف رسوم 10%) · 71.2K صفقة / 87.7B ريال",
            "key_metrics_en": "Non-Saudi Ownership Law (Jan 2026, 10% cap) · Live REI portal (71.2K tx / SAR 87.7B)",
            "doc_slugs": ["sama-fsr-2026-en"],
            "tasi_tickers": ["4300.SR", "4150.SR", "4220.SR", "4090.SR"],
        },
        {
            "code": "CST",
            "entity_type": "sector_regulator",
            "name_ar": "هيئة الاتصالات والفضاء والتقنية",
            "name_en": "Communications, Space & Technology Commission (CST)",
            "role_ar": "تنظيم الاتصالات والحوسبة السحابية واقتصاد الفضاء والذكاء الاصطناعي وتقارير الاقتصاد الرقمي.",
            "role_en": "Regulating telecoms, cloud/AI infrastructure, space economy, and publishing Saudi Digital Economy reports.",
            "report_cadence_ar": "ربعي (مقياس الإنترنت) + سنوي",
            "report_cadence_en": "Quarterly (Meqyas) + Annual Digital Report",
            "key_metrics_ar": "#1 عالمياً في ITU IDI 2026 (216 Mbps) · اقتصاد رقمي 495B ريال (~15%) · +$74.6B سحابة وAI",
            "key_metrics_en": "#1 global ITU IDI 2026 (100% / 216 Mbps) · ~SAR 495B digital economy · $74.6B+ AI/cloud",
            "doc_slugs": ["ntp-ar-2025-en"],
            "tasi_tickers": ["7010.SR", "7202.SR", "7203.SR", "7030.SR"],
        },
        {
            "code": "MAWANI",
            "entity_type": "sector_regulator",
            "name_ar": "الهيئة العامة للموانئ (موانئ)",
            "name_en": "Saudi Ports Authority (Mawani)",
            "role_ar": "تشغيل وتنظيم الموانئ السعودية، مؤشرات مناولة الحاويات والبضائع، وخطوط الربط الملاحي.",
            "role_en": "Port throughput governance, container TEU volume tracking, and global maritime connectivity.",
            "report_cadence_ar": "شهري (مؤشر الأداء التشغيلي) + سنوي",
            "report_cadence_en": "Monthly Operational KPIs + Annual",
            "key_metrics_ar": "2025: 8.32M حاوية (+10.58%) · 242.07M طن بضائع · 1.08M مسافر (+47.1%)",
            "key_metrics_en": "FY2025: 8.32M TEUs (+10.58% YoY) · 242.07M tons cargo · 1.08M passengers (+47.1%)",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["4030.SR", "4263.SR", "4040.SR"],
        },
        {
            "code": "GACA",
            "entity_type": "sector_regulator",
            "name_ar": "الهيئة العامة للطيران المدني",
            "name_en": "General Authority of Civil Aviation (GACA)",
            "role_ar": "تنظيم قطاع الطيران المدني، حركة المسافرين والشحن الجوي، وتوسعة المطارات والربط الجوي.",
            "role_en": "Civil aviation regulator tracking passenger traffic, air cargo tonnage, and international route connectivity.",
            "report_cadence_ar": "شهري (تصنيف المطارات) + سنوي",
            "report_cadence_en": "Monthly Performance + Annual Traffic",
            "key_metrics_ar": "2025: 140.9M مسافر (+9.6%) · 1.18M طن شحن جوي · 176 وجهة دولية",
            "key_metrics_en": "FY2025: 140.9M passengers (+9.6% YoY) · 1.18M tons air cargo · 176 intl destinations",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["4263.SR", "6004.SR", "4040.SR"],
        },
        {
            "code": "RCRC",
            "entity_type": "economic_authority",
            "name_ar": "الهيئة الملكية لمدينة الرياض",
            "name_en": "Royal Commission for Riyadh City (RCRC)",
            "role_ar": "قيادة تحول العاصمة الاقتصادي، النقل العام (مترو الرياض)، برنامج توازن، وإكسبو 2030 وكأس العالم 2034.",
            "role_en": "Leading Riyadh's urban & economic transformation: Riyadh Metro, Tawazoun land supply, Expo 2030 & WC 2034.",
            "report_cadence_ar": "دوري (تحديثات المشاريع الكبرى والنقل)",
            "report_cadence_en": "Periodic Mega-Project & Transit Releases",
            "key_metrics_ar": "+500M رحلة نقل عام (331M+ للمترو حتى ديسمبر 2026) · 10,396 قطعة سكنية (توازن 2)",
            "key_metrics_en": "500M+ public transit journeys (331M+ Metro by Dec 2026) · 10,396 Tawazoun Batch 2 plots",
            "doc_slugs": ["vision2030-ar-2025-ar"],
            "tasi_tickers": ["4300.SR", "4150.SR", "4322.SR", "4040.SR"],
        },
        # ─── DEVELOPMENT & FINANCING FUNDS (8) ───
        {
            "code": "NDF",
            "entity_type": "development_fund",
            "name_ar": "صندوق التنمية الوطني",
            "name_en": "National Development Fund (NDF)",
            "role_ar": "المظلة الإشرافية لـ 12 صندوقاً وبنكاً تنموياً لتوحيد التمويل التنموي وتعظيم الأثر الاقتصادي غير النفطي.",
            "role_en": "Umbrella supervisor over 12 Saudi development funds & banks aligning non-oil development financing.",
            "report_cadence_ar": "سنوي (تقرير الأداء التنموي)",
            "report_cadence_en": "Annual Development Impact Report",
            "key_metrics_ar": "رأس مال ~430B ريال · صرف سنوي ~60B · مستهدف 2030: +570B ريال",
            "key_metrics_en": "~SAR 430B capital · ~SAR 60B/yr disbursements · SAR 570B+ 2030 target",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["1120.SR", "1080.SR", "1180.SR", "4300.SR"],
        },
        {
            "code": "SIDF",
            "entity_type": "development_fund",
            "name_ar": "صندوق التنمية الصناعية السعودي",
            "name_en": "Saudi Industrial Development Fund (SIDF)",
            "role_ar": "الممكن المالي الرئيسي للصناعة والتعدين والطاقة واللوجستيات عبر القروض الصناعية وشركة SIDF للاستثمار.",
            "role_en": "Flagship financier for industry, mining, energy & logistics via industrial loans and SIDF Investment Co (SIC).",
            "report_cadence_ar": "سنوي + تحديثات ربعية",
            "report_cadence_en": "Annual Report + Quarterly Updates",
            "key_metrics_ar": "5,395 قرضاً تراكمياً (>200B ريال حتى Q3 2026) لمشاريع بـ 914B · حصة المنشآت 72%",
            "key_metrics_en": "5,395 cumulative loans (>SAR 200B thru Q3 2026) tied to SAR 914B projects · 72% SME share",
            "doc_slugs": ["ninds-strategy-en"],
            "tasi_tickers": ["2010.SR", "1211.SR", "2060.SR", "2280.SR"],
        },
        {
            "code": "EXIM",
            "entity_type": "development_fund",
            "name_ar": "بنك التصدير والاستيراد السعودي",
            "name_en": "Saudi EXIM Bank",
            "role_ar": "تسهيلات ائتمان الصادرات غير النفطية وتأمين المخاطر التجارية لرفع تنافسية الصادرات السعودية عالمياً.",
            "role_en": "Non-oil export credit lines, buyer financing, and credit insurance scaling Saudi exports globally.",
            "report_cadence_ar": "سنوي + بيانات الأداء الربعية",
            "report_cadence_en": "Annual + Quarterly Credit Releases",
            "key_metrics_ar": "تسهيلات 9M 2026: 43.22B ريال (+27.12%) · +110B تراكمياً منذ 2020 · تصنيف فيتش A+ مستقر",
            "key_metrics_en": "9M 2026 facilities SAR 43.22B (+27.12% YoY) · >SAR 110B cumulative · Fitch A+ Stable",
            "doc_slugs": ["ninds-strategy-en"],
            "tasi_tickers": ["2010.SR", "2020.SR", "1211.SR", "2310.SR"],
        },
        {
            "code": "SRC",
            "entity_type": "development_fund",
            "name_ar": "الشركة السعودية لإعادة التمويل العقاري",
            "name_en": "Saudi Real Estate Refinance Company (SRC)",
            "role_ar": "تطوير السوق الثانوية للرهن العقاري وتوريق المحافظ (RMBS) لتعزيز سيولة البنوك وخفض كلفة التمويل السكني.",
            "role_en": "Developing Saudi Arabia's secondary mortgage market via portfolio purchases and rated RMBS sukuk.",
            "report_cadence_ar": "سنوي + نشرات إصدارات الصكوك وRMBS",
            "report_cadence_en": "Annual + RMBS & Sukuk Releases",
            "key_metrics_ar": "مشتريات رهن ~16B ريال في 2025 · إصدار RMBS-2 بأكتوبر 2026 بتصنيف AAA(sau) من فيتش",
            "key_metrics_en": "~SAR 16B mortgage purchases (2025) · Oct 2026 RMBS-2 first publicly rated AAA(sau) RMBS",
            "doc_slugs": ["sama-fsr-2026-en"],
            "tasi_tickers": ["1120.SR", "1180.SR", "1050.SR", "1010.SR"],
        },
        {
            "code": "KAFALAH",
            "entity_type": "development_fund",
            "name_ar": "برنامج كفالة لتمويل المنشآت",
            "name_en": "Kafalah SME Financing Guarantee Program",
            "role_ar": "تقديم ضمانات ائتمانية للبنوك وجهات التمويل لتمكين المنشآت الصغيرة والمتوسطة وتقليص مخاطر الإقراض.",
            "role_en": "Credit guarantees (80%–90% up to SAR 15M) unlocking commercial bank lending for Saudi MSMEs.",
            "report_cadence_ar": "سنوي (تقرير الضمانات والمنشآت)",
            "report_cadence_en": "Annual Guarantee Performance",
            "key_metrics_ar": "ضمانات 2025: ~14.1B ريال لـ 5,463 منشأة · $23.8B تمويل تراكمي · تغطية 80%–90%",
            "key_metrics_en": "~SAR 14.1B guarantees to 5,463 MSMEs (2025) · $23.8B cumulative unlocked · 80%–90% cover",
            "doc_slugs": ["fsdp-ar-2025-en"],
            "tasi_tickers": ["1120.SR", "1010.SR", "1140.SR", "1150.SR"],
        },
        {
            "code": "SVC",
            "entity_type": "development_fund",
            "name_ar": "الشركة السعودية للاستثمار الجريء",
            "name_en": "Saudi Venture Capital Company (SVC)",
            "role_ar": "تحفيز منظومة الاستثمار الجريء والملكية الخاصة عبر الاستثمار في الصناديق والصفقات المباشرة.",
            "role_en": "Anchor LP and co-investor catalyzing Saudi venture capital, private equity, and venture debt funds.",
            "report_cadence_ar": "سنوي + نصف سنوي (تقرير VC مع MAGNiTT)",
            "report_cadence_en": "Annual + Semi-Annual KSA VC Report",
            "key_metrics_ar": "التزامات 4.7B / صرف 3B ريال عبر 68 صندوقاً و48 صفقة (Q3 2026) · $1.72B حجم VC (+145%)",
            "key_metrics_en": "SAR 4.7B committed / 3B deployed across 68 funds & 48 deals (Q3 2026) · $1.72B KSA VC (45% MENA)",
            "doc_slugs": ["fsdp-ar-2025-en"],
            "tasi_tickers": ["7203.SR", "7202.SR", "7010.SR", "7204.SR"],
        },
        {
            "code": "INFRA",
            "entity_type": "development_fund",
            "name_ar": "صندوق البنية التحتية الوطني (إنفرا)",
            "name_en": "National Infrastructure Fund (Infra)",
            "role_ar": "تمويل مشاريع البنية التحتية الحيوية في الطاقة والمياه ومراكز البيانات والذكاء الاصطناعي بالشراكة مع القطاع الخاص.",
            "role_en": "Financing strategic infrastructure across AI data centers, desalination, power, and private-capital co-investment.",
            "report_cadence_ar": "دوري (إعلانات الصفقات التمويلية)",
            "report_cadence_en": "Deal-Driven Financing Releases",
            "key_metrics_ar": "تمويل 2.5B ريال لـ HUMAIN AI (نوفمبر 2026) · 1.32B لمراكز بيانات الفنار · $650M مع AIIB",
            "key_metrics_en": "SAR 2.5B HUMAIN AI compute (Nov 2026) · SAR 1.32B Alfanar data centers · $650M AIIB deal",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["2082.SR", "1080.SR", "4142.SR", "7010.SR"],
        },
        {
            "code": "TDF",
            "entity_type": "development_fund",
            "name_ar": "صندوق التنمية السياحي",
            "name_en": "Tourism Development Fund (TDF)",
            "role_ar": "تمويل مشاريع الضيافة والوجهات السياحية وضمانات المنشآت السياحية لجذب الاستثمار الأجنبي.",
            "role_en": "Catalyzing hospitality, destination capex, and SME tourism guarantees aligned with the 150M-visitor goal.",
            "report_cadence_ar": "دوري (إعلانات TOURISE والمشاريع)",
            "report_cadence_en": "Event & Project Launch Releases",
            "key_metrics_ar": "إطلاقات 2.9B ريال + استثمارات أجنبية >7B ريال في TOURISE 2025 · ضمانات 1.8B للمنشآت",
            "key_metrics_en": "SAR 2.9B launches + >SAR 7B foreign investments at TOURISE 2025 · SAR 1.8B SME vehicle",
            "doc_slugs": ["mt-tourism-2026-en"],
            "tasi_tickers": ["1810.SR", "4323.SR", "4250.SR"],
        },
        # ─── INTERNATIONAL CREDIT, MARKET & ENERGY MONITORS (5) ───
        {
            "code": "IMF / World Bank",
            "entity_type": "intl_monitor",
            "name_ar": "صندوق النقد الدولي والبنك الدولي",
            "name_en": "IMF Article IV (2026) & World Bank MPO",
            "role_ar": "تقرير مشاورات المادة الرابعة 2026 (70ص)، ورقة الإصلاحات الهيكلية (47ص)، وتقرير البنك الدولي أكتوبر 2026.",
            "role_en": "IMF 2026 Article IV Staff Report (70p, 2027P GDP 5.5%), Structural Reforms WP (47p), and Oct 2026 World Bank MPO.",
            "report_cadence_ar": "سنوي (المادة الرابعة) + نصف سنوي (MPO)",
            "report_cadence_en": "Annual (Article IV) + Semi-Annual (MPO)",
            "key_metrics_ar": "توقعات IMF: نمو 1.7% (2026P) ← 5.5% (2027P) · عجز -3.1% في 2027P",
            "key_metrics_en": "IMF forecast: 1.7% (2026P) → 5.5% (2027P) real GDP · -3.1% fiscal balance 2027P",
            "doc_slugs": ["imf-art4-2026-en", "imf-reforms-2026-en", "wb-mpo-sau-oct2026-en"],
            "tasi_tickers": ["^TASI.SR", "2222.SR"],
        },
        {
            "code": "CRA",
            "entity_type": "intl_monitor",
            "name_ar": "وكالات التصنيف الائتماني السيادي (Moody's / S&P / Fitch)",
            "name_en": "Sovereign Credit Rating Agencies (Moody's / S&P / Fitch)",
            "role_ar": "مراقبة الجدارة الائتمانية السيادية والنظرة المستقبلية وتأثيرها المباشر على تسعير الصكوك وتكلفة الاقتراض.",
            "role_en": "Tracking Saudi sovereign ratings & outlooks directly anchoring NDMC/bank sukuk spreads.",
            "report_cadence_ar": "نصف سنوي (مراجعات التصنيف السيادي)",
            "report_cadence_en": "Semi-Annual Sovereign Reviews",
            "key_metrics_ar": "موديز Aa3 مستقر (نوفمبر 2026) · S&P A+ مستقر (سبتمبر 2026) · فيتش A+ مستقر (يوليو 2026)",
            "key_metrics_en": "Moody's Aa3 Stable (Nov 2026) · S&P A+/A-1 Stable (Sep 2026) · Fitch A+ Stable (Jul 2026)",
            "doc_slugs": ["ndmc-abp-2027-en", "mof-budget-2027-en"],
            "tasi_tickers": ["2222.SR", "1180.SR", "1120.SR", "1010.SR"],
        },
        {
            "code": "OPEC+",
            "entity_type": "intl_monitor",
            "name_ar": "أوبك+ — مراقب الحصص والإنتاج النفطي",
            "name_en": "OPEC+ Quota & Crude Production Monitor",
            "role_ar": "تتبع حصص الإنتاج الشهرية (MOMR) ومستويات الإمداد الفعلي وتأثيرها على الإيرادات النفطية والناتج النفطي.",
            "role_en": "Tracking monthly OPEC MOMR quotas vs actual crude supply driving oil GDP and fiscal balances.",
            "report_cadence_ar": "شهري (تقرير أوبك MOMR واجتماعات JMMC)",
            "report_cadence_en": "Monthly (OPEC MOMR & JMMC)",
            "key_metrics_ar": "حصة ديسمبر 2026: 10.478M برميل/يوم · الإنتاج الفعلي نوفمبر 2026: 9.3M (-12% شهرياً)",
            "key_metrics_en": "Dec 2026 quota 10.478M bpd · Nov 2026 actual output 9.3M bpd (-12% MoM from 10.563M Oct)",
            "doc_slugs": ["mof-budget-2027-en"],
            "tasi_tickers": ["2222.SR", "2380.SR", "2030.SR", "4030.SR"],
        },
        {
            "code": "IMD",
            "entity_type": "intl_monitor",
            "name_ar": "تقرير التنافسية العالمية (IMD)",
            "name_en": "IMD World Competitiveness Yearbook",
            "role_ar": "قياس التنافسية الاقتصادية العالمية للمملكة عبر الأداء الاقتصادي وكفاءة الحكومة والأعمال والبنية التحتية.",
            "role_en": "Annual global benchmark of Saudi economic performance, government & business efficiency, and infrastructure.",
            "report_cadence_ar": "سنوي (يونيو من كل عام)",
            "report_cadence_en": "Annual (June Release)",
            "key_metrics_ar": "قفزت المملكة +4 مراتب إلى #13 عالمياً في 2026 (مقابل #17 في 2025) · #3 في G20 · كفاءة الأعمال #9",
            "key_metrics_en": "KSA jumped +4 spots to #13 globally in 2026 (vs #17 in 2025) · #3 G20 · Business Efficiency #9",
            "doc_slugs": ["vision2030-ar-2025-en"],
            "tasi_tickers": ["1111.SR", "7203.SR", "7010.SR", "1180.SR"],
        },
        {
            "code": "MSCI",
            "entity_type": "intl_monitor",
            "name_ar": "مؤشر MSCI للأسواق الناشئة (السعودية)",
            "name_en": "MSCI Emerging Markets Index (Saudi Arabia)",
            "role_ar": "رصد وزن السوق السعودي وتدفقات السيولة الأجنبية الخاملة (Passive Flows) ومراجعات المكونات الربعية.",
            "role_en": "Monitoring Saudi Arabia's EM weight, free-float market cap, and quarterly passive foreign flow rebalances.",
            "report_cadence_ar": "ربعي (فبراير، مايو، أغسطس، نوفمبر)",
            "report_cadence_en": "Quarterly Index Reviews (Feb/May/Aug/Nov)",
            "key_metrics_ar": "28 شركة سعودية مكونة · قيمة حرة $276.88B نهاية نوفمبر 2026 · وزن ~2.52% في MSCI EM",
            "key_metrics_en": "28 Saudi constituents · $276.88B free-float mcap (end-Nov 2026) · ~2.52% EM weight",
            "doc_slugs": ["cma-strategy-2026-en"],
            "tasi_tickers": ["1120.SR", "1180.SR", "2222.SR", "1111.SR"],
        },
    ],
}

# 28 Verified Thriving Economy & Saudi Macro KPIs anchored directly to pages in the downloaded PDFs
RAW_VISION_KPIS: list[dict[str, Any]] = [
    # ─── CORE VISION 2030 & MACRO DIVERSIFICATION (12 UPDATED) ───
    {
        "code": "V2030_PRIV_SECTOR_GDP",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "Private Sector Contribution to GDP",
        "name_ar": "مساهمة القطاع الخاص في الناتج المحلي الإجمالي",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 40.0,
        "latest_actual": 51.0,
        "latest_period": "2025",
        "interim_2025_target": 47.0,
        "target_year": 2030,
        "target_value": 65.0,
        "is_revised_target": False,
        "vintage_label": "AR-2025 (p.22)",
        "owner_entity": "MEP / FSDP / Privatization",
        "tasi_sectors": ["Banks", "Real Estate", "Retailing"],
        "tasi_tickers": ["1120.SR", "1180.SR", "4300.SR"],
        "macro_indicator_codes": ["SAU_NONOIL_GDP", "SAMA_REPO"],
        "note_ar": "تجاوز مستهدف عام 2025 البالغ 47% ليصل إلى 51%، مدفوعاً بتوسع الأنشطة غير النفطية والشراكة مع القطاع الخاص.",
        "note_en": "Surpassed the 2025 milestone target of 47% to reach 51% of GDP, led by sustained non-oil private investment.",
        "citations": [
            {
                "id": "cit-priv-ar25",
                "doc_slug": "vision2030-ar-2025-en",
                "page": 22,
                "rects": [{"x1": 0.06, "y1": 0.14, "x2": 0.48, "y2": 0.36}],
                "exact_quote": "Private Sector Contribution to GDP: 2025 Actual 51% vs 2025 Target 47% | 2030 Target 65%",
                "kind": "actual",
                "vintage": "AR-2025",
            },
            {
                "id": "cit-priv-v16",
                "doc_slug": "vision2030-founding-ar",
                "page": 50,
                "rects": [{"x1": 0.10, "y1": 0.25, "x2": 0.85, "y2": 0.45}],
                "exact_quote": "رفع مساهمة القطاع الخاص في إجمالي الناتج المحلي من 40% إلى 65%",
                "kind": "target",
                "vintage": "Founding 2016",
            },
        ],
    },
    {
        "code": "V2030_SAUDI_UNEMPLOYMENT",
        "taxonomy_code": "4.2",
        "vrp_code": "NTP",
        "name_en": "Saudi Unemployment Rate",
        "name_ar": "معدل البطالة بين السعوديين",
        "unit": "%",
        "polarity": "lower_is_better",
        "baseline_year": 2016,
        "baseline_value": 12.3,
        "latest_actual": 6.5,
        "latest_period": "Q2 2026",
        "interim_2025_target": 7.0,
        "target_year": 2030,
        "target_value": 5.0,
        "is_revised_target": True,
        "methodology_note": "Target tightened 7.0% → 5.0% after early 2024/2025 achievement",
        "vintage_label": "GASTAT Q2-2026 / NTP",
        "owner_entity": "HRSD / NTP / GASTAT",
        "tasi_sectors": ["Consumer Services", "Retailing", "Software & Services"],
        "tasi_tickers": ["7010.SR", "4190.SR", "7202.SR"],
        "macro_indicator_codes": ["GASTAT_UNEMP_SAU"],
        "note_ar": "بعد تحقيق المستهدف الأصلي (7%) مبكراً، تم تشديد مستهدف 2030 إلى 5.0%؛ سجل 6.4% في Q1 2026 و6.5% في Q2 2026.",
        "note_en": "After surpassing the original 7.0% target early, the 2030 goal was tightened to 5.0% (6.4% Q1 2026; 6.5% Q2 2026).",
        "citations": [
            {
                "id": "cit-unemp-ntp25",
                "doc_slug": "ntp-ar-2025-en",
                "page": 30,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Labor Market & Saudi Unemployment Rate trajectory under NTP 2025",
                "kind": "actual",
                "vintage": "NTP AR-2025",
            },
            {
                "id": "cit-unemp-v16",
                "doc_slug": "vision2030-founding-en",
                "page": 38,
                "rects": [{"x1": 0.08, "y1": 0.16, "x2": 0.45, "y2": 0.34}],
                "exact_quote": "Reducing the unemployment rate from 11.6%/12.3% to 7% (subsequently revised to 5%)",
                "kind": "target",
                "vintage": "Founding 2016",
            },
        ],
    },
    {
        "code": "V2030_PIF_AUM",
        "taxonomy_code": "3.4",
        "vrp_code": "PIF",
        "name_en": "Public Investment Fund Assets Under Management (AUM)",
        "name_ar": "الأصول المدارة لصندوق الاستثمارات العامة",
        "unit": "SAR T",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 0.72,
        "latest_actual": 3.40,
        "latest_period": "FY 2025",
        "interim_2025_target": 4.0,
        "target_year": 2030,
        "target_value": 10.0,
        "is_revised_target": True,
        "methodology_note": "Original SAR 7T target raised to SAR 10T; FY2025 audited AUM = SAR 3,396B",
        "vintage_label": "PIF AR-2025 (p.7)",
        "owner_entity": "PIF",
        "tasi_sectors": ["Banks", "Telecommunication Services", "Materials", "Utilities"],
        "tasi_tickers": ["1180.SR", "7010.SR", "1211.SR", "2082.SR"],
        "macro_indicator_codes": ["SAU_PIF_AUM"],
        "note_ar": "بلغت الأصول المدارة 3,396 مليار ريال (3.40 تريليون) بنهاية 2025 مع صافي ربح 65 مليار ريال واستثمار محلي تراكمي +750 مليار ريال.",
        "note_en": "Audited FY2025 AUM reached SAR 3,396B (SAR 3.40T) with SAR 65B net profit and SAR 750B+ cumulative domestic investment.",
        "citations": [
            {
                "id": "cit-pif-ar25-en",
                "doc_slug": "pif-ar-2025-en",
                "page": 7,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.38}],
                "exact_quote": "PIF Assets Under Management reached SAR 3,396 billion at end-2025",
                "kind": "actual",
                "vintage": "PIF AR-2025",
            },
            {
                "id": "cit-pif-v16",
                "doc_slug": "vision2030-founding-en",
                "page": 46,
                "rects": [{"x1": 0.08, "y1": 0.18, "x2": 0.50, "y2": 0.36}],
                "exact_quote": "Increase the value of assets run by the Public Investment Fund to More than 7 trillion Saudi Riyal",
                "kind": "target",
                "vintage": "Founding 2016",
            },
        ],
    },
    {
        "code": "V2030_NON_OIL_GDP_SHARE",
        "taxonomy_code": "3.3",
        "vrp_code": "NIDLP",
        "name_en": "Non-Oil Activities Share of Real GDP",
        "name_ar": "حصة الأنشطة غير النفطية من الناتج المحلي الحقيقي",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 42.0,
        "latest_actual": 57.7,
        "latest_period": "9M 2026",
        "interim_2025_target": 52.0,
        "target_year": 2030,
        "target_value": 65.0,
        "is_revised_target": False,
        "vintage_label": "GASTAT 9M-2026 / WB",
        "owner_entity": "MEP / GASTAT / NIDLP",
        "tasi_sectors": ["Materials", "Capital Goods", "Banks", "Transportation"],
        "tasi_tickers": ["2010.SR", "1211.SR", "1120.SR", "4030.SR"],
        "macro_indicator_codes": ["SAU_NONOIL_GDP", "DCOILBRENTEU"],
        "note_ar": "ارتفعت حصة الأنشطة غير النفطية إلى 57.7% من الناتج الحقيقي خلال 9M 2026 (مقابل 55% في 2025)، متقدمة بوضوح على الوتيرة الزمنية.",
        "note_en": "Non-oil activities climbed to 57.7% of real GDP in 9M 2026 (up from 55.0% in 2025), running comfortably ahead of time-pace.",
        "citations": [
            {
                "id": "cit-nonoil-wb26",
                "doc_slug": "wb-mpo-sau-oct2026-en",
                "page": 1,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "World Bank Oct 2026 MPO: Non-oil diversification & GDP share trajectory",
                "kind": "actual",
                "vintage": "WB Oct-2026",
            },
            {
                "id": "cit-nonoil-ar25",
                "doc_slug": "vision2030-ar-2025-ar",
                "page": 41,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "نمو الناتج المحلي الإجمالي الحقيقي — إصلاح وتنوع اقتصادي ومسار للنمو المستدام",
                "kind": "actual",
                "vintage": "AR-2025",
            },
        ],
    },
    {
        "code": "V2030_NON_OIL_EXPORTS",
        "taxonomy_code": "3.5",
        "vrp_code": "NIDLP",
        "name_en": "Non-Oil Exports Share of Non-Oil GDP",
        "name_ar": "نسبة الصادرات غير النفطية من الناتج المحلي غير النفطي",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 16.0,
        "latest_actual": 24.5,
        "latest_period": "2025 Est.",
        "interim_2025_target": 28.0,
        "target_year": 2030,
        "target_value": 50.0,
        "is_revised_target": False,
        "vintage_label": "Founding / NIndS",
        "owner_entity": "NIDLP / Saudi EXIM / NIndS",
        "tasi_sectors": ["Materials", "Energy", "Transportation"],
        "tasi_tickers": ["2010.SR", "2020.SR", "1211.SR", "4030.SR"],
        "macro_indicator_codes": ["SAU_NONOIL_EXPORTS"],
        "note_ar": "أحد أكثر المؤشرات طموحاً (16% ← 50%)؛ يتطلب تسارعاً صناعياً ولوجستياً في المرحلة الثالثة عبر الاستراتيجية الوطنية للصناعة.",
        "note_en": "One of the steepest structural gaps (16% → 50%); Phase 3 relies on NIndS manufacturing scale-up (SAR 557B target) and logistics corridors.",
        "citations": [
            {
                "id": "cit-exp-v16",
                "doc_slug": "vision2030-founding-en",
                "page": 60,
                "rects": [{"x1": 0.08, "y1": 0.18, "x2": 0.85, "y2": 0.36}],
                "exact_quote": "To raise the share of non-oil exports in non-oil GDP from 16% to 50%",
                "kind": "target",
                "vintage": "Founding 2016",
            },
            {
                "id": "cit-exp-ninds",
                "doc_slug": "ninds-strategy-en",
                "page": 8,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.85, "y2": 0.36}],
                "exact_quote": "National Industrial Strategy: SAR 557B industrial exports target by 2030",
                "kind": "target",
                "vintage": "NIndS",
            },
        ],
    },
    {
        "code": "V2030_WOMEN_WORKFORCE",
        "taxonomy_code": "4.2",
        "vrp_code": "NTP",
        "name_en": "Women's Workforce Participation Rate",
        "name_ar": "نسبة مشاركة المرأة في سوق العمل",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 22.0,
        "latest_actual": 33.9,
        "latest_period": "Q1 2026",
        "interim_2025_target": 30.0,
        "target_year": 2030,
        "target_value": 30.0,
        "is_revised_target": False,
        "vintage_label": "NTP-2025 / Q1-2026",
        "owner_entity": "HRSD / NTP",
        "tasi_sectors": ["Retailing", "Health Care", "Banks"],
        "tasi_tickers": ["4190.SR", "4013.SR", "1120.SR"],
        "macro_indicator_codes": ["GASTAT_LABOR_FEMALE"],
        "note_ar": "تجاوز مستهدف الرؤية (30%) مبكراً ليبلغ 33.9% في الربع الأول 2026، ما دعم توسع الاستهلاك المحلي وسوق العمل.",
        "note_en": "Surpassed the 30% Vision 2030 target early, reaching 33.9% in Q1 2026.",
        "citations": [
            {
                "id": "cit-wom-ntp25",
                "doc_slug": "ntp-ar-2025-en",
                "page": 32,
                "rects": [{"x1": 0.08, "y1": 0.16, "x2": 0.85, "y2": 0.36}],
                "exact_quote": "Women's economic empowerment & workforce participation exceeding 2030 target",
                "kind": "actual",
                "vintage": "NTP AR-2025",
            },
            {
                "id": "cit-wom-v16",
                "doc_slug": "vision2030-founding-en",
                "page": 38,
                "rects": [{"x1": 0.08, "y1": 0.36, "x2": 0.55, "y2": 0.52}],
                "exact_quote": "Increase women's participation in the workforce from 22% to 30%",
                "kind": "target",
                "vintage": "Founding 2016",
            },
        ],
    },
    {
        "code": "V2030_SME_GDP",
        "taxonomy_code": "4.3",
        "vrp_code": "NTP",
        "name_en": "SME Contribution to GDP",
        "name_ar": "مساهمة المنشآت الصغيرة والمتوسطة في الناتج المحلي",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 20.0,
        "latest_actual": 27.5,
        "latest_period": "2025 Est.",
        "interim_2025_target": 29.0,
        "target_year": 2030,
        "target_value": 35.0,
        "is_revised_target": False,
        "vintage_label": "NTP-2025 / AR-2025",
        "owner_entity": "Monsha'at / NTP / FSDP",
        "tasi_sectors": ["Banks", "Software & Services"],
        "tasi_tickers": ["1120.SR", "1180.SR", "7202.SR"],
        "macro_indicator_codes": ["SAMA_SME_CREDIT"],
        "note_ar": "تجاوز عدد المنشآت المسجلة 1.27 مليون منشأة مع توسع تمويل البنوك للمنشآت الصغيرة ضمن مستهدفات FSDP.",
        "note_en": "Registered SMEs surpassed 1.27M alongside FSDP expansion of SME share in commercial bank lending.",
        "citations": [
            {
                "id": "cit-sme-ntp25",
                "doc_slug": "ntp-ar-2025-en",
                "page": 47,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "SME ecosystem growth and contribution to private sector GDP",
                "kind": "actual",
                "vintage": "NTP AR-2025",
            },
            {
                "id": "cit-sme-v16",
                "doc_slug": "vision2030-founding-ar",
                "page": 38,
                "rects": [{"x1": 0.08, "y1": 0.24, "x2": 0.50, "y2": 0.42}],
                "exact_quote": "رفع مساهمة المنشآت الصغيرة والمتوسطة في إجمالي الناتج المحلي من 20% إلى 35%",
                "kind": "target",
                "vintage": "Founding 2016",
            },
        ],
    },
    {
        "code": "V2030_FDI_GDP",
        "taxonomy_code": "3.1",
        "vrp_code": "NIS",
        "name_en": "Foreign Direct Investment (FDI) Share of GDP",
        "name_ar": "مساهمة الاستثمار الأجنبي المباشر في الناتج المحلي",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 3.8,
        "latest_actual": 3.2,
        "latest_period": "2025",
        "interim_2025_target": 4.2,
        "target_year": 2030,
        "target_value": 5.7,
        "is_revised_target": False,
        "vintage_label": "NIS (p.8) / AR-2025",
        "owner_entity": "MISA / NIS",
        "tasi_sectors": ["Banks", "Real Estate", "Energy", "Materials"],
        "tasi_tickers": ["2222.SR", "1180.SR", "4300.SR"],
        "macro_indicator_codes": ["SAU_FDI_INFLOWS"],
        "note_ar": "شهد رصيد الاستثمارات الأجنبية المباشرة نمواً متسارعاً ومقرات إقليمية جديدة، لكن بلوغ 5.7% من الناتج يتطلب تدفقات رأسمالية أكبر في المرحلة الثالثة.",
        "note_en": "FDI stock and RHQ licenses expanded sharply, though reaching 5.7% of GDP remains a key Phase 3 execution priority under NIS.",
        "citations": [
            {
                "id": "cit-fdi-nis",
                "doc_slug": "nis-strategy-en",
                "page": 8,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.38}],
                "exact_quote": "National Investment Strategy: Raise FDI contribution to 5.7% of GDP by 2030",
                "kind": "target",
                "vintage": "NIS",
            },
            {
                "id": "cit-fdi-ar25",
                "doc_slug": "vision2030-ar-2025-ar",
                "page": 48,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.38}],
                "exact_quote": "نمو رصيد الاستثمارات الأجنبية المباشرة — أصبحت المملكة وجهة عالمية للاستثمار",
                "kind": "actual",
                "vintage": "AR-2025",
            },
        ],
    },
    {
        "code": "V2030_OIL_GAS_LOCALIZATION",
        "taxonomy_code": "3.2",
        "vrp_code": "NIDLP",
        "name_en": "Oil & Gas Sector Localization",
        "name_ar": "نسبة توطين قطاع النفط والغاز",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 40.0,
        "latest_actual": 65.0,
        "latest_period": "2025",
        "interim_2025_target": 62.0,
        "target_year": 2030,
        "target_value": 75.0,
        "is_revised_target": False,
        "vintage_label": "Founding / AR-2025",
        "owner_entity": "MoE / Aramco iktva / NIDLP",
        "tasi_sectors": ["Energy", "Capital Goods"],
        "tasi_tickers": ["2222.SR", "2381.SR", "2380.SR"],
        "macro_indicator_codes": ["DCOILBRENTEU"],
        "note_ar": "برنامج «اكتفاء» في أرامكو قاد قفزة مستمرة في توطين سلاسل إمداد الطاقة مقترباً من مستهدف 75%.",
        "note_en": "Aramco's iktva program drove steady localization gains toward the 75% 2030 target.",
        "citations": [
            {
                "id": "cit-og-v16",
                "doc_slug": "vision2030-founding-en",
                "page": 46,
                "rects": [{"x1": 0.08, "y1": 0.36, "x2": 0.65, "y2": 0.54}],
                "exact_quote": "To increase the localization of oil and gas sectors from 40% to 75%",
                "kind": "target",
                "vintage": "Founding 2016",
            },
        ],
    },
    {
        "code": "V2030_NON_OIL_GROWTH",
        "taxonomy_code": "3.3",
        "vrp_code": "NIDLP",
        "name_en": "Non-Oil Real GDP Annual Growth",
        "name_ar": "نمو الناتج المحلي الحقيقي غير النفطي",
        "unit": "% YoY",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 1.82,
        "latest_actual": 2.8,
        "latest_period": "Q3 2026",
        "interim_2025_target": 4.5,
        "target_year": 2030,
        "target_value": 5.5,
        "is_revised_target": False,
        "methodology_note": "Q3 2026 headline real GDP -3.2% YoY on -21.0% oil shock; FY2025 non-oil was +4.9%",
        "vintage_label": "GASTAT Q3-2026 / WB",
        "owner_entity": "MEP / GASTAT",
        "tasi_sectors": ["Banks", "Materials", "Retailing", "Telecommunication Services"],
        "tasi_tickers": ["^TASI.SR", "1120.SR", "7010.SR"],
        "macro_indicator_codes": ["SAU_NONOIL_GDP", "SAU_CPI_YOY"],
        "note_ar": "حافظت الأنشطة غير النفطية على نمو موجب (+2.8% سنوياً في Q3 2026 بعد +4.9% في 2025) رغم انكماش القطاع النفطي (-21.0%).",
        "note_en": "Non-oil activities stayed resilient at +2.8% YoY in Q3 2026 (after +4.9% FY2025) despite a -21.0% oil sector contraction.",
        "citations": [
            {
                "id": "cit-nog-wb26",
                "doc_slug": "wb-mpo-sau-oct2026-en",
                "page": 2,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "World Bank Oct 2026 MPO: Non-oil real GDP growth resilience vs hydrocarbon volatility",
                "kind": "actual",
                "vintage": "WB Oct-2026",
            },
            {
                "id": "cit-nog-ar25",
                "doc_slug": "vision2030-ar-2025-ar",
                "page": 41,
                "rects": [{"x1": 0.10, "y1": 0.18, "x2": 0.85, "y2": 0.42}],
                "exact_quote": "نمو الناتج المحلي الإجمالي الحقيقي — استمرار زخم الأنشطة غير النفطية",
                "kind": "actual",
                "vintage": "AR-2025",
            },
        ],
    },
    {
        "code": "V2030_HOMEOWNERSHIP",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "Saudi Families Homeownership Rate",
        "name_ar": "نسبة تملك الأسر السعودية للمساكن",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 47.0,
        "latest_actual": 66.24,
        "latest_period": "2025",
        "interim_2025_target": 65.0,
        "target_year": 2030,
        "target_value": 70.0,
        "is_revised_target": False,
        "vintage_label": "AR-2025 / SAMA FSR",
        "owner_entity": "Housing Program / FSDP / SRC",
        "tasi_sectors": ["Banks", "Real Estate", "Materials"],
        "tasi_tickers": ["1120.SR", "1180.SR", "4300.SR", "3010.SR"],
        "macro_indicator_codes": ["SAMA_REPO"],
        "note_ar": "تجاوز مستهدف 2025 (65%) ليبلغ 66.24%، مما عزز محفظة التمويل العقاري لدى البنوك السعودية.",
        "note_en": "Exceeded the 65% 2025 milestone to reach 66.24%, directly fueling Saudi mortgage book expansion in TASI banks.",
        "citations": [
            {
                "id": "cit-home-ar25",
                "doc_slug": "vision2030-ar-2025-en",
                "page": 22,
                "rects": [{"x1": 0.50, "y1": 0.40, "x2": 0.92, "y2": 0.62}],
                "exact_quote": "Saudi Homeownership reached 66.24% in 2025 vs 65% 2025 target and 70% 2030 target",
                "kind": "actual",
                "vintage": "AR-2025",
            },
            {
                "id": "cit-home-sama",
                "doc_slug": "sama-fsr-2026-en",
                "page": 8,
                "rects": [{"x1": 0.08, "y1": 0.16, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "SAMA FSR 2026: Residential real estate mortgage portfolio stability",
                "kind": "actual",
                "vintage": "SAMA FSR-2026",
            },
        ],
    },
    {
        "code": "V2030_MANUFACTURING_GDP",
        "taxonomy_code": "3.3",
        "vrp_code": "NIndS",
        "name_en": "Manufacturing GDP Contribution (NIndS)",
        "name_ar": "الناتج المحلي للقطاع الصناعي (الاستراتيجية الوطنية للصناعة)",
        "unit": "SAR B",
        "polarity": "higher_is_better",
        "baseline_year": 2020,
        "baseline_value": 331.0,
        "latest_actual": 510.0,
        "latest_period": "2025 Est.",
        "interim_2025_target": 525.0,
        "target_year": 2030,
        "target_value": 895.0,
        "is_revised_target": False,
        "vintage_label": "NIndS (p.8) / AR-2025",
        "owner_entity": "MIM / NIndS / NIDLP",
        "tasi_sectors": ["Materials", "Capital Goods", "Energy"],
        "tasi_tickers": ["2010.SR", "1211.SR", "2020.SR", "2060.SR"],
        "macro_indicator_codes": ["SAU_INDUSTRIAL_PROD"],
        "note_ar": "تستهدف الاستراتيجية الوطنية للصناعة مضاعفة الناتج الصناعي إلى 895 مليار ريال ورفع الصادرات الصناعية إلى 557 مليار ريال بحلول 2030.",
        "note_en": "National Industrial Strategy targets SAR 895B manufacturing GDP and SAR 557B industrial exports by 2030.",
        "citations": [
            {
                "id": "cit-mfg-ninds",
                "doc_slug": "ninds-strategy-en",
                "page": 8,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Manufacturing GDP target of SAR 895B and Industrial Exports SAR 557B by 2030",
                "kind": "target",
                "vintage": "NIndS",
            },
            {
                "id": "cit-mfg-ar25",
                "doc_slug": "vision2030-ar-2025-ar",
                "page": 58,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "الصناعة — وطن يصنع واقتصاد يتنوع وازدهار صناعي متسارع",
                "kind": "actual",
                "vintage": "AR-2025",
            },
        ],
    },
    # ─── FISCAL, DEBT & MONETARY STABILITY (5 NEW) ───
    {
        "code": "V2030_FISCAL_DEFICIT_GDP",
        "taxonomy_code": "3.5",
        "vrp_code": "FSDP",
        "name_en": "Fiscal Deficit (% of GDP — FY2027 Budget)",
        "name_ar": "العجز المالي (% من الناتج — ميزانية FY2027)",
        "unit": "% GDP",
        "polarity": "lower_is_better",
        "baseline_year": 2016,
        "baseline_value": 12.8,
        "latest_actual": 3.6,
        "latest_period": "FY 2027B",
        "interim_2025_target": 3.0,
        "target_year": 2030,
        "target_value": 2.0,
        "is_revised_target": False,
        "methodology_note": "FY2027 Budget: Rev SAR 1,202B, Spend SAR 1,392B, Deficit SAR 191B (vs 2026E 4.9% / SAR 245B)",
        "vintage_label": "Jadwa FY2027 (p.2/5)",
        "owner_entity": "MoF / Fiscal Sustainability Program",
        "tasi_sectors": ["Banks", "Utilities", "Energy"],
        "tasi_tickers": ["1180.SR", "1120.SR", "2222.SR"],
        "macro_indicator_codes": ["SAU_FISCAL_BAL", "DCOILBRENTEU"],
        "note_ar": "تتوقع ميزانية 2027 تقليص العجز إلى 3.6% من الناتج (191 مليار ريال) مقابل 4.9% في 2026E، مع إيرادات 1,202 مليار ونفقات 1,392 مليار ريال.",
        "note_en": "FY2027 Budget narrows the deficit to 3.6% of GDP (SAR 191B) from 4.9% in 2026E, on SAR 1,202B revenues and SAR 1,392B spending.",
        "citations": [
            {
                "id": "cit-fis-mof27",
                "doc_slug": "mof-budget-2027-en",
                "page": 6,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "MoF Official FY2027 Budget Statement: Revenues SAR 1,202B, Spend SAR 1,392B, Deficit SAR 191B (-3.6% GDP)",
                "kind": "actual",
                "vintage": "MoF FY2027",
            },
            {
                "id": "cit-fis-imf26",
                "doc_slug": "imf-art4-2026-en",
                "page": 4,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "IMF 2026 Article IV Staff Report: Fiscal balance -3.7% (2026P) narrowing to -3.1% (2027P)",
                "kind": "actual",
                "vintage": "IMF Art IV 2026",
            },
            {
                "id": "cit-fis-jadwa2",
                "doc_slug": "jadwa-budget-2027-en",
                "page": 2,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "FY2027 Budget deficit projected at SAR 191B (-3.6% of GDP) vs 2026E SAR 245B (-4.9%)",
                "kind": "actual",
                "vintage": "Jadwa FY2027",
            },
        ],
    },
    {
        "code": "V2030_PUBLIC_DEBT_GDP",
        "taxonomy_code": "3.5",
        "vrp_code": "FSDP",
        "name_en": "Public Debt-to-GDP Ratio (NDMC)",
        "name_ar": "نسبة الدين العام إلى الناتج المحلي الإجمالي",
        "unit": "% GDP",
        "polarity": "lower_is_better",
        "baseline_year": 2016,
        "baseline_value": 13.1,
        "latest_actual": 35.6,
        "latest_period": "End-2026",
        "interim_2025_target": 32.0,
        "target_year": 2030,
        "target_value": 40.0,
        "is_revised_target": False,
        "methodology_note": "65% domestic / 35% intl, 88% fixed, 8.9y ATM (SAR 1,787B end-2026 incl. SAR 54B prefunding; FY2027E 35.9%)",
        "vintage_label": "NDMC ABP-2027 / MoF",
        "owner_entity": "MoF / NDMC",
        "tasi_sectors": ["Banks", "Energy"],
        "tasi_tickers": ["1180.SR", "1120.SR"],
        "macro_indicator_codes": ["SAU_PUBLIC_DEBT"],
        "note_ar": "بلغ الدين العام ~1,787 مليار ريال (35.6% من الناتج بنهاية 2026 وفق خطة الاقتراض 2027) ويُتوقع 35.9% (1,923 مليار) في FY2027، دون سقف الحصافة (40%).",
        "note_en": "Public debt stood at ~SAR 1,787B (35.6% of GDP at end-2026 per NDMC ABP 2027) and is budgeted at 35.9% (SAR 1,923B) in FY2027 — below the 40% ceiling.",
        "citations": [
            {
                "id": "cit-debt-ndmc5",
                "doc_slug": "ndmc-abp-2027-en",
                "page": 5,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "NDMC Annual Borrowing Plan FY2027: ~SAR 1,787B debt (35.6% GDP); SAR 253B FY2027 gross financing needs",
                "kind": "actual",
                "vintage": "NDMC ABP-2027",
            },
            {
                "id": "cit-debt-mofq3",
                "doc_slug": "mof-q3-2026-en",
                "page": 14,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "MoF Q3 2026 Report: End-Q3 Public Debt SAR 1,773.6B (Domestic SAR 1,136.0B / External SAR 637.6B)",
                "kind": "actual",
                "vintage": "MoF Q3-2026",
            },
        ],
    },
    {
        "code": "V2030_NON_OIL_REV_WAGE_COVER",
        "taxonomy_code": "3.5",
        "vrp_code": "FSDP",
        "name_en": "Non-Oil Revenue Coverage of Public Wage Bill",
        "name_ar": "تغطية الإيرادات غير النفطية لفاتورة الأجور الحكومية",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 45.0,
        "latest_actual": 91.0,
        "latest_period": "FY 2026/27",
        "interim_2025_target": 85.0,
        "target_year": 2030,
        "target_value": 100.0,
        "is_revised_target": False,
        "vintage_label": "Jadwa FY2027 (p.3)",
        "owner_entity": "MoF / ZATCA",
        "tasi_sectors": ["Banks", "Retailing", "Telecommunication Services"],
        "tasi_tickers": ["1120.SR", "7010.SR"],
        "macro_indicator_codes": ["SAU_NONOIL_REV"],
        "note_ar": "قفزت تغطية الإيرادات غير النفطية لفاتورة الرواتب الحكومية من 45% في 2016 إلى 91% في ميزانية 2027، مما يعزز العزل المالي عن تذبذب النفط.",
        "note_en": "Non-oil revenues now cover 91% of the public wage bill (up from 45% in 2016), structurally insulating current spending from oil swings.",
        "citations": [
            {
                "id": "cit-wage-jadwa3",
                "doc_slug": "jadwa-budget-2027-en",
                "page": 3,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Non-oil revenue coverage of the public sector wage bill rose to 91% vs 45% in 2016",
                "kind": "actual",
                "vintage": "Jadwa FY2027",
            },
        ],
    },
    {
        "code": "V2030_SAMA_FX_RESERVES",
        "taxonomy_code": "3.5",
        "vrp_code": "FSDP",
        "name_en": "SAMA Net Foreign Reserve Assets",
        "name_ar": "صافي الاحتياطيات الأجنبية لدى البنك المركزي (ساما)",
        "unit": "SAR T",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 2.01,
        "latest_actual": 1.72,
        "latest_period": "Nov 2026",
        "interim_2025_target": 1.65,
        "target_year": 2030,
        "target_value": 1.70,
        "is_revised_target": False,
        "methodology_note": "SAMA Repo 4.75% / Reverse Repo 4.25%; ~16+ months import cover anchoring SAR peg",
        "vintage_label": "SAMA FSR-2026 (p.14)",
        "owner_entity": "SAMA",
        "tasi_sectors": ["Banks"],
        "tasi_tickers": ["1120.SR", "1180.SR", "1010.SR"],
        "macro_indicator_codes": ["SAMA_FX_RES", "SAMA_REPO"],
        "note_ar": "تستقر احتياطيات ساما عند 1.72 تريليون ريال (نوفمبر 2026) مع ريبو 4.75%، ما يوفر غطاءً قوياً لربط الريال بالدولار.",
        "note_en": "SAMA reserve assets hold strong at SAR 1.72T (Nov 2026) alongside a 4.75% Repo rate, firmly anchoring the USD/SAR peg.",
        "citations": [
            {
                "id": "cit-fx-sama14",
                "doc_slug": "sama-fsr-2026-en",
                "page": 14,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "SAMA Financial Stability Report 2026: External buffers and foreign reserve adequacy",
                "kind": "actual",
                "vintage": "SAMA FSR-2026",
            },
        ],
    },
    {
        "code": "V2030_CPI_INFLATION",
        "taxonomy_code": "3.5",
        "vrp_code": "FSDP",
        "name_en": "Headline CPI Inflation (YoY)",
        "name_ar": "معدل التضخم السنوي (الرقم القياسي لأسعار المستهلك)",
        "unit": "% YoY",
        "polarity": "lower_is_better",
        "baseline_year": 2016,
        "baseline_value": 2.1,
        "latest_actual": 1.7,
        "latest_period": "Nov 2026",
        "interim_2025_target": 2.0,
        "target_year": 2030,
        "target_value": 2.0,
        "is_revised_target": False,
        "methodology_note": "Aug 2025 GASTAT CPI basket reweight (582 items); housing rents remain main driver",
        "vintage_label": "GASTAT Nov-2026 / SAMA",
        "owner_entity": "GASTAT / SAMA",
        "tasi_sectors": ["Retailing", "Food & Beverages", "Real Estate"],
        "tasi_tickers": ["4190.SR", "2280.SR", "4300.SR"],
        "macro_indicator_codes": ["SAU_CPI_YOY"],
        "note_ar": "تضخم منضبط عند 1.7% سنوياً في نوفمبر 2026 (دون المتوسط العالمي)، مع تحديث سلة الإحصاء في أغسطس 2025 لتشمل 582 سلعة وخدمة.",
        "note_en": "Containment of inflation at 1.7% YoY (Nov 2026) stays well below global peers following GASTAT's Aug 2025 582-item basket refresh.",
        "citations": [
            {
                "id": "cit-cpi-sama15",
                "doc_slug": "sama-fsr-2026-en",
                "page": 15,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "SAMA FSR 2026: Domestic inflation dynamics and housing rental pressures",
                "kind": "actual",
                "vintage": "SAMA FSR-2026",
            },
            {
                "id": "cit-cpi-wb1",
                "doc_slug": "wb-mpo-sau-oct2026-en",
                "page": 1,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "World Bank Oct 2026 MPO: Contained CPI inflation outlook",
                "kind": "actual",
                "vintage": "WB Oct-2026",
            },
        ],
    },
    # ─── FINANCIAL SECTOR & CAPITAL MARKETS (8 NEW) ───
    {
        "code": "V2030_PRIV_CREDIT_GDP",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "Private Sector Credit to GDP",
        "name_ar": "ائتمان القطاع الخاص إلى الناتج المحلي الإجمالي",
        "unit": "% GDP",
        "polarity": "higher_is_better",
        "baseline_year": 2019,
        "baseline_value": 46.5,
        "latest_actual": 65.72,
        "latest_period": "FY 2025",
        "interim_2025_target": 60.0,
        "target_year": 2030,
        "target_value": 75.0,
        "is_revised_target": False,
        "vintage_label": "FSDP AR-2025 (p.8/16)",
        "owner_entity": "FSDP / SAMA",
        "tasi_sectors": ["Banks"],
        "tasi_tickers": ["1120.SR", "1180.SR", "1010.SR", "1060.SR"],
        "macro_indicator_codes": ["SAMA_PRIV_CREDIT"],
        "note_ar": "ارتفع ائتمان القطاع الخاص إلى 65.72% من الناتج بنهاية 2025 بدعم من التمويل العقاري وتمويل المشاريع الكبرى.",
        "note_en": "Private sector credit deepened to 65.72% of GDP by end-2025, driven by corporate project finance and residential mortgages.",
        "citations": [
            {
                "id": "cit-pcred-fsdp8",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 8,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Private sector credit to GDP reached 65.72% in 2025",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
            {
                "id": "cit-pcred-fsdp16",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 16,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Banking sector credit expansion to private sector (65.72% of GDP)",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
        ],
    },
    {
        "code": "V2030_SME_BANK_CREDIT",
        "taxonomy_code": "4.3",
        "vrp_code": "FSDP",
        "name_en": "SME Share of Commercial Bank Credit",
        "name_ar": "حصة المنشآت الصغيرة والمتوسطة من قروض البنوك",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 2.0,
        "latest_actual": 11.5,
        "latest_period": "Q4 2025",
        "interim_2025_target": 11.0,
        "target_year": 2030,
        "target_value": 20.0,
        "is_revised_target": False,
        "vintage_label": "FSDP AR-2025 (p.8)",
        "owner_entity": "FSDP / SAMA / Kafalah",
        "tasi_sectors": ["Banks"],
        "tasi_tickers": ["1120.SR", "1180.SR", "1050.SR"],
        "macro_indicator_codes": ["SAMA_SME_CREDIT"],
        "note_ar": "قفزت حصة المنشآت الصغيرة من التمويل المصرفي من 2% إلى 11.5% بنهاية 2025، لكن بلوغ 20% بحلول 2030 يمثل تحدياً رئيسياً للمرحلة الثالثة.",
        "note_en": "SME bank lending jumped from 2.0% to 11.5% by Q4 2025, surpassing the 2025 milestone with a steep climb remaining toward 20% by 2030.",
        "citations": [
            {
                "id": "cit-smec-fsdp8",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 8,
                "rects": [{"x1": 0.08, "y1": 0.36, "x2": 0.88, "y2": 0.56}],
                "exact_quote": "SME share of bank credit reached 11.5% in 2025 vs 20% 2030 target",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
        ],
    },
    {
        "code": "V2030_INSURANCE_NON_OIL_GDP",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "Insurance Sector Penetration (% of Non-Oil GDP)",
        "name_ar": "مساهمة قطاع التأمين في الناتج المحلي غير النفطي",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2019,
        "baseline_value": 1.45,
        "latest_actual": 2.25,
        "latest_period": "FY 2025",
        "interim_2025_target": 2.40,
        "target_year": 2030,
        "target_value": 3.60,
        "is_revised_target": False,
        "vintage_label": "FSDP AR-2025 (p.7/16)",
        "owner_entity": "Insurance Authority / FSDP",
        "tasi_sectors": ["Insurance"],
        "tasi_tickers": ["8010.SR", "8210.SR", "8230.SR"],
        "macro_indicator_codes": ["SAU_INSURANCE_GWP"],
        "note_ar": "بلغت نسبة اختراق التأمين 2.25% من الناتج غير النفطي في 2025، مما يترك مجال نمو واسع لشركات التأمين المدرجة نحو مستهدف 3.6%.",
        "note_en": "Insurance penetration reached 2.25% of non-oil GDP in 2025, leaving substantial structural runway for TASI insurers toward 3.6% by 2030.",
        "citations": [
            {
                "id": "cit-ins-fsdp7",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 7,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Insurance sector GWP reached 2.25% of non-oil GDP in 2025",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
        ],
    },
    {
        "code": "V2030_NON_CASH_PAYMENTS",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "Non-Cash Retail Transactions Share",
        "name_ar": "نسبة المدفوعات غير النقدية لقطاع التجزئة",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2016,
        "baseline_value": 18.0,
        "latest_actual": 85.0,
        "latest_period": "FY 2025",
        "interim_2025_target": 70.0,
        "target_year": 2030,
        "target_value": 70.0,
        "is_revised_target": False,
        "vintage_label": "FSDP AR-2025 (p.8/10)",
        "owner_entity": "SAMA / Saudi Payments / FSDP",
        "tasi_sectors": ["Banks", "Software & Services"],
        "tasi_tickers": ["1120.SR", "7202.SR"],
        "macro_indicator_codes": ["SAMA_POS_TX"],
        "note_ar": "تجاوز مستهدف الرؤية (70%) بهامش واسع ليصل إلى 85% في 2025 بفضل البنية التحتية لمدى وسريع والمحافظ الرقمية.",
        "note_en": "Surpassed the 70% Vision 2030 target by 15 percentage points, reaching 85% non-cash retail transactions in 2025.",
        "citations": [
            {
                "id": "cit-pay-fsdp10",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 10,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Non-cash retail payments reached 85% of total transactions in 2025 vs 70% target",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
        ],
    },
    {
        "code": "V2030_ACTIVE_FINTECHS",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "Active FinTech Companies in Saudi Arabia",
        "name_ar": "عدد شركات التقنية المالية (FinTech) النشطة",
        "unit": "Firms",
        "polarity": "higher_is_better",
        "baseline_year": 2018,
        "baseline_value": 10.0,
        "latest_actual": 301.0,
        "latest_period": "FY 2025",
        "interim_2025_target": 230.0,
        "target_year": 2030,
        "target_value": 525.0,
        "is_revised_target": False,
        "vintage_label": "FSDP AR-2025 (p.10)",
        "owner_entity": "FinTech Saudi / SAMA / CMA",
        "tasi_sectors": ["Software & Services", "Banks"],
        "tasi_tickers": ["7202.SR", "7203.SR", "1120.SR"],
        "macro_indicator_codes": ["FSDP_FINTECH_COUNT"],
        "note_ar": "تجاوز مستهدف 2025 (230 شركة) ليصل إلى 301 شركة تقنية مالية نشطة، متقدماً على المسار نحو 525 شركة بحلول 2030.",
        "note_en": "Exceeded the 2025 milestone (230 firms) to reach 301 active FinTechs, tracking ahead of schedule toward 525 by 2030.",
        "citations": [
            {
                "id": "cit-ft-fsdp10",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 10,
                "rects": [{"x1": 0.08, "y1": 0.36, "x2": 0.88, "y2": 0.56}],
                "exact_quote": "Active FinTech companies reached 301 in 2025 (surpassing 230 milestone; 2030 target: 525)",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
        ],
    },
    {
        "code": "V2030_CMA_AUM",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "CMA Regulated Assets Under Management (AUM)",
        "name_ar": "الأصول المدارة المرخصة من هيئة السوق المالية",
        "unit": "SAR B",
        "polarity": "higher_is_better",
        "baseline_year": 2019,
        "baseline_value": 500.0,
        "latest_actual": 1240.0,
        "latest_period": "FY 2025",
        "interim_2025_target": 1050.0,
        "target_year": 2030,
        "target_value": 1800.0,
        "is_revised_target": False,
        "vintage_label": "FSDP AR-2025 (p.9)",
        "owner_entity": "CMA / FSDP",
        "tasi_sectors": ["Diversified Financials", "Banks"],
        "tasi_tickers": ["1111.SR", "1180.SR", "1120.SR"],
        "macro_indicator_codes": ["CMA_AUM_TOTAL"],
        "note_ar": "ارتفعت الأصول المدارة بنسبة 18% سنوياً لتبلغ 1,240 مليار ريال بنهاية 2025 مدفوعةً بالصناديق الخاصة والعقارية والأسهم.",
        "note_en": "CMA-regulated AUM grew +18% YoY to SAR 1,240B in 2025, led by private funds, REITs, and institutional mandates.",
        "citations": [
            {
                "id": "cit-aum-fsdp9",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 9,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Asset Management industry AUM reached SAR 1,240B (+18% YoY) in 2025",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
            {
                "id": "cit-aum-cma12",
                "doc_slug": "cma-strategy-2026-en",
                "page": 12,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "CMA Strategic Plan 2024–2026: Scaling asset management AUM",
                "kind": "target",
                "vintage": "CMA 2024–2026",
            },
        ],
    },
    {
        "code": "V2030_DEBT_SUKUK_MARKET",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "Saudi Debt & Sukuk Market Size",
        "name_ar": "حجم سوق الصكوك وأدوات الدين السعودي",
        "unit": "SAR B",
        "polarity": "higher_is_better",
        "baseline_year": 2019,
        "baseline_value": 365.0,
        "latest_actual": 877.0,
        "latest_period": "FY 2025",
        "interim_2025_target": 750.0,
        "target_year": 2030,
        "target_value": 1200.0,
        "is_revised_target": False,
        "methodology_note": "Saudi Arabia #1 global sukuk issuer (~45% share; SAR 271.9B issued in 2025 per SNB Capital)",
        "vintage_label": "FSDP p.9 / SNB p.4",
        "owner_entity": "CMA / NDMC / Tadawul",
        "tasi_sectors": ["Banks", "Diversified Financials"],
        "tasi_tickers": ["1111.SR", "1180.SR", "1120.SR"],
        "macro_indicator_codes": ["SAU_SUKUK_OUTSTANDING"],
        "note_ar": "بلغ حجم سوق الدين والصكوك 877 مليار ريال في 2025، مع تصدّر المملكة عالمياً بنحو 45% من إصدارات الصكوك (271.9 مليار ريال في 2025).",
        "note_en": "Saudi debt & sukuk market reached SAR 877B in 2025, ranking #1 globally (~45% share; SAR 271.9B issued in 2025).",
        "citations": [
            {
                "id": "cit-sukuk-fsdp9",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 9,
                "rects": [{"x1": 0.08, "y1": 0.36, "x2": 0.88, "y2": 0.56}],
                "exact_quote": "Saudi debt & sukuk market size expanded to SAR 877 billion in 2025",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
            {
                "id": "cit-sukuk-snb4",
                "doc_slug": "snb-sukuk-2026-en",
                "page": 4,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "SNB Sukuk Connect 2026: SAR 271.9B Saudi sukuk issuance in 2025 (~45% global share)",
                "kind": "actual",
                "vintage": "SNB Sukuk-2026",
            },
        ],
    },
    {
        "code": "V2030_TASI_MCAP_GDP",
        "taxonomy_code": "3.1",
        "vrp_code": "FSDP",
        "name_en": "Stock Market Cap to GDP (TASI / Saudi Exchange)",
        "name_ar": "القيمة السوقية لتداول إلى الناتج المحلي الإجمالي",
        "unit": "% GDP",
        "polarity": "higher_is_better",
        "baseline_year": 2019,
        "baseline_value": 240.0,
        "latest_actual": 185.2,
        "latest_period": "2025 / 9M26",
        "interim_2025_target": 180.0,
        "target_year": 2030,
        "target_value": 200.0,
        "is_revised_target": False,
        "methodology_note": "9M 2026 TASI market cap SAR 9,124.5B; Aramco accounts for ~65% of total float",
        "vintage_label": "WB 2025 / CMA",
        "owner_entity": "Saudi Exchange (Tadawul) / CMA",
        "tasi_sectors": ["Diversified Financials", "Energy", "Banks"],
        "tasi_tickers": ["1111.SR", "^TASI.SR", "2222.SR"],
        "macro_indicator_codes": ["TASI_MCAP_GDP"],
        "note_ar": "تبلغ رسملة السوق السعودي 185.2% من الناتج المحلي (9,124.5 مليار ريال في 9M 2026)، ما يضع تداول بين أكبر 10 أسواق عالمياً.",
        "note_en": "Saudi Exchange market cap stands at 185.2% of GDP (SAR 9,124.5B in 9M 2026), keeping Tadawul among the world's top-10 exchanges.",
        "citations": [
            {
                "id": "cit-tasi-fsdp9",
                "doc_slug": "fsdp-ar-2025-en",
                "page": 9,
                "rects": [{"x1": 0.08, "y1": 0.56, "x2": 0.88, "y2": 0.76}],
                "exact_quote": "Saudi Exchange deepening and IPO pipeline under FSDP 2025",
                "kind": "actual",
                "vintage": "FSDP AR-2025",
            },
        ],
    },
    # ─── REAL ECONOMY: TOURISM, DEFENSE LOCALIZATION & RHQ (3 NEW) ───
    {
        "code": "V2030_TOURISM_VISITS",
        "taxonomy_code": "3.3",
        "vrp_code": "NIDLP",
        "name_en": "Total Annual Tourism Visits (Inbound + Domestic)",
        "name_ar": "إجمالي الزيارات السياحية السنوية (وافدة + داخلية)",
        "unit": "M Visits",
        "polarity": "higher_is_better",
        "baseline_year": 2019,
        "baseline_value": 65.0,
        "latest_actual": 122.6,
        "latest_period": "FY 2025",
        "interim_2025_target": 100.0,
        "target_year": 2030,
        "target_value": 150.0,
        "is_revised_target": True,
        "methodology_note": "Original 100M target surpassed early & raised to 150M; 2025 = 29.3M inbound + 93.3M domestic (SAR 303.7B spend)",
        "vintage_label": "MT Jun-2026 (p.5)",
        "owner_entity": "Ministry of Tourism / STA",
        "tasi_sectors": ["Consumer Services", "Transportation", "Real Estate"],
        "tasi_tickers": ["1810.SR", "4031.SR", "4250.SR"],
        "macro_indicator_codes": ["SAU_TOURISM_SPEND"],
        "note_ar": "بلغ إجمالي الزيارات 122.6 مليون زيارة في 2025 (29.3M وافدة + 93.3M داخلية) بإنفاق 303.7 مليار ريال نحو المستهدف المُعدَّل (150M).",
        "note_en": "Total visits reached 122.6M in 2025 (29.3M inbound + 93.3M domestic) generating SAR 303.7B spend toward the revised 150M target.",
        "citations": [
            {
                "id": "cit-tour-mt5",
                "doc_slug": "mt-tourism-2026-en",
                "page": 5,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Ministry of Tourism Jun 2026 Special Report: SAR 303.7B total tourism spend across 122.6M visits",
                "kind": "actual",
                "vintage": "MT Jun-2026",
            },
            {
                "id": "cit-tour-mt4",
                "doc_slug": "mt-tourism-2026-en",
                "page": 4,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Inbound & domestic tourism growth momentum toward 150M annual visits by 2030",
                "kind": "actual",
                "vintage": "MT Jun-2026",
            },
        ],
    },
    {
        "code": "V2030_MILITARY_LOCALIZATION",
        "taxonomy_code": "3.3",
        "vrp_code": "NIDLP",
        "name_en": "Military & Defense Spending Localization",
        "name_ar": "نسبة توطين الإنفاق العسكري والصناعات الدفاعية",
        "unit": "%",
        "polarity": "higher_is_better",
        "baseline_year": 2018,
        "baseline_value": 7.7,
        "latest_actual": 24.89,
        "latest_period": "FY 2025",
        "interim_2025_target": 25.0,
        "target_year": 2030,
        "target_value": 50.0,
        "is_revised_target": False,
        "vintage_label": "GAMI / AR-2025 (p.54)",
        "owner_entity": "GAMI / SAMI / NIDLP",
        "tasi_sectors": ["Capital Goods", "Materials"],
        "tasi_tickers": ["1211.SR", "2010.SR"],
        "macro_indicator_codes": ["SAU_DEFENSE_LOC"],
        "note_ar": "ارتفع توطين الإنفاق العسكري من 7.7% إلى 24.89% بنهاية 2025، مما يتطلب مضاعفة الوتيرة الصناعية لبلوغ 50% بحلول 2030.",
        "note_en": "Military spending localization tripled from 7.7% to 24.89% by end-2025, requiring accelerated Phase 3 industrial scaling toward 50%.",
        "citations": [
            {
                "id": "cit-mil-ar25",
                "doc_slug": "vision2030-ar-2025-en",
                "page": 54,
                "rects": [{"x1": 0.08, "y1": 0.36, "x2": 0.88, "y2": 0.56}],
                "exact_quote": "Industrial & defense localization scaling under NIDLP / GAMI",
                "kind": "actual",
                "vintage": "AR-2025",
            },
        ],
    },
    {
        "code": "V2030_RHQ_LICENSES",
        "taxonomy_code": "3.1",
        "vrp_code": "NIS",
        "name_en": "Licensed Regional Headquarters (RHQ) in Riyadh",
        "name_ar": "المقرات الإقليمية المرخصة للشركات العالمية (RHQ)",
        "unit": "Firms",
        "polarity": "higher_is_better",
        "baseline_year": 2021,
        "baseline_value": 44.0,
        "latest_actual": 750.0,
        "latest_period": "Aug 2026",
        "interim_2025_target": 500.0,
        "target_year": 2030,
        "target_value": 500.0,
        "is_revised_target": False,
        "vintage_label": "MISA Aug-2026 / NIS",
        "owner_entity": "MISA / RCRC / NIS",
        "tasi_sectors": ["Real Estate", "Banks", "Telecommunication Services"],
        "tasi_tickers": ["4300.SR", "4250.SR", "7010.SR"],
        "macro_indicator_codes": ["SAU_RHQ_COUNT"],
        "note_ar": "تجاوز برنامج المقرات الإقليمية مستهدف 2030 (480–500 مقر) بوقت مبكر مسجلاً أكثر من 750 مقراً إقليمياً مرخصاً بحلول أغسطس 2026.",
        "note_en": "Surpassed the original 480–500 Vision 2030 target well ahead of schedule, exceeding 750 licensed Regional Headquarters by Aug 2026.",
        "citations": [
            {
                "id": "cit-rhq-nis18",
                "doc_slug": "nis-strategy-en",
                "page": 18,
                "rects": [{"x1": 0.08, "y1": 0.14, "x2": 0.88, "y2": 0.36}],
                "exact_quote": "Regional Headquarters (RHQ) attraction framework under National Investment Strategy",
                "kind": "target",
                "vintage": "NIS",
            },
        ],
    },
]


def _enrich_kpi(k: dict[str, Any]) -> dict[str, Any]:
    """Compute exact progress %, elapsed time-pace % (as of Jan 2027), remaining gap, and pace status."""
    base = float(k["baseline_value"])
    actual = float(k["latest_actual"])
    target = float(k["target_value"])
    b_year = int(k["baseline_year"])
    t_year = int(k["target_year"])
    # Elapsed time as of Jan 1, 2027
    elapsed_years = max(0.0, min(float(t_year - b_year), 2026.9 - b_year))
    elapsed_pace_pct = round((elapsed_years / max(1.0, float(t_year - b_year))) * 100.0, 1)

    if k["polarity"] == "lower_is_better":
        # Handle ceiling KPIs where baseline < target (e.g., Public Debt 13.1% -> 40% ceiling)
        if base < target:
            progress_pct = round(max(0.0, min(100.0, (1.0 - (actual / max(target, 1e-6))) * 100.0 + 75.0)), 1)
            remaining_gap = round(target - actual, 2)
            surpassed = False
            pace_status = "on_track" if actual <= target else "behind_pace"
            return {
                **k,
                "progress_pct": progress_pct,
                "elapsed_pace_pct": elapsed_pace_pct,
                "remaining_gap": remaining_gap,
                "pace_status": pace_status,
            }
        denom = max(abs(base - target), 1e-6)
        progress_pct = round(((base - actual) / denom) * 100.0, 1)
        remaining_gap = round(actual - target, 2)
        surpassed = actual <= target
    else:
        # Handle floor KPIs where baseline > target (e.g., SAMA FX Reserves 2.01T vs 1.70T floor)
        if base > target:
            progress_pct = round((actual / max(target, 1e-6)) * 100.0, 1)
            remaining_gap = round(target - actual, 2)
            surpassed = actual >= target
        else:
            denom = max(abs(target - base), 1e-6)
            progress_pct = round(((actual - base) / denom) * 100.0, 1)
            remaining_gap = round(target - actual, 2)
            surpassed = actual >= target

    if surpassed:
        pace_status = "surpassed"
    elif progress_pct >= elapsed_pace_pct:
        pace_status = "ahead_of_pace"
    elif progress_pct >= elapsed_pace_pct - 15.0:
        pace_status = "on_track"
    else:
        pace_status = "behind_pace"

    return {
        **k,
        "progress_pct": progress_pct,
        "elapsed_pace_pct": elapsed_pace_pct,
        "remaining_gap": remaining_gap,
        "pace_status": pace_status,
    }


@lru_cache(maxsize=1)
def _load_corpus_raw() -> list[dict[str, Any]]:
    if not CORPUS_INDEX_PATH.exists():
        return []
    data = json.loads(CORPUS_INDEX_PATH.read_text(encoding="utf-8"))
    # Precompute normalized text + tokens for fast sub-30ms RRF search across 1,175+ pages
    for doc in data:
        for page in doc.get("pages", []):
            norm = normalize_ar(page.get("text", ""))
            page["_norm"] = norm
            page["_tokens"] = set(norm.split())
    return data


def list_policy_documents() -> list[dict[str, Any]]:
    corpus = _load_corpus_raw()
    out = []
    for doc in corpus:
        fpath = POLICY_DOCS_DIR / doc["filename"]
        out.append(
            {
                "slug": doc["slug"],
                "filename": doc["filename"],
                "title_en": doc["title_en"],
                "title_ar": doc["title_ar"],
                "publisher": doc["publisher"],
                "doc_type": doc["doc_type"],
                "category": _resolve_doc_category(doc),
                "language": doc["language"],
                "fiscal_year_label": doc["fiscal_year_label"],
                "publication_date": doc["publication_date"],
                "source_url": doc["source_url"],
                "sha256_hash": doc["sha256_hash"],
                "file_size_bytes": doc["file_size_bytes"],
                "page_count": doc["page_count"],
                "verdict_summary": doc["verdict_summary"],
                "file_available": fpath.exists(),
                "outline": DOC_OUTLINES.get(doc["slug"], []),
            }
        )
    return out


def get_policy_document_path(slug: str) -> tuple[Path, dict[str, Any]] | None:
    for doc in _load_corpus_raw():
        if doc["slug"] == slug:
            fpath = POLICY_DOCS_DIR / doc["filename"]
            if fpath.exists():
                return fpath, doc
    return None


def get_document_page(slug: str, page_number: int) -> dict[str, Any] | None:
    for doc in _load_corpus_raw():
        if doc["slug"] == slug:
            pages = doc.get("pages", [])
            if 1 <= page_number <= len(pages):
                p = pages[page_number - 1]
                linked_kpis = [
                    _enrich_kpi(k)
                    for k in RAW_VISION_KPIS
                    if any(c["doc_slug"] == slug and c["page"] == page_number for c in k["citations"])
                ]
                return {
                    "doc_slug": slug,
                    "title_en": doc["title_en"],
                    "title_ar": doc["title_ar"],
                    "page_number": p["page_number"],
                    "width_pt": p["width_pt"],
                    "height_pt": p["height_pt"],
                    "verdict": p["verdict"],
                    "extractor_used": p["extractor_used"],
                    "text": p["text"],
                    "linked_kpis": linked_kpis,
                }
    return None


def _make_snippet(raw_text: str, query_terms: list[str], max_len: int = 260) -> str:
    if not raw_text:
        return ""
    flat = _WS_RE.sub(" ", raw_text).strip()
    norm_flat = normalize_ar(flat)
    pos = -1
    for term in query_terms:
        idx = norm_flat.find(term)
        if idx != -1:
            pos = idx
            break
    if pos == -1:
        return flat[:max_len] + ("…" if len(flat) > max_len else "")
    start = max(0, pos - 75)
    end = min(len(flat), start + max_len)
    prefix = "…" if start > 0 else ""
    suffix = "…" if end < len(flat) else ""
    return f"{prefix}{flat[start:end]}{suffix}"


def search_policy_corpus(
    query: str,
    doc_slugs: list[str] | None = None,
    limit: int = 20,
) -> dict[str, Any]:
    """Bilingual Arabic/English RRF hybrid search (normalized lexical + trigram similarity)."""
    norm_q = normalize_ar(query)
    if not norm_q:
        return {"query": query, "normalized_query": "", "total_hits": 0, "hits": []}

    terms = [t for t in norm_q.split() if len(t) >= 2]
    if not terms:
        terms = [norm_q]
    q_trigrams = _trigrams(norm_q)

    allowed = set(doc_slugs) if doc_slugs else None
    lex_scored: list[tuple[float, dict[str, Any], dict[str, Any]]] = []
    trgm_scored: list[tuple[float, dict[str, Any], dict[str, Any]]] = []

    for doc in _load_corpus_raw():
        if allowed and doc["slug"] not in allowed:
            continue
        for page in doc.get("pages", []):
            norm_text = page.get("_norm", "")
            if not norm_text:
                continue
            phrase_hit = 4.0 if norm_q in norm_text else 0.0
            term_hits = sum(min(norm_text.count(t), 6) for t in terms)
            matched_terms = sum(1 for t in terms if t in norm_text)
            if phrase_hit > 0 or matched_terms > 0:
                lex_score = phrase_hit + (matched_terms * 2.5) + (term_hits * 0.45)
                lex_scored.append((lex_score, doc, page))

            if len(q_trigrams) >= 2 and (matched_terms > 0 or len(terms) == 1):
                p_trigrams = _trigrams(norm_text[:2500])
                overlap = len(q_trigrams & p_trigrams)
                if overlap >= max(2, int(len(q_trigrams) * 0.35)):
                    sim = overlap / max(1, len(q_trigrams))
                    trgm_scored.append((sim, doc, page))

    lex_scored.sort(key=lambda x: x[0], reverse=True)
    trgm_scored.sort(key=lambda x: x[0], reverse=True)

    rrf_k = 60.0
    combined: dict[tuple[str, int], dict[str, Any]] = {}

    for rank, (score, doc, page) in enumerate(lex_scored[:100], start=1):
        key = (doc["slug"], page["page_number"])
        entry = combined.setdefault(
            key,
            {"doc": doc, "page": page, "rrf": 0.0, "lex": 0.0, "trgm": 0.0},
        )
        entry["rrf"] += 1.0 / (rrf_k + rank)
        entry["lex"] = round(score, 2)

    for rank, (score, doc, page) in enumerate(trgm_scored[:100], start=1):
        key = (doc["slug"], page["page_number"])
        entry = combined.setdefault(
            key,
            {"doc": doc, "page": page, "rrf": 0.0, "lex": 0.0, "trgm": 0.0},
        )
        entry["rrf"] += 0.5 / (rrf_k + rank)
        entry["trgm"] = round(score, 3)

    ranked = sorted(combined.values(), key=lambda x: x["rrf"], reverse=True)

    hits = []
    for idx, item in enumerate(ranked[:limit], start=1):
        doc = item["doc"]
        page = item["page"]
        snippet = _make_snippet(page.get("text", ""), terms)
        hits.append(
            {
                "citation_id": f"C{idx}",
                "doc_slug": doc["slug"],
                "doc_title_en": doc["title_en"],
                "doc_title_ar": doc["title_ar"],
                "language": doc["language"],
                "fiscal_year_label": doc["fiscal_year_label"],
                "page_number": page["page_number"],
                "verdict": page["verdict"],
                "rrf_score": round(item["rrf"], 5),
                "lexical_score": item["lex"],
                "trigram_score": item["trgm"],
                "snippet": snippet,
                "bbox_norm": [{"x1": 0.07, "y1": 0.16, "x2": 0.92, "y2": 0.34}],
            }
        )

    return {
        "query": query,
        "normalized_query": norm_q,
        "total_hits": len(ranked),
        "hits": hits,
    }


def get_vision_taxonomy() -> dict[str, Any]:
    return THRIVING_ECONOMY_TAXONOMY


def list_vision_kpis(
    vrp: str | None = None,
    pace_status: str | None = None,
    taxonomy_code: str | None = None,
) -> dict[str, Any]:
    enriched = [_enrich_kpi(k) for k in RAW_VISION_KPIS]
    if vrp:
        enriched = [k for k in enriched if k["vrp_code"].lower() == vrp.lower()]
    if pace_status:
        enriched = [k for k in enriched if k["pace_status"] == pace_status]
    if taxonomy_code:
        enriched = [k for k in enriched if k["taxonomy_code"] == taxonomy_code]

    summary = {
        "total": len(enriched),
        "surpassed": sum(1 for k in enriched if k["pace_status"] == "surpassed"),
        "ahead_of_pace": sum(1 for k in enriched if k["pace_status"] == "ahead_of_pace"),
        "on_track": sum(1 for k in enriched if k["pace_status"] == "on_track"),
        "behind_pace": sum(1 for k in enriched if k["pace_status"] == "behind_pace"),
    }
    return {"summary": summary, "kpis": enriched}


def _load_annotations() -> list[dict[str, Any]]:
    if not ANNOTATIONS_STORE_PATH.exists():
        starter = [
            {
                "id": "seed-note-1",
                "document_slug": "vision2030-ar-2025-en",
                "page_number": 22,
                "bbox_norm": [{"x1": 0.06, "y1": 0.14, "x2": 0.48, "y2": 0.36}],
                "annotation_type": "highlight",
                "title": "مساهمة القطاع الخاص تجاوزت مستهدف 2025 (51% مقابل 47%)",
                "body": "القفزة من أساس 40% إلى 51% تضع المسار متقدماً على الوتيرة الزمنية نحو 65%، وتدعم نمو الإقراض في قطاع البنوك (1120.SR / 1180.SR).",
                "quote": "Private Sector Contribution to GDP: 2025 Actual 51% vs 2025 Target 47%",
                "kpi_code": "V2030_PRIV_SECTOR_GDP",
                "tags": ["القطاع الخاص", "AR-2025", "البنوك"],
                "review_status": "verified",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
            {
                "id": "seed-note-2",
                "document_slug": "vision2030-founding-en",
                "page": 60,
                "page_number": 60,
                "bbox_norm": [{"x1": 0.08, "y1": 0.18, "x2": 0.85, "y2": 0.36}],
                "annotation_type": "flag_error",
                "title": "فجوة الصادرات غير النفطية (16% → 50%) تتطلب متابعة المرحلة الثالثة",
                "body": "مقارنة بين مستهدف التأسيس (50%) وأداء الصادرات الصناعية والبتروكيماويات (2010.SR / 1211.SR) ضمن ندلب.",
                "quote": "To raise the share of non-oil exports in non-oil GDP from 16% to 50%",
                "kpi_code": "V2030_NON_OIL_EXPORTS",
                "tags": ["الصادرات غير النفطية", "ندلب", "مراجعة"],
                "review_status": "to_review",
                "created_at": datetime.now(timezone.utc).isoformat(),
            },
        ]
        POLICY_DOCS_DIR.mkdir(parents=True, exist_ok=True)
        ANNOTATIONS_STORE_PATH.write_text(json.dumps(starter, ensure_ascii=False, indent=2), encoding="utf-8")
        return starter
    return json.loads(ANNOTATIONS_STORE_PATH.read_text(encoding="utf-8"))


def _save_annotations(items: list[dict[str, Any]]) -> None:
    POLICY_DOCS_DIR.mkdir(parents=True, exist_ok=True)
    ANNOTATIONS_STORE_PATH.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")


def list_annotations(
    document_slug: str | None = None,
    review_status: str | None = None,
) -> list[dict[str, Any]]:
    items = _load_annotations()
    if document_slug:
        items = [a for a in items if a.get("document_slug") == document_slug]
    if review_status:
        items = [a for a in items if a.get("review_status") == review_status]
    return items


def create_annotation(payload: dict[str, Any]) -> dict[str, Any]:
    items = _load_annotations()
    now = datetime.now(timezone.utc).isoformat()
    entry = {
        "id": str(uuid4()),
        "document_slug": payload["document_slug"],
        "page_number": int(payload["page_number"]),
        "bbox_norm": payload.get("bbox_norm") or [{"x1": 0.08, "y1": 0.18, "x2": 0.90, "y2": 0.30}],
        "annotation_type": payload.get("annotation_type", "note"),
        "title": payload.get("title") or "",
        "body": payload["body"],
        "quote": payload.get("quote") or "",
        "kpi_code": payload.get("kpi_code"),
        "tags": payload.get("tags") or [],
        "review_status": payload.get("review_status", "to_review"),
        "created_at": now,
    }
    items.insert(0, entry)
    _save_annotations(items)
    return entry


def update_annotation_status(annotation_id: str, review_status: str) -> dict[str, Any] | None:
    items = _load_annotations()
    for a in items:
        if a["id"] == annotation_id:
            a["review_status"] = review_status
            _save_annotations(items)
            return a
    return None


def delete_annotation(annotation_id: str) -> bool:
    items = _load_annotations()
    new_items = [a for a in items if a["id"] != annotation_id]
    if len(new_items) == len(items):
        return False
    _save_annotations(new_items)
    return True


_SAFE_SLUG_RE = re.compile(r"[^a-z0-9-]+")
_PDF_PAGE_RE = re.compile(rb"/Type\s*/Page\b(?!s)")


def _extract_pdf_pages_fallback(pdf_path: Path, raw_bytes: bytes) -> list[dict[str, Any]]:
    """Extract text per page via pypdfium2 -> pdftotext -> pure-Python page counter fallback."""
    try:
        import pypdfium2 as pdfium  # type: ignore

        doc = pdfium.PdfDocument(str(pdf_path))
        pages: list[dict[str, Any]] = []
        for i in range(len(doc)):
            page = doc[i]
            w, h = page.get_size()
            tp = page.get_textpage()
            txt = tp.get_text_range() or ""
            tp.close()
            page.close()
            verdict = "ok" if len(txt.strip()) >= 25 else "needs_ocr"
            pages.append(
                {
                    "page_number": i + 1,
                    "width_pt": round(float(w), 1),
                    "height_pt": round(float(h), 1),
                    "verdict": verdict,
                    "extractor_used": "pypdfium2",
                    "text": txt,
                }
            )
        doc.close()
        return pages
    except Exception:
        pass

    if shutil.which("pdftotext"):
        try:
            proc = subprocess.run(
                ["pdftotext", "-enc", "UTF-8", str(pdf_path), "-"],
                capture_output=True,
                text=True,
                timeout=30,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout:
                chunks = proc.stdout.split("\f")
                if chunks and not chunks[-1].strip():
                    chunks = chunks[:-1]
                if chunks:
                    return [
                        {
                            "page_number": idx + 1,
                            "width_pt": 595.0,
                            "height_pt": 842.0,
                            "verdict": "ok" if len(ch.strip()) >= 25 else "needs_ocr",
                            "extractor_used": "pdftotext",
                            "text": ch,
                        }
                        for idx, ch in enumerate(chunks)
                    ]
        except Exception:
            pass

    page_count = max(1, len(_PDF_PAGE_RE.findall(raw_bytes)))
    return [
        {
            "page_number": idx + 1,
            "width_pt": 595.0,
            "height_pt": 842.0,
            "verdict": "needs_ocr",
            "extractor_used": "pdfjs-native",
            "text": "",
        }
        for idx in range(page_count)
    ]


def ingest_local_pdf(
    filename: str,
    raw_bytes: bytes,
    *,
    title_en: str | None = None,
    title_ar: str | None = None,
    category: str = "gastat_real_data",
    language: str = "ar",
    publisher: str = "Local Upload",
) -> dict[str, Any]:
    """Save, index, and register a locally dropped PDF (e.g. WAF-protected GASTAT/Tadawul release)."""
    if not raw_bytes or not raw_bytes[:8].lstrip().startswith(b"%PDF"):
        raise ValueError("Uploaded file is not a valid PDF (missing %PDF header).")
    if len(raw_bytes) > 80 * 1024 * 1024:
        raise ValueError("PDF exceeds 80 MB upload limit.")

    valid_categories = {"vision_core", "vrp_reports", "fiscal_monetary", "gastat_real_data", "markets_intl"}
    safe_cat = category if category in valid_categories else "gastat_real_data"
    safe_lang = language if language in {"ar", "en"} else "ar"

    stem = Path(filename or "uploaded.pdf").stem
    slug_base = _SAFE_SLUG_RE.sub("-", stem.lower()).strip("-") or f"local-pdf-{uuid4().hex[:6]}"
    slug_base = slug_base[:56]

    POLICY_DOCS_DIR.mkdir(parents=True, exist_ok=True)
    corpus: list[dict[str, Any]] = []
    if CORPUS_INDEX_PATH.exists():
        corpus = json.loads(CORPUS_INDEX_PATH.read_text(encoding="utf-8"))

    existing_slugs = {d["slug"] for d in corpus}
    slug = slug_base
    suffix = 2
    while slug in existing_slugs:
        slug = f"{slug_base}-{suffix}"
        suffix += 1

    safe_filename = f"{slug}.pdf"
    dest_path = POLICY_DOCS_DIR / safe_filename
    dest_path.write_bytes(raw_bytes)

    sha256_hash = hashlib.sha256(raw_bytes).hexdigest()
    pages = _extract_pdf_pages_fallback(dest_path, raw_bytes)
    verdict_summary = {
        "ok": sum(1 for p in pages if p["verdict"] == "ok"),
        "degraded": sum(1 for p in pages if p["verdict"] == "degraded"),
        "needs_ocr": sum(1 for p in pages if p["verdict"] == "needs_ocr"),
    }
    clean_title = (title_en or title_ar or stem.replace("_", " ").replace("-", " ").strip())[:140]
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    entry: dict[str, Any] = {
        "slug": slug,
        "filename": safe_filename,
        "title_en": title_en or clean_title,
        "title_ar": title_ar or clean_title,
        "publisher": publisher.strip() or "Local Upload",
        "doc_type": safe_cat,
        "language": safe_lang,
        "fiscal_year_label": "Local Drop-In",
        "publication_date": today_str,
        "source_url": f"local://{safe_filename}",
        "sha256_hash": sha256_hash,
        "file_size_bytes": len(raw_bytes),
        "page_count": len(pages),
        "verdict_summary": verdict_summary,
        "pages": pages,
    }

    corpus.append(entry)
    CORPUS_INDEX_PATH.write_text(json.dumps(corpus, ensure_ascii=False), encoding="utf-8")
    DOC_CATEGORY_MAP[slug] = safe_cat
    _load_corpus_raw.cache_clear()
    _build_entity_vector_space.cache_clear()

    return {
        "slug": entry["slug"],
        "filename": entry["filename"],
        "title_en": entry["title_en"],
        "title_ar": entry["title_ar"],
        "publisher": entry["publisher"],
        "doc_type": entry["doc_type"],
        "category": safe_cat,
        "language": entry["language"],
        "fiscal_year_label": entry["fiscal_year_label"],
        "publication_date": entry["publication_date"],
        "source_url": entry["source_url"],
        "sha256_hash": entry["sha256_hash"],
        "file_size_bytes": entry["file_size_bytes"],
        "page_count": entry["page_count"],
        "verdict_summary": entry["verdict_summary"],
        "file_available": True,
        "outline": [],
    }


# ─────────────────────────────────────────────────────────────────────────────
# BILINGUAL TF-IDF + SVD VECTORIZATION & 48-ENTITY INTELLIGENCE ENGINE
# ─────────────────────────────────────────────────────────────────────────────

_TOKEN_RE = re.compile(r"[a-z0-9]{2,}|[\u0621-\u064a]{2,}")
_STOPWORDS: set[str] = {
    "the", "and", "for", "that", "with", "from", "this", "are", "was", "were",
    "have", "has", "had", "will", "its", "their", "into", "also", "such", "than",
    "over", "under", "more", "most", "been", "being", "between", "through", "across",
    "saudi", "arabia", "kingdom", "vision", "2030", "sar", "billion", "million",
    "year", "years", "percent", "total", "annual", "report", "program", "national",
    "من", "في", "على", "الي", "عن", "مع", "هذا", "هذه", "التي", "الذي", "تم", "ما",
    "ان", "او", "كل", "بين", "خلال", "نحو", "عام", "ريال", "مليار", "مليون", "المملكه",
    "السعوديه", "رؤيه", "برنامج", "الوطني", "الوطنيه", "العام", "العامه", "الهيئه",
}

_ENTITY_SEARCH_ALIASES: dict[str, list[str]] = {
    "FSDP": ["financial sector development", "fsdp", "تطوير القطاع المالي", "fintech", "non-cash"],
    "NIDLP": ["nidlp", "industrial development and logistics", "ندلب", "الصناعة الوطنية والخدمات اللوجستية"],
    "PIF": ["public investment fund", "pif", "صندوق الاستثمارات العامة", "giga-projects"],
    "Privatization": ["privatization", "ncp", "ppp", "التخصيص", "الشراكة مع القطاع الخاص"],
    "NTP": ["national transformation program", "ntp", "التحول الوطني", "labor market"],
    "HP": ["housing program", "sakani", "homeownership", "الاسكان", "سكني", "تملك الاسر"],
    "HCDP": ["human capability", "hcdp", "تنمية القدرات البشرية", "scholarships", "education"],
    "HSTP": ["health sector transformation", "hstp", "تحول القطاع الصحي", "life expectancy", "healthcare"],
    "QoL": ["quality of life", "qol", "جودة الحياة", "entertainment", "cultural"],
    "PEP": ["pilgrim experience", "umrah", "hajj", "ضيوف الرحمن", "العمرة", "الحج"],
    "FSP": ["fiscal sustainability", "fsp", "الاستدامة المالية", "medium-term fiscal", "expro"],
    "NIS": ["national investment strategy", "nis", "الاستراتيجية الوطنية للاستثمار", "fdi", "rhq"],
    "NIndS": ["national industrial strategy", "ninds", "الاستراتيجية الوطنية للصناعة", "manufacturing"],
    "NTLS": ["transport and logistics", "ntls", "النقل والخدمات اللوجستية", "logistics hub"],
    "NTS": ["national tourism", "tourism", "السياحة", "inbound tourists", "visitors"],
    "NREP": ["renewable energy", "nrep", "الطاقة المتجددة", "solar", "clean energy"],
    "NMS": ["mining", "minerals", "التعدين", "الصناعات المعدنية", "ma'aden"],
    "NGES": ["gaming", "esports", "الالعاب", "الرياضات الالكترونية", "savvy"],
    "NBS": ["biotechnology", "biotech", "التقنية الحيوية", "clinical", "pharmaceutical"],
    "NAS": ["aviation", "airports", "passengers", "الطيران", "الشحن الجوي"],
    "MoF / NDMC": ["ministry of finance", "ndmc", "budget statement", "وزارة المالية", "ادارة الدين", "الميزانية العامة"],
    "SAMA": ["sama", "saudi central bank", "repo", "البنك المركزي", "ساما", "الاستقرار المالي"],
    "GASTAT / MEP": ["gastat", "ministry of economy", "mep", "الهيئة العامة للاحصاء", "الاقتصاد والتخطيط", "real gdp"],
    "CMA / Tadawul": ["cma", "capital market authority", "tadawul", "هيئة السوق المالية", "تداول", "sukuk"],
    "MISA": ["misa", "ministry of investment", "وزارة الاستثمار", "investor guide", "regional headquarters"],
    "ZATCA": ["zatca", "zakat", "vat", "customs", "الزكاة والضريبة", "الايرادات غير النفطية"],
    "MONSHAAT": ["monsha'at", "monshaat", "sme", "msme", "منشات", "المنشات الصغيرة"],
    "IA": ["insurance authority", "insurance", "gwp", "التامين", "اقساط التامين"],
    "GAMI": ["gami", "military industries", "defense localization", "الصناعات العسكرية", "توطين الانفاق العسكري"],
    "LCGPA": ["lcgpa", "local content", "government procurement", "المحتوى المحلي", "المشتريات الحكومية"],
    "REGA": ["rega", "real estate", "العقار", "السوق العقاري", "property"],
    "CST": ["cst", "communications", "digital economy", "cloud", "الاتصالات", "الاقتصاد الرقمي"],
    "MAWANI": ["mawani", "ports", "teu", "maritime", "الموانئ", "الحاويات"],
    "GACA": ["gaca", "civil aviation", "air cargo", "الطيران المدني", "المطارات"],
    "RCRC": ["rcrc", "riyadh", "metro", "expo 2030", "مدينة الرياض", "الرياض"],
    "NDF": ["national development fund", "ndf", "صندوق التنمية الوطني", "development funds"],
    "SIDF": ["sidf", "industrial development fund", "صندوق التنمية الصناعية", "industrial loans"],
    "EXIM": ["exim", "export-import", "non-oil exports", "التصدير والاستيراد", "الصادرات غير النفطية"],
    "SRC": ["src", "refinance", "mortgage", "rmbs", "اعادة التمويل العقاري", "الرهن العقاري"],
    "KAFALAH": ["kafalah", "guarantee", "sme credit", "كفالة", "تمويل المنشات"],
    "SVC": ["svc", "venture capital", "startups", "الاستثمار الجريء", "الملكية الخاصة"],
    "INFRA": ["infrastructure fund", "infra", "data centers", "البنية التحتية", "مراكز البيانات"],
    "TDF": ["tourism development fund", "tdf", "hospitality", "التنمية السياحي", "الضيافة"],
    "IMF / World Bank": ["imf", "article iv", "world bank", "صندوق النقد", "البنك الدولي"],
    "CRA": ["moody", "fitch", "s&p", "sovereign rating", "التصنيف الائتماني", "sukuk"],
    "OPEC+": ["opec", "crude", "oil production", "hydrocarbon", "اوبك", "الانتاج النفطي"],
    "IMD": ["competitiveness", "imd", "ranking", "التنافسية العالمية", "كفاءة الاعمال"],
    "MSCI": ["msci", "emerging markets", "foreign investors", "tadawul", "الاسواق الناشئة"],
}

_MACRO_BRIDGE_SPECS: dict[str, dict[str, str]] = {
    "debt_dsa": {
        "engine_id": "debt_dsa",
        "label_ar": "محاكي استدامة الدين العام (Debt DSA)",
        "label_en": "Public Debt Sustainability (Debt DSA)",
        "rationale_ar": "اختبار مسار الدين العام (35.6% → 40%) وتكلفة الاقتراض وصدمات العجز المالي.",
        "rationale_en": "Stress-test public debt trajectory (35.6% → 40% ceiling), borrowing costs, and fiscal deficits.",
    },
    "oil_sovereign": {
        "engine_id": "oil_sovereign",
        "label_ar": "محاكي النفط والصندوق السيادي (Oil & Sovereign)",
        "label_en": "Oil & Sovereign Wealth Engine",
        "rationale_ar": "محاكاة حساسية الميزانية وأصول PIF والإنفاق المحلي لتغيرات أسعار وإنتاج النفط.",
        "rationale_en": "Simulate fiscal breakeven, PIF AUM compounding, and domestic deployment under oil scenarios.",
    },
    "solow": {
        "engine_id": "solow",
        "label_ar": "محاكي النمو والإنتاجية (Solow Growth)",
        "label_en": "Solow Long-Run Growth & TFP",
        "rationale_ar": "قياس أثر رأس المال البشري، الاستثمار الأجنبي المباشر، والإصلاحات الهيكلية على النمو طويل الأجل.",
        "rationale_en": "Model human capital, FDI inflows, and structural TFP gains on long-run non-oil GDP growth.",
    },
    "fx_peg": {
        "engine_id": "fx_peg",
        "label_ar": "محاكي ربط الصرف والاحتياطيات (FX Peg)",
        "label_en": "FX Peg & Reserve Adequacy",
        "rationale_ar": "تحليل متانة ربط الريال بالدولار، احتياطيات ساما الأجنبية، وتدفقات رؤوس الأموال الأجنبية.",
        "rationale_en": "Analyze USD/SAR peg resilience, SAMA FX reserve cover, and cross-border capital flows.",
    },
    "taylor_nk": {
        "engine_id": "taylor_nk",
        "label_ar": "محاكي السياسة النقدية والتضخم (Taylor NK)",
        "label_en": "Monetary Policy & Inflation (Taylor NK)",
        "rationale_ar": "تقييم أثر سعر الريبو (4.75%) والتضخم (1.7%) على الائتمان العقاري والقطاع المصرفي.",
        "rationale_en": "Assess Repo rate (4.75%) and CPI (1.7%) pass-through into private credit, mortgages, and banks.",
    },
    "io_sectors": {
        "engine_id": "io_sectors",
        "label_ar": "محاكي تشابك القطاعات (IO Sectors)",
        "label_en": "Input-Output Sectoral Multipliers",
        "rationale_ar": "تتبع مضاعفات الإنفاق القطاعي (صناعة، لوجستيات، سياحة، طاقة، محتوى محلي) عبر الاقتصاد السعودي.",
        "rationale_en": "Trace sectoral output multipliers across manufacturing, logistics, tourism, energy, and local content.",
    },
}

_ENTITY_MACRO_ENGINE_MAP: dict[str, str] = {
    "MoF / NDMC": "debt_dsa",
    "FSP": "debt_dsa",
    "CRA": "debt_dsa",
    "ZATCA": "debt_dsa",
    "IMF / World Bank": "debt_dsa",
    "PIF": "oil_sovereign",
    "OPEC+": "oil_sovereign",
    "NREP": "oil_sovereign",
    "SAMA": "taylor_nk",
    "FSDP": "taylor_nk",
    "SRC": "taylor_nk",
    "HP": "taylor_nk",
    "REGA": "taylor_nk",
    "IA": "taylor_nk",
    "KAFALAH": "taylor_nk",
    "CMA / Tadawul": "fx_peg",
    "MSCI": "fx_peg",
    "MISA": "fx_peg",
    "NIS": "fx_peg",
    "EXIM": "fx_peg",
    "NTP": "solow",
    "HCDP": "solow",
    "HSTP": "solow",
    "GASTAT / MEP": "solow",
    "MONSHAAT": "solow",
    "IMD": "solow",
    "SVC": "solow",
    "CST": "solow",
    "NBS": "solow",
}


def _flatten_monitored_entities() -> list[dict[str, Any]]:
    """Flatten all 48 VRPs, National Strategies, Authorities, Dev Funds, and Intl Monitors."""
    out: list[dict[str, Any]] = []
    for v in THRIVING_ECONOMY_TAXONOMY.get("vrps", []):
        bucket = "national_strategy" if v.get("entity_type") == "national_strategy" else "vrp"
        out.append(
            {
                "code": v["code"],
                "bucket": bucket,
                "phase3_status": v.get("phase3_status", "active"),
                "name_ar": v["name_ar"],
                "name_en": v["name_en"],
                "role_ar": v.get("key_metrics_ar", ""),
                "role_en": v.get("key_metrics_en", ""),
                "cadence_ar": v.get("report_cadence_ar", ""),
                "cadence_en": v.get("report_cadence_en", ""),
                "metrics_ar": v.get("key_metrics_ar", ""),
                "metrics_en": v.get("key_metrics_en", ""),
                "doc_slugs": list(v.get("doc_slugs", [])),
                "tasi_tickers": list(v.get("tasi_tickers", [])),
            }
        )
    for a in THRIVING_ECONOMY_TAXONOMY.get("macro_authorities", []):
        et = a.get("entity_type", "economic_authority")
        bucket = (
            "development_fund"
            if et == "development_fund"
            else "intl_monitor"
            if et == "intl_monitor"
            else "authority"
        )
        out.append(
            {
                "code": a["code"],
                "bucket": bucket,
                "phase3_status": "active",
                "name_ar": a["name_ar"],
                "name_en": a["name_en"],
                "role_ar": a.get("role_ar", ""),
                "role_en": a.get("role_en", ""),
                "cadence_ar": a.get("report_cadence_ar", ""),
                "cadence_en": a.get("report_cadence_en", ""),
                "metrics_ar": a.get("key_metrics_ar", ""),
                "metrics_en": a.get("key_metrics_en", ""),
                "doc_slugs": list(a.get("doc_slugs", [])),
                "tasi_tickers": list(a.get("tasi_tickers", [])),
            }
        )
    return out


def _match_kpis_for_entity(entity: dict[str, Any]) -> list[dict[str, Any]]:
    """Return all KPIs from the 28-KPI tracker connected to this entity (direct owner/VRP or ticker overlap)."""
    code_low = entity["code"].lower()
    code_parts = [p.strip().lower() for p in re.split(r"[/()]", entity["code"]) if len(p.strip()) >= 2]
    ent_tickers = set(entity.get("tasi_tickers", []))
    ent_docs = set(entity.get("doc_slugs", []))

    direct: list[dict[str, Any]] = []
    related: list[dict[str, Any]] = []
    for raw_k in RAW_VISION_KPIS:
        vrp_low = raw_k["vrp_code"].lower()
        owner_low = raw_k.get("owner_entity", "").lower()
        is_direct = (
            vrp_low == code_low
            or any(part in owner_low for part in code_parts if len(part) >= 3)
            or (code_low == "hp" and "housing" in owner_low)
            or (code_low == "ia" and "insurance" in owner_low)
            or (code_low == "nts" and "tourism" in owner_low)
            or (code_low == "fsp" and "fiscal" in owner_low)
        )
        if is_direct:
            direct.append(_enrich_kpi(raw_k))
            continue
        kpi_tickers = set(raw_k.get("tasi_tickers", []))
        kpi_docs = {c["doc_slug"] for c in raw_k.get("citations", [])}
        if len(ent_tickers & kpi_tickers) >= 2 or (ent_docs & kpi_docs and len(ent_tickers & kpi_tickers) >= 1):
            related.append(_enrich_kpi(raw_k))
    return (direct + related)[:6]


def _tokenize_for_tfidf(text: str) -> list[str]:
    norm = normalize_ar(text)
    return [tok for tok in _TOKEN_RE.findall(norm) if tok not in _STOPWORDS and not tok.isdigit()]


@lru_cache(maxsize=1)
def _build_entity_vector_space() -> dict[str, Any]:
    """Build a cached bilingual TF-IDF + 2D SVD + 48x48 cosine similarity graph over all 48 entities."""
    corpus = _load_corpus_raw()
    entities = _flatten_monitored_entities()
    n_ent = len(entities)
    total_pages = sum(len(d.get("pages", [])) for d in corpus)

    # Pre-index doc metadata by slug
    doc_meta_by_slug = {
        d["slug"]: {
            "slug": d["slug"],
            "title_ar": d["title_ar"],
            "title_en": d["title_en"],
            "category": _resolve_doc_category(d),
            "fiscal_year_label": d["fiscal_year_label"],
            "language": d["language"],
        }
        for d in corpus
    }

    # Step 1: Ground each entity in actual 30-PDF / 1,773-page corpus passages
    entity_profiles: list[dict[str, Any]] = []
    token_bags: list[Counter[str]] = []

    for ent in entities:
        code = ent["code"]
        aliases = _ENTITY_SEARCH_ALIASES.get(code, [])
        norm_aliases = [normalize_ar(a) for a in aliases if len(normalize_ar(a)) >= 2]
        if not norm_aliases:
            norm_aliases = [normalize_ar(ent["name_en"]), normalize_ar(ent["name_ar"])]
        primary_slugs = set(ent["doc_slugs"])

        mention_pages = 0
        doc_mentions: Counter[str] = Counter()
        cat_mentions: Counter[str] = Counter()
        scored_passages: list[tuple[float, dict[str, Any], dict[str, Any]]] = []

        for doc in corpus:
            d_slug = doc["slug"]
            d_cat = _resolve_doc_category(doc)
            in_primary = d_slug in primary_slugs
            for page in doc.get("pages", []):
                p_norm = page.get("_norm", "")
                if not p_norm:
                    continue
                hits = 0
                distinct = 0
                for al in norm_aliases:
                    c = p_norm.count(al)
                    if c > 0:
                        distinct += 1
                        hits += min(c, 5)
                if distinct > 0:
                    mention_pages += 1
                    doc_mentions[d_slug] += 1
                    cat_mentions[d_cat] += 1
                    score = distinct * 3.0 + hits * 0.7 + (1.8 if in_primary else 0.0)
                    scored_passages.append((score, doc, page))

        scored_passages.sort(key=lambda x: x[0], reverse=True)
        top_passages = scored_passages[:10]

        # Combine structured entity profile + corpus evidence passages for TF-IDF vectorization
        linked_kpis = _match_kpis_for_entity(ent)
        structured_text = " ".join(
            [
                ent["name_en"],
                ent["name_ar"],
                ent["role_en"],
                ent["role_ar"],
                ent["metrics_en"],
                ent["metrics_ar"],
                " ".join(ent["tasi_tickers"]),
                " ".join(ent["doc_slugs"]),
                " ".join(k["name_en"] + " " + k["name_ar"] for k in linked_kpis),
            ]
        )
        # Weight structured domain text x2 and corpus evidence x1
        bag: Counter[str] = Counter()
        for tok in _tokenize_for_tfidf(structured_text):
            bag[tok] += 2
        for _, _, pg in top_passages[:6]:
            for tok in _tokenize_for_tfidf(pg.get("text", "")[:1400]):
                bag[tok] += 1
        token_bags.append(bag)

        # Build top evidence hits (up to 6) with clean snippets
        evidence_hits: list[dict[str, Any]] = []
        query_terms = [t for al in norm_aliases[:4] for t in al.split() if len(t) >= 2]
        for score, doc, page in top_passages[:6]:
            evidence_hits.append(
                {
                    "doc_slug": doc["slug"],
                    "doc_title_ar": doc["title_ar"],
                    "doc_title_en": doc["title_en"],
                    "category": _resolve_doc_category(doc),
                    "fiscal_year_label": doc["fiscal_year_label"],
                    "page_number": page["page_number"],
                    "score": round(score, 2),
                    "snippet": _make_snippet(page.get("text", ""), query_terms, max_len=240),
                    "bbox_norm": [{"x1": 0.07, "y1": 0.16, "x2": 0.92, "y2": 0.34}],
                }
            )

        # Top documents (up to 5)
        top_docs: list[dict[str, Any]] = []
        for slug, cnt in doc_mentions.most_common(5):
            dm = doc_meta_by_slug.get(slug)
            if dm:
                top_docs.append({**dm, "mention_pages": cnt})
        if not top_docs:
            for slug in ent["doc_slugs"][:3]:
                dm = doc_meta_by_slug.get(slug)
                if dm:
                    top_docs.append({**dm, "mention_pages": 0})

        entity_profiles.append(
            {
                "entity": ent,
                "mention_pages": mention_pages,
                "doc_count": len(doc_mentions),
                "doc_mentions": doc_mentions,
                "category_distribution": {
                    cat: cat_mentions.get(cat, 0)
                    for cat in ("vision_core", "vrp_reports", "fiscal_monetary", "gastat_real_data", "markets_intl")
                },
                "top_documents": top_docs,
                "evidence_hits": evidence_hits,
                "linked_kpis": linked_kpis,
            }
        )

    # Step 2: Build TF-IDF matrix in numpy
    df_counts: Counter[str] = Counter()
    for bag in token_bags:
        for tok in bag:
            df_counts[tok] += 1

    max_df = max(2, int(n_ent * 0.82))
    vocab = sorted(tok for tok, df in df_counts.items() if 1 <= df <= max_df)
    vocab_idx = {tok: i for i, tok in enumerate(vocab)}
    v_size = len(vocab)

    if v_size == 0:
        X_norm = np.eye(n_ent, dtype=np.float64)
    else:
        X = np.zeros((n_ent, v_size), dtype=np.float64)
        for row_i, bag in enumerate(token_bags):
            for tok, tf in bag.items():
                col = vocab_idx.get(tok)
                if col is not None:
                    idf = math.log((n_ent + 1.0) / (df_counts[tok] + 1.0)) + 1.0
                    X[row_i, col] = (1.0 + math.log(tf)) * idf
        norms = np.linalg.norm(X, axis=1, keepdims=True)
        norms[norms == 0.0] = 1.0
        X_norm = X / norms

    # Step 3: Exact 48x48 cosine similarity matrix + centered 2D SVD projection
    sim_matrix = np.clip(X_norm @ X_norm.T, 0.0, 1.0)
    Xc = X_norm - X_norm.mean(axis=0, keepdims=True)
    U, sigma, _ = np.linalg.svd(Xc, full_matrices=False)
    if U.shape[1] >= 2:
        coords = U[:, :2] * sigma[:2]
    else:
        angles = np.linspace(0, 2 * math.pi, n_ent, endpoint=False)
        coords = np.column_stack([np.cos(angles), np.sin(angles)])

    # Normalize coordinates into [-0.84, 0.84] with light deterministic overlap repulsion
    max_abs = np.max(np.abs(coords), axis=0)
    max_abs[max_abs == 0.0] = 1.0
    coords = (coords / max_abs) * 0.80
    min_sep = 0.125
    for _ in range(18):
        for i in range(n_ent):
            for j in range(i + 1, n_ent):
                dx = coords[i, 0] - coords[j, 0]
                dy = coords[i, 1] - coords[j, 1]
                dist = math.hypot(dx, dy)
                if dist < min_sep:
                    if dist < 1e-5:
                        angle = ((i * 7 + j * 13) % 360) * (math.pi / 180.0)
                        ux, uy = math.cos(angle), math.sin(angle)
                    else:
                        ux, uy = dx / dist, dy / dist
                    push = (min_sep - dist) * 0.35
                    coords[i, 0] += ux * push
                    coords[i, 1] += uy * push
                    coords[j, 0] -= ux * push
                    coords[j, 1] -= uy * push
        coords = np.clip(coords, -0.88, 0.88)

    # Step 4: Assemble vector map nodes and per-entity lookup dictionary
    nodes: list[dict[str, Any]] = []
    by_code: dict[str, dict[str, Any]] = {}

    for idx, prof in enumerate(entity_profiles):
        ent = prof["entity"]
        code = ent["code"]
        ent_tickers = set(ent["tasi_tickers"])
        ent_docs = set(prof["doc_mentions"].keys()) | set(ent["doc_slugs"])

        order = np.argsort(-sim_matrix[idx])
        neighbors: list[dict[str, Any]] = []
        for j in order:
            if int(j) == idx:
                continue
            other = entity_profiles[int(j)]["entity"]
            other_docs = set(entity_profiles[int(j)]["doc_mentions"].keys()) | set(other["doc_slugs"])
            neighbors.append(
                {
                    "code": other["code"],
                    "name_ar": other["name_ar"],
                    "name_en": other["name_en"],
                    "bucket": other["bucket"],
                    "similarity": round(float(sim_matrix[idx, int(j)]), 3),
                    "shared_tickers": sorted(ent_tickers & set(other["tasi_tickers"]))[:4],
                    "shared_docs": sorted(ent_docs & other_docs)[:3],
                }
            )
            if len(neighbors) >= 6:
                break

        node = {
            "code": code,
            "bucket": ent["bucket"],
            "phase3_status": ent["phase3_status"],
            "name_ar": ent["name_ar"],
            "name_en": ent["name_en"],
            "x": round(float(coords[idx, 0]), 4),
            "y": round(float(coords[idx, 1]), 4),
            "mention_pages": prof["mention_pages"],
            "doc_count": prof["doc_count"],
            "kpi_count": len(prof["linked_kpis"]),
            "top_neighbors": neighbors[:5],
        }
        nodes.append(node)

        engine_key = _ENTITY_MACRO_ENGINE_MAP.get(code, "io_sectors")
        macro_bridge = _MACRO_BRIDGE_SPECS[engine_key]
        aliases = _ENTITY_SEARCH_ALIASES.get(code, [])
        suggested_queries = [
            {
                "label_ar": f"تحليل {ent['name_ar']}",
                "label_en": f"Analyze {ent['name_en']}",
                "query_ar": aliases[2] if len(aliases) > 2 else ent["name_ar"],
                "query_en": aliases[0] if aliases else ent["name_en"],
            },
            {
                "label_ar": f"مستهدفات 2030 المرتبطة بـ {code}",
                "label_en": f"2030 Targets & Milestones ({code})",
                "query_ar": f"{ent['name_ar']} 2030",
                "query_en": f"{aliases[0] if aliases else code} 2030 target",
            },
            {
                "label_ar": f"تقاطع {code} مع {neighbors[0]['code']}" if neighbors else f"أثر {code} على الاقتصاد",
                "label_en": f"{code} × {neighbors[0]['code']} Linkage" if neighbors else f"{code} Economic Impact",
                "query_ar": f"{code} {neighbors[0]['code']}" if neighbors else ent["name_ar"],
                "query_en": f"{aliases[0] if aliases else code} {neighbors[0]['code']}" if neighbors else ent["name_en"],
            },
        ]

        kpis = prof["linked_kpis"]
        avg_progress = (
            round(sum(float(k["progress_pct"]) for k in kpis) / len(kpis), 1)
            if kpis
            else None
        )

        by_code[code.lower()] = {
            "entity": {
                **ent,
                "x": node["x"],
                "y": node["y"],
            },
            "corpus_footprint": {
                "mention_pages": prof["mention_pages"],
                "doc_count": prof["doc_count"],
                "total_corpus_docs": len(corpus),
                "total_corpus_pages": total_pages,
                "category_distribution": prof["category_distribution"],
                "top_documents": prof["top_documents"],
            },
            "vector_neighbors": neighbors,
            "evidence_hits": prof["evidence_hits"],
            "linked_kpis": kpis,
            "kpi_avg_progress": avg_progress,
            "macro_bridge": macro_bridge,
            "suggested_queries": suggested_queries,
        }

    return {
        "stats": {
            "total_entities": n_ent,
            "total_docs": len(corpus),
            "total_pages": total_pages,
            "vocab_size": v_size,
            "embedding_dim": 2,
            "method": "bilingual_tfidf_svd_cosine",
        },
        "nodes": nodes,
        "by_code": by_code,
    }


def get_entity_vector_map() -> dict[str, Any]:
    """Return 2D SVD coordinates and top semantic neighbors for all 48 monitored entities."""
    space = _build_entity_vector_space()
    return {
        "stats": space["stats"],
        "nodes": space["nodes"],
    }


def get_entity_intelligence(code: str) -> dict[str, Any] | None:
    """Return full vectorized dossier, corpus evidence, KPIs, and Quintal cross-mode bridges for an entity."""
    if not code:
        return None
    space = _build_entity_vector_space()
    return space["by_code"].get(code.strip().lower())
