from __future__ import annotations

import json
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator, Iterator

try:
    import httpx2 as httpx
except ImportError:
    import httpx

try:
    from mcp.client.session import ClientSession
except ImportError:
    from mcp import ClientSession

from mcp.client.streamable_http import streamable_http_client

from .auth import build_oauth_provider
from .config import Settings

FIND_JOBS = "upwork__find_jobs"
LIST_ACCOUNTS = "upwork__list_accounts"


@asynccontextmanager
async def open_session(settings: Settings) -> AsyncIterator[ClientSession]:
    provider = build_oauth_provider(settings)
    async with httpx.AsyncClient(auth=provider, timeout=httpx.Timeout(30.0, read=300.0)) as client:
        async with streamable_http_client(settings.upwork_mcp_url, http_client=client) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()
                yield session


def tool_schema(tool: Any) -> dict[str, Any]:
    schema = getattr(tool, "inputSchema", None)
    if schema is None:
        schema = getattr(tool, "input_schema", None)
    return schema if isinstance(schema, dict) else {}


def serialize_tool(tool: Any) -> dict[str, Any]:
    return {
        "name": getattr(tool, "name", "<unknown>"),
        "description": getattr(tool, "description", None),
        "input_schema": tool_schema(tool),
    }


def normalize_result(result: Any) -> Any:
    structured = getattr(result, "structuredContent", None) or getattr(result, "structured_content", None)
    if structured is not None:
        return structured

    chunks: list[Any] = []
    for item in getattr(result, "content", None) or []:
        text = getattr(item, "text", None)
        if text is None:
            chunks.append(str(item))
            continue
        try:
            chunks.append(json.loads(text))
        except (ValueError, TypeError):
            chunks.append(text)
    return chunks


async def call_tool(session: ClientSession, name: str, arguments: dict[str, Any]) -> Any:
    result = await session.call_tool(name, arguments)
    is_error = getattr(result, "isError", None)
    if is_error is None:
        is_error = getattr(result, "is_error", False)
    payload = normalize_result(result)
    if is_error:
        raise SystemExit(f"{name} failed:\n{json.dumps(payload, indent=2, ensure_ascii=False, default=str)}")
    return payload


async def list_accounts(session: ClientSession) -> Any:
    return await call_tool(session, LIST_ACCOUNTS, {})


def _walk(value: Any) -> Iterator[dict[str, Any]]:
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from _walk(child)
    elif isinstance(value, list):
        for child in value:
            yield from _walk(child)


def find_org_uids(payload: Any, prefer: str = "freelancer") -> list[str]:
    candidates: list[dict[str, Any]] = [node for node in _walk(payload) if "org_uid" in node]

    preferred = [
        node
        for node in candidates
        if prefer.lower() in json.dumps(node, ensure_ascii=False, default=str).lower()
    ]

    ordered: list[str] = []
    for node in preferred + candidates:
        uid = node.get("org_uid")
        if isinstance(uid, str) and uid not in ordered:
            ordered.append(uid)
    return ordered


async def resolve_org_uid(session: ClientSession, override: str | None) -> str:
    if override:
        return override
    uids = find_org_uids(await list_accounts(session), prefer="freelancer")
    if not uids:
        raise SystemExit("No org_uid found in list_accounts. Pass --org-uid explicitly.")
    if len(uids) > 1:
        print(f"# multiple org_uids found, using the first: {uids}")
    return uids[0]


async def search_jobs(session: ClientSession, org_uid: str, params: dict[str, Any]) -> Any:
    return await call_tool(session, FIND_JOBS, {"action": "search", "org_uid": org_uid, "params": params})
