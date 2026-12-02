from __future__ import annotations

import asyncio
import json
import os
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

from mcp.client.auth import AuthorizationCodeResult, OAuthClientProvider, TokenStorage
from mcp.shared.auth import OAuthClientInformationFull, OAuthClientMetadata, OAuthToken
from pydantic import AnyUrl

from .config import Settings


class FileTokenStorage(TokenStorage):
    def __init__(self, path: Path) -> None:
        self._path = path
        self._data: dict[str, Any] = {}
        if path.exists():
            try:
                self._data = json.loads(path.read_text(encoding="utf-8"))
            except (json.JSONDecodeError, OSError):
                self._data = {}

    def _flush(self) -> None:
        self._path.parent.mkdir(parents=True, exist_ok=True)
        self._path.write_text(json.dumps(self._data, indent=2), encoding="utf-8")
        try:
            os.chmod(self._path, 0o600)
        except OSError:
            pass

    async def get_tokens(self) -> OAuthToken | None:
        raw = self._data.get("tokens")
        return OAuthToken.model_validate(raw) if raw else None

    async def set_tokens(self, tokens: OAuthToken) -> None:
        self._data["tokens"] = tokens.model_dump(mode="json")
        self._flush()

    async def get_client_info(self) -> OAuthClientInformationFull | None:
        raw = self._data.get("client_info")
        return OAuthClientInformationFull.model_validate(raw) if raw else None

    async def set_client_info(self, client_info: OAuthClientInformationFull) -> None:
        self._data["client_info"] = client_info.model_dump(mode="json")
        self._flush()


class CallbackCatcher:
    def __init__(self, port: int) -> None:
        self._port = port
        self._event = threading.Event()
        self._payload: dict[str, str] = {}
        catcher = self

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:
                params = parse_qs(urlparse(self.path).query)
                catcher._payload = {key: values[0] for key, values in params.items()}
                body = b"<html><body>Authorization complete. You can close this tab.</body></html>"
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                catcher._event.set()

            def log_message(self, format: str, *args: object) -> None:
                return

        self._server = HTTPServer(("127.0.0.1", port), Handler)
        self._thread = threading.Thread(target=self._server.serve_forever, daemon=True)

    def start(self) -> None:
        if not self._thread.is_alive():
            self._thread.start()

    async def wait(self, timeout: float = 300.0) -> dict[str, str]:
        loop = asyncio.get_running_loop()
        completed = await loop.run_in_executor(None, self._event.wait, timeout)
        self._server.shutdown()
        if not completed:
            raise TimeoutError("OAuth callback timed out. Re-run the command and finish the browser login.")
        return self._payload


def build_oauth_provider(settings: Settings) -> OAuthClientProvider:
    catcher = CallbackCatcher(settings.callback_port)
    redirect_uri = f"http://localhost:{settings.callback_port}/callback"

    async def redirect_handler(authorization_url: str) -> None:
        catcher.start()
        print("\nAuthorize Orbit Agent by opening this URL:\n")
        print(f"{authorization_url}\n")
        print(f"Waiting for the callback on {redirect_uri} ...\n")
        webbrowser.open(authorization_url)

    async def callback_handler() -> AuthorizationCodeResult:
        payload = await catcher.wait()
        if "code" not in payload:
            raise RuntimeError(f"Authorization failed: {payload}")
        return AuthorizationCodeResult(
            code=payload["code"],
            state=payload.get("state"),
            iss=payload.get("iss"),
        )

    return OAuthClientProvider(
        server_url=settings.upwork_mcp_url,
        client_metadata=OAuthClientMetadata(
            client_name="Orbit Agent",
            redirect_uris=[AnyUrl(redirect_uri)],
            grant_types=["authorization_code", "refresh_token"],
            response_types=["code"],
        ),
        storage=FileTokenStorage(settings.token_path),
        redirect_handler=redirect_handler,
        callback_handler=callback_handler,
    )
