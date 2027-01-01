from __future__ import annotations

import asyncio
import csv
import io
import json

from app.mcp.catalog import MCP_RESOURCES, MCP_TOOLS, SERVER_INFO
from app.reports.exporter import export_comparison_report, export_run_report


def test_research_exporters_all_formats() -> None:
    run_data = {
        "id": "11111111-2222-3333-4444-555555555555",
        "strategy_name": "TASI_RSI_Reversion",
        "strategy_mode": "dsl",
        "version_number": 2,
        "entry_dsl": "RSI(10) < 30 AND CLOSE > SMA(100)",
        "exit_dsl": "RSI(10) > 68",
        "tickers": ["2222.SR"],
        "benchmark_ticker": "^TASI.SR",
        "timeframe": "1d",
        "start_date": "2022-01-01",
        "end_date": "2025-12-31",
        "data_snapshot_hash": "abcdef0123456789abcdef0123456789",
        "metrics": {
            "total_return_pct": 24.5,
            "cagr_pct": 7.6,
            "sharpe_ratio": 1.42,
            "sortino_ratio": 2.05,
            "max_drawdown_pct": 8.4,
            "win_rate_pct": 61.5,
            "num_trades": 13,
            "alpha_pct": 5.1,
            "beta": 0.72,
        },
    }
    trades = [
        {
            "id": i,
            "ticker": "2222.SR",
            "side": "BUY",
            "entry_ts": f"2023-0{(i % 9) + 1}-05T00:00:00+00:00",
            "exit_ts": f"2023-0{(i % 9) + 1}-19T00:00:00+00:00",
            "entry_price": 30.0 + i * 0.2,
            "exit_price": 31.2 + i * 0.2,
            "quantity": 1000.0,
            "commission": 30.0,
            "slippage": 15.0,
            "pnl": 1155.0 if i % 3 != 0 else -420.0,
            "pnl_pct": 3.85 if i % 3 != 0 else -1.4,
            "holding_days": 14,
            "exit_reason": "signal" if i % 3 != 0 else "stop_loss",
            "indicator_snapshot": {"entry": {"RSI(10)": 28.1}, "exit": {"RSI(10)": 70.4}},
        }
        for i in range(1, 16)
    ]

    # 1. Markdown
    md_bytes, md_ct, md_name = export_run_report(run_data, trades, fmt="markdown")
    md_text = md_bytes.decode("utf-8")
    assert md_ct.startswith("text/markdown") and md_name.endswith(".md")
    assert "TASI_RSI_Reversion" in md_text
    assert "abcdef0123456789" in md_text
    assert "1.42" in md_text

    # 2. CSV
    csv_bytes, csv_ct, csv_name = export_run_report(run_data, trades, fmt="csv")
    assert csv_ct.startswith("text/csv") and csv_name.endswith(".csv")
    rows = list(csv.reader(io.StringIO(csv_bytes.decode("utf-8"))))
    assert len(rows) == len(trades) + 1
    assert rows[0][0] == "trade_id"

    # 3. LaTeX
    tex_bytes, tex_ct, tex_name = export_run_report(run_data, trades, fmt="latex")
    tex_text = tex_bytes.decode("utf-8")
    assert tex_ct.startswith("application/x-tex") and tex_name.endswith(".tex")
    assert r"\begin{table}" in tex_text
    assert r"TASI\_RSI\_Reversion" in tex_text
    assert r"24.5\%" in tex_text

    # 4. PDF (verify binary structure + actual pypdf parsing if available)
    pdf_bytes, pdf_ct, pdf_name = export_run_report(run_data, trades, fmt="pdf")
    assert pdf_ct == "application/pdf" and pdf_name.endswith(".pdf")
    assert pdf_bytes.startswith(b"%PDF-1.4")
    assert b"%%EOF" in pdf_bytes[-32:]
    try:
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(pdf_bytes))
        assert len(reader.pages) >= 1
        extracted = "\n".join(p.extract_text() or "" for p in reader.pages)
        assert "Quintal Research Brief" in extracted
        assert "1.42" in extracted
    except ImportError:
        pass

    # 5. Multi-run Comparison Export (all 4 formats)
    comp_payload = {
        "runs": [
            {
                "id": "r1",
                "label": "RSI v1 (2222.SR)",
                "start_date": "2022-01-01",
                "end_date": "2025-12-31",
                "strategy_mode": "dsl",
                "metrics": {"total_return_pct": 24.5, "sharpe_ratio": 1.42, "max_drawdown_pct": 8.4},
            },
            {
                "id": "r2",
                "label": "EMA Py v1 (2222.SR)",
                "start_date": "2022-01-01",
                "end_date": "2025-12-31",
                "strategy_mode": "python",
                "metrics": {"total_return_pct": 18.2, "sharpe_ratio": 1.15, "max_drawdown_pct": 11.0},
            },
        ]
    }
    for fmt in ("markdown", "csv", "latex", "pdf"):
        b, _, _ = export_comparison_report(comp_payload, fmt=fmt)
        assert len(b) > 100


def test_mcp_catalog_and_optional_jsonrpc() -> None:
    assert SERVER_INFO["name"] == "quintal-mcp"
    assert len(MCP_TOOLS) == 14
    assert len(MCP_RESOURCES) == 4
    tool_names = {t["name"] for t in MCP_TOOLS}
    expected = {
        "sync_market_data",
        "sync_macro_series",
        "query_series",
        "validate_strategy",
        "create_strategy",
        "run_backtest",
        "run_robustness_check",
        "compare_runs",
        "dissect_run_trades",
        "run_econometrics",
        "export_research_report",
        "search_vision2030_docs",
        "get_vision2030_kpis",
        "get_vision2030_taxonomy",
    }
    assert tool_names == expected

    # Full JSON-RPC dispatch test when sqlalchemy is present in the backend venv
    try:
        from app.mcp.server import dispatch_jsonrpc, get_mcp_call_logs
    except ImportError:
        return

    async def _run() -> None:
        init_resp = await dispatch_jsonrpc(None, {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})  # type: ignore[arg-type]
        assert init_resp is not None
        assert init_resp["result"]["serverInfo"]["name"] == "quintal-mcp"

        call_resp = await dispatch_jsonrpc(
            None,  # type: ignore[arg-type]
            {
                "jsonrpc": "2.0",
                "id": 2,
                "method": "tools/call",
                "params": {
                    "name": "validate_strategy",
                    "arguments": {
                        "mode": "dsl",
                        "entry_dsl": "RSI(10) < 30 AND CLOSE > SMA(50)",
                        "exit_dsl": "RSI(10) > 70",
                    },
                },
            },
        )
        assert call_resp is not None
        assert call_resp["result"]["isError"] is False
        parsed = json.loads(call_resp["result"]["content"][0]["text"])
        assert parsed["is_valid"] is True
        assert parsed["warmup_bars"] == 50
        assert len(get_mcp_call_logs()) >= 1

    asyncio.run(_run())


if __name__ == "__main__":
    test_research_exporters_all_formats()
    test_mcp_catalog_and_optional_jsonrpc()
    print("ALL_PHASE3_TESTS_PASSED")
