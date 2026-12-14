"""Tests for GitHub REST API URL parsing, pagination, PR filtering, and error handling."""

from __future__ import annotations

import httpx
import pytest

from backend.config import Settings
from backend.services.github_service import (
    GitHubServiceError,
    fetch_repo_and_issues,
    parse_github_repo_url,
)


def test_parse_github_repo_url_variants() -> None:
    assert parse_github_repo_url("https://github.com/pallets/flask") == ("pallets", "flask")
    assert parse_github_repo_url("https://github.com/pallets/flask.git") == ("pallets", "flask")
    assert parse_github_repo_url("https://github.com/pallets/flask/issues/123") == ("pallets", "flask")
    assert parse_github_repo_url("pallets/flask") == ("pallets", "flask")


@pytest.mark.parametrize(
    "bad_input",
    [
        "",
        "   ",
        "https://gitlab.com/user/repo",
        "https://github.com/onlyowner",
        "one/two/three",
        "https://user:pass@github.com/owner/repo",
        "../secret",
        "owner/..",
    ],
)
def test_parse_github_repo_url_rejects_invalid(bad_input: str) -> None:
    with pytest.raises(GitHubServiceError) as exc_info:
        parse_github_repo_url(bad_input)
    assert exc_info.value.status_code == 400


@pytest.mark.anyio
async def test_fetch_repo_and_issues_paginates_and_filters_prs() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        if url.endswith("/repos/owner/demo"):
            return httpx.Response(
                200,
                headers={"X-RateLimit-Remaining": "58"},
                json={
                    "name": "demo",
                    "full_name": "owner/demo",
                    "html_url": "https://github.com/owner/demo",
                    "description": "Demo repo",
                    "stargazers_count": 42,
                    "open_issues_count": 5,
                    "language": "Python",
                    "default_branch": "main",
                    "owner": {"login": "owner"},
                },
            )
        if "page=2" in url:
            return httpx.Response(
                200,
                headers={"X-RateLimit-Remaining": "56"},
                json=[
                    {"number": 3, "title": "Issue 3", "body": "Body 3", "html_url": "https://github.com/owner/demo/issues/3"},
                ],
            )
        return httpx.Response(
            200,
            headers={
                "X-RateLimit-Remaining": "57",
                "Link": '<https://api.github.com/repos/owner/demo/issues?state=open&page=2>; rel="next"',
            },
            json=[
                {"number": 1, "title": "Issue 1", "body": "Body 1", "html_url": "https://github.com/owner/demo/issues/1"},
                {
                    "number": 2,
                    "title": "PR 2",
                    "body": "Pull request item",
                    "pull_request": {"url": "https://api.github.com/repos/owner/demo/pulls/2"},
                },
            ],
        )

    transport = httpx.MockTransport(handler)
    result = await fetch_repo_and_issues(
        "owner/demo",
        max_issues=5,
        settings=Settings(),
        transport=transport,
    )

    assert result.repository.full_name == "owner/demo"
    assert result.pull_requests_filtered == 1
    assert [issue["number"] for issue in result.issues] == [1, 3]
    assert result.rate_limit_remaining == 56


@pytest.mark.anyio
async def test_fetch_repo_handles_404_and_rate_limit_without_secret_leak() -> None:
    def not_found_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(404, json={"message": "Not Found"})

    with pytest.raises(GitHubServiceError) as exc_404:
        await fetch_repo_and_issues(
            "owner/private-repo",
            settings=Settings(github_token="ghp_FAKE_SECRET_TOKEN_999"),
            transport=httpx.MockTransport(not_found_handler),
        )
    assert exc_404.value.status_code == 404
    assert "ghp_FAKE_SECRET_TOKEN_999" not in exc_404.value.message

    def rate_limit_handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            429,
            headers={"X-RateLimit-Remaining": "0", "X-RateLimit-Reset": "9999999999"},
            json={"message": "API rate limit exceeded"},
        )

    with pytest.raises(GitHubServiceError) as exc_429:
        await fetch_repo_and_issues(
            "owner/public-repo",
            settings=Settings(),
            transport=httpx.MockTransport(rate_limit_handler),
        )
    assert exc_429.value.status_code == 429
    assert "rate limit" in exc_429.value.message.lower()


@pytest.mark.anyio
async def test_fetch_repo_handles_timeout() -> None:
    def timeout_handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("Timed out")

    with pytest.raises(GitHubServiceError) as exc_timeout:
        await fetch_repo_and_issues(
            "owner/slow-repo",
            settings=Settings(),
            transport=httpx.MockTransport(timeout_handler),
        )
    assert exc_timeout.value.status_code == 504
