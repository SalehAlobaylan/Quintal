from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.mcp.client_registry import (
    create_mcp_connection,
    delete_mcp_connection,
    list_mcp_connections,
    sync_mcp_connection_tools,
    toggle_mcp_connection,
)
from app.mcp.server import (
    MCP_RESOURCES,
    MCP_TOOLS,
    SERVER_INFO,
    dispatch_jsonrpc,
    execute_mcp_tool,
    get_mcp_call_logs,
)

mcp_protocol_router = APIRouter(tags=["mcp-protocol"])
mcp_hub_router = APIRouter(prefix="/api/v1/mcp", tags=["mcp-hub"])


class CreateMcpConnectionRequest(BaseModel):
    name: str
    endpoint_url: str
    transport: str = "streamable_http"
    auth_header_env_key: str | None = None


class ToggleMcpConnectionRequest(BaseModel):
    enabled: bool


class TestMcpToolRequest(BaseModel):
    name: str
    arguments: dict[str, Any] = {}


@mcp_protocol_router.post("/mcp")
async def mcp_streamable_http(request: Request, db: AsyncSession = Depends(get_db)) -> Response:
    body = await request.json()
    resp = await dispatch_jsonrpc(db, body)
    if resp is None:
        return Response(status_code=202)
    import json

    return Response(
        content=json.dumps(resp, default=str),
        media_type="application/json",
    )


@mcp_hub_router.get("/status")
async def mcp_status() -> dict[str, Any]:
    local_url = "http://localhost:3501/mcp"
    return {
        "server": SERVER_INFO,
        "endpoint": "/mcp",
        "transports": ["streamable_http", "stdio"],
        "tools": MCP_TOOLS,
        "resources": MCP_RESOURCES,
        "call_logs": get_mcp_call_logs(),
        "client_configs": {
            "claude_desktop": {
                "mcpServers": {
                    "quintal": {
                        "command": "python3",
                        "args": ["-m", "app.mcp.stdio_entry"],
                        "cwd": "/path/to/StockMarket/backend",
                    }
                }
            },
            "cursor": {
                "mcpServers": {
                    "quintal": {
                        "url": local_url,
                    }
                }
            },
            "gemini_cli": {
                "mcpServers": {
                    "quintal": {
                        "httpUrl": local_url,
                    }
                }
            },
        },
    }


@mcp_hub_router.post("/test-tool")
async def test_mcp_tool(
    payload: TestMcpToolRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    try:
        output = await execute_mcp_tool(
            db, payload.name, payload.arguments, source="ui_playground"
        )
        return {"status": "ok", "output": output}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@mcp_hub_router.get("/connections")
async def get_connections(db: AsyncSession = Depends(get_db)) -> list[dict[str, Any]]:
    conns = await list_mcp_connections(db)
    return [
        {
            "id": str(c.id),
            "name": c.name,
            "transport": c.transport,
            "endpoint_url": c.endpoint_url,
            "auth_header_env_key": c.auth_header_env_key,
            "enabled": c.enabled,
            "discovered_tools": c.discovered_tools or [],
            "last_synced_at": c.last_synced_at.isoformat() if c.last_synced_at else None,
            "created_at": c.created_at.isoformat(),
        }
        for c in conns
    ]


@mcp_hub_router.post("/connections", status_code=201)
async def add_connection(
    payload: CreateMcpConnectionRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    try:
        c = await create_mcp_connection(
            db,
            name=payload.name,
            endpoint_url=payload.endpoint_url,
            transport=payload.transport,
            auth_header_env_key=payload.auth_header_env_key,
        )
        return {
            "id": str(c.id),
            "name": c.name,
            "transport": c.transport,
            "endpoint_url": c.endpoint_url,
            "auth_header_env_key": c.auth_header_env_key,
            "enabled": c.enabled,
            "discovered_tools": c.discovered_tools or [],
            "last_synced_at": None,
            "created_at": c.created_at.isoformat(),
        }
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@mcp_hub_router.patch("/connections/{conn_id}")
async def update_connection(
    conn_id: UUID, payload: ToggleMcpConnectionRequest, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    c = await toggle_mcp_connection(db, conn_id, payload.enabled)
    if c is None:
        raise HTTPException(status_code=404, detail="MCP connection not found")
    return {"id": str(c.id), "enabled": c.enabled}


@mcp_hub_router.post("/connections/{conn_id}/sync")
async def discover_connection_tools(
    conn_id: UUID, db: AsyncSession = Depends(get_db)
) -> dict[str, Any]:
    try:
        c = await sync_mcp_connection_tools(db, conn_id)
        return {
            "id": str(c.id),
            "name": c.name,
            "tools_count": len(c.discovered_tools or []),
            "discovered_tools": c.discovered_tools or [],
            "last_synced_at": c.last_synced_at.isoformat() if c.last_synced_at else None,
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Discovery failed: {exc}") from exc


@mcp_hub_router.delete("/connections/{conn_id}", status_code=204)
async def remove_connection(conn_id: UUID, db: AsyncSession = Depends(get_db)) -> None:
    deleted = await delete_mcp_connection(db, conn_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="MCP connection not found")
