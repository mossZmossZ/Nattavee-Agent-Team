import os
import sys
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()

REQUIRED_VARS = [
    "ANTHROPIC_BASE_URL",
    "ANTHROPIC_API_KEY",
    "PROJECTS_ROOT",
    "AUTH_TOKEN",
    "SECRET_KEY",
]


@dataclass(frozen=True)
class Settings:
    anthropic_base_url: str
    anthropic_api_key: str
    projects_root: str
    auth_token: str
    secret_key: str
    frontend_origin: str


def load_settings() -> Settings:
    missing = [name for name in REQUIRED_VARS if not os.environ.get(name)]
    if missing:
        sys.stderr.write(
            f"Missing required .env values: {', '.join(missing)}\n"
        )
        raise SystemExit(1)

    return Settings(
        anthropic_base_url=os.environ["ANTHROPIC_BASE_URL"],
        anthropic_api_key=os.environ["ANTHROPIC_API_KEY"],
        projects_root=os.path.realpath(os.environ["PROJECTS_ROOT"]),
        auth_token=os.environ["AUTH_TOKEN"],
        secret_key=os.environ["SECRET_KEY"],
        frontend_origin=os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173"),
    )


settings = load_settings()
