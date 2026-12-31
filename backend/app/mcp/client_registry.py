from __future__ import annotations

from datetime import datetime, timezone
import os
from typing import Any
from uuid import UUID

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import McpConnection


def _auth_headers(env_key: str | None) -> dict[str, str]:
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
    }
    if env_key:
        token = os.environ.get(env_key.strip())
        if token:
            headers["Authorization"] = token if token.lower().startswith("bearer ") else f"Bearer {token}"
    return headers


def _parse_mcp_response(resp: httpx.Response) -> dict[str, Any]:
    ct = resp.headers.get("content-type", "")
    if "text/event-stream" in ct:
        # Extract first JSON-RPC data payload from SSE stream
        for line in resp.text.splitlines():
            if line.startswith("data:"):
                raw = line[5:].strip()
                if raw:
                    import json

                    return json.loads(raw)
        raise ValueError("Empty SSE stream from external MCP server")
    return resp.json()


async def list_mcp_connections(db: AsyncSession) -> list[McpConnection]:
    res = await db.execute(select(McpConnection).order_by(McpConnection.created_at.desc()))
    return list(res.scalars().all())


async def create_mcp_connection(
    db: AsyncSession,
    name: str,
    endpoint_url: str,
    transport: str = "streamable_http",
    auth_header_env_key: str | None = None,
) -> McpConnection:
    conn = McpConnection(
        name=name.strip(),
        transport=transport,
        endpoint_url=endpoint_url.strip(),
        auth_header_env_key=auth_header_env_key.strip() if auth_header_env_key else None,
        enabled=True,
        discovered_tools=[],
    )
    db.add(conn)
    await db.commit()
    await db.refresh(conn)
    return conn


async def toggle_mcp_connection(
    db: AsyncSession, conn_id: UUID, enabled: bool
) -> McpConnection | None:
    res = await db.execute(select(McpConnection).where(McpConnection.id == conn_id))
    conn = res.scalar_one_or_none()
    if conn is None:
        return None
    conn.enabled = enabled
    await db.commit()
    await db.refresh(conn)
    return conn


async def delete_mcp_connection(db: AsyncSession, conn_id: UUID) -> bool:
    res = await db.execute(select(McpConnection).where(McpConnection.id == conn_id))
    conn = res.scalar_one_or_none()
    if conn is None:
        return False
    await db.delete(conn)
    await db.commit()
    return True


async def sync_mcp_connection_tools(db: AsyncSession, conn_id: UUID) -> McpConnection:
    res = await db.execute(select(McpConnection).where(McpConnection.id == conn_id))
    conn = res.scalar_one_or_none()
    if conn is None:
        raise ValueError("MCP connection not found")

    if conn.transport not in ("streamable_http", "http_sse"):
        raise ValueError(f"Live remote discovery is only supported for HTTP transports, not '{conn.transport}'")

    headers = _auth_headers(conn.auth_header_env_key)
    async with httpx.AsyncClient(timeout=15.0) as client:
        init_payload = {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2024-11-05",
                "capabilities": {},
                "clientInfo": {"name": "quintal-workbench", "version": "0.3.0"},
            },
        }
        init_resp = await client.post(conn.endpoint_url, json=init_payload, headers=headers)
        init_resp.raise_for_status()
        session_id = init_resp.headers.get("mcp-session-id")
        if session_id:
            headers["Mcp-Session-Id"] = session_id

        list_payload = {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}
        list_resp = await client.post(conn.endpoint_url, json=list_payload, headers=headers)
        list_resp.raise_for_status()
        parsed = _parse_mcp_response(list_resp)

    tools_raw = parsed.get("result", {}).get("tools", [])
    discovered = [
        {
            "name": t.get("name"),
            "description": t.get("description", ""),
            "inputSchema": t.get("inputSchema", {}),
        }
        for t in tools_raw
        if isinstance(t, dict) and t.get("name")
    ]

    conn.discovered_tools = discovered
    conn.last_synced_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(conn)
    return conn
