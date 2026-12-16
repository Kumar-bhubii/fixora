"""Application configuration loaded safely from the root .env file."""

from dataclasses import dataclass, field
from functools import lru_cache
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"

# Load root .env if present; never fails if missing so tests/public mode still work.
load_dotenv(dotenv_path=ENV_FILE, override=False)


PRODUCTION_FRONTEND_ORIGIN = "https://fixora-seven-tau.vercel.app"
LOCAL_DEV_ORIGINS = ("http://localhost:5173", "http://127.0.0.1:5173")
DEFAULT_CORS_ORIGINS = (*LOCAL_DEV_ORIGINS, PRODUCTION_FRONTEND_ORIGIN)


def _parse_origins(
    raw_origins: str | None,
    *,
    environment: str = "development",
) -> tuple[str, ...]:
    if raw_origins is not None:
        seen: list[str] = []
        for raw in raw_origins.split(","):
            origin = raw.strip().rstrip("/")
            if origin and origin not in seen:
                seen.append(origin)
        if seen:
            return tuple(seen)

    return DEFAULT_CORS_ORIGINS


def _parse_timeout(raw_timeout: str, default: float = 15.0) -> float:
    try:
        value = float(raw_timeout)
        return value if value > 0 else default
    except (TypeError, ValueError):
        return default


@dataclass(frozen=True)
class Settings:
    """Immutable runtime configuration for Fixora.

    Sensitive credentials are hidden from repr() to avoid accidental log exposure.
    """

    app_name: str = "Fixora – AI-Powered GitHub Issue Auto-Triage"
    environment: str = "development"
    base_dir: Path = BASE_DIR
    ml_data_dir: Path = BASE_DIR / "ml" / "data"
    ml_artifacts_dir: Path = BASE_DIR / "ml" / "artifacts"

    gemini_api_key: str = field(default="", repr=False)
    gemini_model: str = "gemini-2.5-flash"

    github_token: str = field(default="", repr=False)
    github_api_base_url: str = "https://api.github.com"
    github_api_timeout_seconds: float = 15.0

    cors_origins: tuple[str, ...] = DEFAULT_CORS_ORIGINS

    @property
    def has_gemini_api_key(self) -> bool:
        """Return True if a non-placeholder Gemini API key is configured."""
        key = self.gemini_api_key.strip()
        return bool(key) and key != "your_gemini_api_key_here"

    @property
    def has_github_token(self) -> bool:
        """Return True if an optional GitHub token is configured."""
        return bool(self.github_token.strip())

    def safe_summary(self) -> dict[str, object]:
        """Return non-sensitive diagnostic settings suitable for status checks."""
        return {
            "app_name": self.app_name,
            "environment": self.environment,
            "gemini_configured": self.has_gemini_api_key,
            "gemini_model": self.gemini_model,
            "github_token_configured": self.has_github_token,
            "github_api_timeout_seconds": self.github_api_timeout_seconds,
            "cors_origins": list(self.cors_origins),
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Load and cache application settings from environment variables."""
    environment = os.getenv("ENVIRONMENT", "development").strip() or "development"
    return Settings(
        environment=environment,
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash",
        github_token=os.getenv("GITHUB_TOKEN", "").strip(),
        github_api_timeout_seconds=_parse_timeout(
            os.getenv("GITHUB_API_TIMEOUT_SECONDS", "15")
        ),
        cors_origins=_parse_origins(
            os.getenv("CORS_ORIGINS"),
            environment=environment,
        ),
    )
