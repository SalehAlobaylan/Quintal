from __future__ import annotations

import asyncio
import json
import sys

from app.core.database import AsyncSessionLocal
from app.mcp.server import dispatch_jsonrpc


async def _stdio_loop() -> None:
    """Line-delimited JSON-RPC 2.0 stdio transport for Claude Desktop & Gemini CLI."""
    loop = asyncio.get_running_loop()
    reader = asyncio.StreamReader()
    protocol = asyncio.StreamReaderProtocol(reader)
    await loop.connect_read_pipe(lambda: protocol, sys.stdin)

    while True:
        raw_line = await reader.readline()
        if not raw_line:
            break
        line = raw_line.decode("utf-8").strip()
        if not line:
            continue
        try:
            body = json.loads(line)
        except json.JSONDecodeError:
            continue

        async with AsyncSessionLocal() as db:
            resp = await dispatch_jsonrpc(db, body)
        if resp is not None:
            sys.stdout.write(json.dumps(resp, default=str) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    asyncio.run(_stdio_loop())
