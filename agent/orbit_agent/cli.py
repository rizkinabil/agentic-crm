from __future__ import annotations

import argparse
import asyncio
import json
from typing import Any

from .config import load_settings
from .upwork import (
    call_tool,
    list_accounts,
    open_session,
    resolve_org_uid,
    search_jobs,
    serialize_tool,
)


def dump(value: Any) -> None:
    print(json.dumps(value, indent=2, ensure_ascii=False, default=str))


async def cmd_login() -> None:
    settings = load_settings()
    async with open_session(settings) as session:
        result = await session.list_tools()
    print(f"Authorized. {len(result.tools)} tools available.")
    print(f"Token stored at {settings.token_path}")


async def cmd_tools() -> None:
    settings = load_settings()
    async with open_session(settings) as session:
        result = await session.list_tools()
    dump([serialize_tool(tool) for tool in result.tools])


async def cmd_accounts() -> None:
    settings = load_settings()
    async with open_session(settings) as session:
        result = await list_accounts(session)
    dump(result)


async def cmd_search(
    query: str,
    org_uid: str | None,
    limit: int,
    full_details: bool,
    sort: str | None,
    params_json: str | None,
) -> None:
    settings = load_settings()
    async with open_session(settings) as session:
        resolved = await resolve_org_uid(session, org_uid)
        if params_json:
            params = json.loads(params_json)
        else:
            params = {"query": query, "limit": limit, "include_full_details": full_details}
            if sort:
                params["sort"] = sort
        result = await search_jobs(session, resolved, params)
    dump(result)


async def cmd_call(tool: str, action: str | None, org_uid: str | None, params_json: str | None) -> None:
    settings = load_settings()
    async with open_session(settings) as session:
        arguments: dict[str, Any] = {}
        if action:
            arguments["action"] = action
        if tool != "upwork__list_accounts":
            arguments["org_uid"] = await resolve_org_uid(session, org_uid)
        if params_json:
            arguments["params"] = json.loads(params_json)
        dump(await call_tool(session, tool, arguments))


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="orbit-agent", description="MCP-first Upwork opportunity agent")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("login", help="authorize against Upwork MCP and store the token")
    sub.add_parser("tools", help="list every tool the Upwork MCP server exposes")
    sub.add_parser("accounts", help="list Upwork accounts and their org_uid values")

    search = sub.add_parser("search", help="search Upwork job postings")
    search.add_argument("-q", "--query", required=True)
    search.add_argument("--org-uid", default=None)
    search.add_argument("--limit", type=int, default=10)
    search.add_argument("--full-details", action="store_true")
    search.add_argument("--sort", default=None, choices=["recency", "relevance", "client_total_charge", "client_rating"])
    search.add_argument("--params-json", default=None, help="raw params object, overrides the flags above")

    call = sub.add_parser("call", help="call any MCP tool with an explicit action")
    call.add_argument("tool", help="tool name, e.g. upwork__get_freelancer_dashboard")
    call.add_argument("--action", default=None)
    call.add_argument("--org-uid", default=None)
    call.add_argument("--params-json", default=None)

    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)

    if args.command == "login":
        asyncio.run(cmd_login())
    elif args.command == "tools":
        asyncio.run(cmd_tools())
    elif args.command == "accounts":
        asyncio.run(cmd_accounts())
    elif args.command == "search":
        asyncio.run(
            cmd_search(args.query, args.org_uid, args.limit, args.full_details, args.sort, args.params_json)
        )
    elif args.command == "call":
        asyncio.run(cmd_call(args.tool, args.action, args.org_uid, args.params_json))
    else:
        raise SystemExit(f"Unknown command: {args.command}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
