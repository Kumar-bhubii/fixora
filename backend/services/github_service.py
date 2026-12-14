"""GitHub REST API client for public repositories with pagination, PR filtering, and rate-limit handling."""

from __future__ import annotations

from dataclasses import dataclass
import re
import time
from typing import Any
from urllib.parse import urlparse

import httpx

from backend.config import Settings, get_settings
from backend.schemas import RepoMetadata

OWNER_REPO_SEGMENT_RE = re.compile(r"^[A-Za-z0-9_.-]+$")


class GitHubServiceError(RuntimeError):
    """Domain error with an HTTP status code and safe, user-facing message."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


@dataclass(frozen=True)
class GitHubFetchResult:
    """Raw GitHub issues and repository metadata returned before ML analysis."""

    repository: RepoMetadata
    issues: list[dict[str, Any]]
    pull_requests_filtered: int
    rate_limit_remaining: int | None


def parse_github_repo_url(raw_input: str) -> tuple[str, str]:
    """Parse 'https://github.com/owner/repo' or 'owner/repo' into (owner, repo)."""
    cleaned = (raw_input or "").strip()
    if not cleaned:
        raise GitHubServiceError("Please enter a public GitHub repository URL.", status_code=400)

    if "://" not in cleaned and not cleaned.lower().startswith(("github.com/", "www.github.com/")):
        parts = [p for p in cleaned.strip("/").split("/") if p]
        if (
            len(parts) == 2
            and all(OWNER_REPO_SEGMENT_RE.match(p) and p not in (".", "..") for p in parts)
        ):
            owner, repo = parts[0], parts[1].removesuffix(".git")
            if repo and repo not in (".", ".."):
                return owner, repo
        raise GitHubServiceError(
            "Invalid repository format. Use 'https://github.com/owner/repo' or 'owner/repo'.",
            status_code=400,
        )

    candidate = cleaned if "://" in cleaned else f"https://{cleaned}"
    parsed = urlparse(candidate)
    if parsed.username or parsed.password:
        raise GitHubServiceError("Repository URLs with embedded credentials are not allowed.", status_code=400)

    host = (parsed.hostname or "").lower()
    if host not in ("github.com", "www.github.com"):
        raise GitHubServiceError(
            "Only public github.com repository URLs are supported.",
            status_code=400,
        )

    path_parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(path_parts) < 2:
        raise GitHubServiceError(
            "Repository URL must include both owner and repository name (e.g. https://github.com/pallets/flask).",
            status_code=400,
        )

    owner = path_parts[0]
    repo = path_parts[1].removesuffix(".git")
    if (
        not repo
        or owner in (".", "..")
        or repo in (".", "..")
        or not (OWNER_REPO_SEGMENT_RE.match(owner) and OWNER_REPO_SEGMENT_RE.match(repo))
    ):
        raise GitHubServiceError("Repository owner or name contains invalid characters.", status_code=400)

    return owner, repo


def _build_headers(settings: Settings) -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "Fixora-Triage-App/1.0",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if settings.has_github_token:
        headers["Authorization"] = f"Bearer {settings.github_token}"
    return headers


def _parse_next_link(link_header: str | None) -> str | None:
    if not link_header:
        return None
    for part in link_header.split(","):
        segments = [seg.strip() for seg in part.split(";")]
        if len(segments) == 2 and segments[1] == 'rel="next"':
            return segments[0].lstrip("<").rstrip(">")
    return None


def _raise_for_github_status(response: httpx.Response, owner: str, repo: str) -> None:
    status = response.status_code
    if status == 200:
        return
    if status == 404:
        raise GitHubServiceError(
            f"Repository '{owner}/{repo}' was not found or is private. "
            "Fixora only analyzes public GitHub repositories.",
            status_code=404,
        )
    if status in (403, 429):
        remaining = response.headers.get("X-RateLimit-Remaining")
        reset_raw = response.headers.get("X-RateLimit-Reset")
        reset_msg = ""
        if reset_raw and reset_raw.isdigit():
            wait_sec = max(1, int(reset_raw) - int(time.time()))
            mins = max(1, round(wait_sec / 60))
            reset_msg = f" Rate limit resets in about {mins} minute(s)."
        if remaining == "0" or "rate limit" in response.text.lower():
            raise GitHubServiceError(
                "GitHub API rate limit reached for unauthenticated requests."
                f"{reset_msg} You can optionally add a GITHUB_TOKEN to your root .env file.",
                status_code=429,
            )
        raise GitHubServiceError(
            f"GitHub API denied access to '{owner}/{repo}' (HTTP {status}).",
            status_code=403,
        )
    if status >= 500:
        raise GitHubServiceError(
            f"GitHub API is temporarily unavailable (HTTP {status}). Please try again shortly.",
            status_code=502,
        )
    raise GitHubServiceError(
        f"Unexpected GitHub API response (HTTP {status}) for '{owner}/{repo}'.",
        status_code=502,
    )


def _safe_int_header(headers: httpx.Headers, name: str) -> int | None:
    val = headers.get(name)
    if val is not None and val.isdigit():
        return int(val)
    return None


async def fetch_repo_and_issues(
    repo_url: str,
    *,
    state: str = "open",
    max_issues: int = 30,
    settings: Settings | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> GitHubFetchResult:
    """Fetch public repository metadata and paginated issues, filtering out pull requests."""
    active_settings = settings or get_settings()
    owner, repo = parse_github_repo_url(repo_url)
    base_url = active_settings.github_api_base_url.rstrip("/")

    async with httpx.AsyncClient(
        headers=_build_headers(active_settings),
        timeout=active_settings.github_api_timeout_seconds,
        follow_redirects=True,
        transport=transport,
    ) as client:
        try:
            repo_resp = await client.get(f"{base_url}/repos/{owner}/{repo}")
        except httpx.TimeoutException as exc:
            raise GitHubServiceError(
                "Timed out while contacting the GitHub API. Please try again.",
                status_code=504,
            ) from exc
        except httpx.RequestError as exc:
            raise GitHubServiceError(
                f"Could not connect to GitHub API: {type(exc).__name__}.",
                status_code=502,
            ) from exc

        _raise_for_github_status(repo_resp, owner, repo)
        repo_json = repo_resp.json()
        rate_remaining = _safe_int_header(repo_resp.headers, "X-RateLimit-Remaining")

        metadata = RepoMetadata(
            owner=repo_json["owner"]["login"],
            name=repo_json["name"],
            full_name=repo_json["full_name"],
            html_url=repo_json["html_url"],
            description=repo_json.get("description"),
            stars=int(repo_json.get("stargazers_count", 0)),
            open_issues_count=int(repo_json.get("open_issues_count", 0)),
            language=repo_json.get("language"),
            default_branch=repo_json.get("default_branch", "main"),
        )

        # Resolve canonical full_name in case the repo was renamed/redirected.
        canonical_full_name = metadata.full_name
        per_page = min(100, max(30, max_issues * 2))
        next_url: str | None = (
            f"{base_url}/repos/{canonical_full_name}/issues"
            f"?state={state}&per_page={per_page}&sort=created&direction=desc"
        )

        collected_issues: list[dict[str, Any]] = []
        pr_filtered_count = 0
        max_pages = 5  # Safety cap to avoid exhausting rate limits on PR-heavy repos.
        pages = 0

        while next_url and len(collected_issues) < max_issues and pages < max_pages:
            try:
                issues_resp = await client.get(next_url)
            except httpx.TimeoutException as exc:
                raise GitHubServiceError(
                    "Timed out while fetching paginated issues from GitHub.",
                    status_code=504,
                ) from exc
            except httpx.RequestError as exc:
                raise GitHubServiceError(
                    f"Network error while fetching GitHub issues: {type(exc).__name__}.",
                    status_code=502,
                ) from exc

            _raise_for_github_status(issues_resp, owner, repo)
            rate_remaining = _safe_int_header(issues_resp.headers, "X-RateLimit-Remaining")
            pages += 1

            batch = issues_resp.json()
            if not isinstance(batch, list) or not batch:
                break

            for item in batch:
                if "pull_request" in item:
                    pr_filtered_count += 1
                    continue
                collected_issues.append(item)
                if len(collected_issues) >= max_issues:
                    break

            next_url = _parse_next_link(issues_resp.headers.get("Link"))

    return GitHubFetchResult(
        repository=metadata,
        issues=collected_issues,
        pull_requests_filtered=pr_filtered_count,
        rate_limit_remaining=rate_remaining,
    )
