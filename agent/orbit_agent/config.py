from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


def load_env_file(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


@dataclass(frozen=True)
class Settings:
    upwork_mcp_url: str
    token_path: Path
    callback_port: int


def project_root() -> Path:
    return Path(__file__).resolve().parents[2]


def load_settings() -> Settings:
    root = project_root()
    load_env_file(root / ".env.local")
    load_env_file(root / "agent" / ".env.agent.local")

    token_path = Path(os.environ.get("ORBIT_TOKEN_PATH", "~/.orbit/upwork-token.json")).expanduser()

    return Settings(
        upwork_mcp_url=os.environ.get("UPWORK_MCP_URL", "https://mcp.upwork.com/mcp"),
        token_path=token_path,
        callback_port=int(os.environ.get("ORBIT_CALLBACK_PORT", "3030")),
    )
