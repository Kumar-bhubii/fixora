"""End-to-end FastAPI integration tests using httpx ASGITransport and mocked external APIs."""

from __future__ import annotations

import json

import httpx
import pytest

from backend.schemas import RepoMetadata
from backend.services.github_service import GitHubFetchResult, GitHubServiceError
from backend.routers import triage as triage_router


@pytest.mark.anyio
async def test_health_and_model_info_endpoints(app) -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        health = await client.get("/api/health")
        assert health.status_code == 200
        health_body = health.json()
        assert health_body["status"] == "ok"
        assert health_body["model_loaded"] is True
        assert "gemini_api_key" not in health_body["config"]
        assert "github_token" not in health_body["config"]

        info = await client.get("/api/model-info")
        assert info.status_code == 200
        assert info.json()["dataset_rows"] == 1245


@pytest.mark.anyio
async def test_triage_endpoint_end_to_end_with_mocked_github(app, monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_fetch(repo_url: str, *, state: str = "open", max_issues: int = 30):
        return GitHubFetchResult(
            repository=RepoMetadata(
                owner="pallets",
                name="flask",
                full_name="pallets/flask",
                html_url="https://github.com/pallets/flask",
                description="Python micro web framework",
                stars=68000,
                open_issues_count=2,
                language="Python",
                default_branch="main",
            ),
            pull_requests_filtered=3,
            rate_limit_remaining=55,
            issues=[
                {
                    "number": 10,
                    "title": "Crash with ValueError when routing empty path",
                    "body": "Traceback raises ValueError regression when app starts.",
                    "html_url": "https://github.com/pallets/flask/issues/10",
                    "state": "open",
                    "user": {"login": "alice"},
                    "labels": [{"name": "bug"}],
                    "comments": 6,
                    "reactions": {"total_count": 4},
                    "created_at": "2026-01-01T00:00:00Z",
                    "updated_at": "2026-01-02T00:00:00Z",
                },
                {
                    "number": 11,
                    "title": "Routing empty path causes ValueError crash",
                    "body": "App raises ValueError traceback on startup routing empty path.",
                    "html_url": "https://github.com/pallets/flask/issues/11",
                    "state": "open",
                    "user": {"login": "bob"},
                    "labels": [],
                    "comments": 1,
                    "reactions": {"total_count": 0},
                    "created_at": "2026-01-03T00:00:00Z",
                    "updated_at": "2026-01-03T00:00:00Z",
                },
                {
                    "number": 12,
                    "title": "Update installation documentation example for Windows",
                    "body": "Please clarify the quickstart documentation guide and API reference.",
                    "html_url": "https://github.com/pallets/flask/issues/12",
                    "state": "open",
                    "user": {"login": "carol"},
                    "labels": [{"name": "docs"}],
                    "comments": 0,
                    "reactions": {"total_count": 1},
                    "created_at": "2026-01-04T00:00:00Z",
                    "updated_at": "2026-01-04T00:00:00Z",
                },
            ],
        )

    monkeypatch.setattr(triage_router, "fetch_repo_and_issues", fake_fetch)

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/triage",
            json={"repo_url": "pallets/flask", "state": "open", "max_issues": 30, "duplicate_threshold": 0.35},
        )
        assert resp.status_code == 200
        data = resp.json()

        assert data["repository"]["full_name"] == "pallets/flask"
        assert data["summary"]["total_issues_analyzed"] == 3
        assert data["summary"]["pull_requests_filtered"] == 3
        assert data["summary"]["duplicate_clusters_count"] == 1
        assert data["duplicate_clusters"][0]["issue_numbers"] == [10, 11]

        by_num = {i["issue_number"]: i for i in data["issues"]}
        assert by_num[10]["classification"]["predicted_label"] == "Bug"
        assert by_num[12]["classification"]["predicted_label"] == "Documentation"
        assert by_num[10]["priority_estimate"]["is_heuristic"] is True
        assert [d["issue_number"] for d in by_num[10]["potential_duplicates"]] == [11]


@pytest.mark.anyio
async def test_triage_returns_clean_error_on_github_failure(app, monkeypatch: pytest.MonkeyPatch) -> None:
    async def failing_fetch(*args, **kwargs):
        raise GitHubServiceError("Repository 'x/y' was not found or is private.", status_code=404)

    monkeypatch.setattr(triage_router, "fetch_repo_and_issues", failing_fetch)

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post("/api/triage", json={"repo_url": "x/y"})
        assert resp.status_code == 404
        assert "not found" in resp.json()["detail"].lower()


@pytest.mark.anyio
async def test_recommend_endpoint_validates_issue_number_match(app) -> None:
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        bad = await client.post(
            "/api/issues/99/recommend",
            json={
                "repository": "pallets/flask",
                "issue_number": 10,
                "title": "Test",
                "predicted_class": "Bug",
                "confidence": 0.8,
                "priority_level": "High",
            },
        )
        assert bad.status_code == 400


@pytest.mark.anyio
async def test_triage_empty_issues_state(app, monkeypatch: pytest.MonkeyPatch) -> None:
    async def empty_fetch(repo_url: str, *, state: str = "open", max_issues: int = 30):
        return GitHubFetchResult(
            repository=RepoMetadata(
                owner="octocat",
                name="empty-repo",
                full_name="octocat/empty-repo",
                html_url="https://github.com/octocat/empty-repo",
                description="No open issues",
                stars=5,
                open_issues_count=0,
                language="Python",
                default_branch="main",
            ),
            pull_requests_filtered=2,
            rate_limit_remaining=50,
            issues=[],
        )

    monkeypatch.setattr(triage_router, "fetch_repo_and_issues", empty_fetch)

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post("/api/triage", json={"repo_url": "octocat/empty-repo"})
        assert resp.status_code == 200
        body = resp.json()
        assert body["issues"] == []
        assert body["duplicate_clusters"] == []
        assert body["summary"]["total_issues_analyzed"] == 0
        assert body["summary"]["pull_requests_filtered"] == 2


@pytest.mark.anyio
async def test_recommend_endpoint_fallback_and_gemini_paths(app, monkeypatch: pytest.MonkeyPatch) -> None:
    from backend.config import Settings
    from backend.services import gemini_service

    payload = {
        "repository": "pallets/flask",
        "issue_number": 10,
        "title": "Crash with ValueError",
        "body": "Traceback on empty input",
        "predicted_class": "Bug",
        "confidence": 0.88,
        "priority_level": "High",
        "priority_explanation": "Predicted Bug (+3); Failure (+2)",
        "potential_duplicates": [],
    }

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        # Fallback path (no GEMINI_API_KEY configured)
        monkeypatch.setattr(gemini_service, "get_settings", lambda: Settings(gemini_api_key=""))
        fb = await client.post("/api/issues/10/recommend", json=payload)
        assert fb.status_code == 200
        assert fb.json()["generated_by"] == "fallback"
        assert fb.json()["available"] is False

        # Live Gemini path (mocked SDK call)
        monkeypatch.setattr(
            gemini_service,
            "get_settings",
            lambda: Settings(gemini_api_key="AIza_TEST_KEY", gemini_model="gemini-2.5-flash"),
        )
        monkeypatch.setattr(
            gemini_service,
            "_call_gemini_sync",
            lambda api_key, model_name, prompt: {
                "summary": "Reproduce ValueError on empty input.",
                "recommended_actions": ["Add input guard", "Add unit test"],
                "suggested_labels": ["bug", "priority:high"],
                "draft_response": "Thanks for reporting! Looking into this.",
            },
        )
        ok = await client.post("/api/issues/10/recommend", json=payload)
        assert ok.status_code == 200
        assert ok.json()["generated_by"] == "gemini"
        assert ok.json()["available"] is True
        assert ok.json()["suggested_labels"] == ["bug", "priority:high"]


@pytest.mark.anyio
async def test_degraded_mode_when_model_artifact_unavailable(tmp_path) -> None:
    from backend.main import create_app
    from backend.services.ml_service import MLArtifactError, MLClassifierService

    degraded_app = create_app()
    bad_ml = MLClassifierService(tmp_path / "missing.joblib", tmp_path / "metrics.json")
    try:
        bad_ml.load()
    except MLArtifactError:
        pass
    degraded_app.state.ml_service = bad_ml

    transport = httpx.ASGITransport(app=degraded_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        h = await client.get("/api/health")
        assert h.status_code == 200
        assert h.json()["status"] == "degraded"
        assert h.json()["model_loaded"] is False

        m = await client.get("/api/model-info")
        assert m.status_code == 503

        t = await client.post("/api/triage", json={"repo_url": "pallets/flask"})
        assert t.status_code == 503
        assert "missing" in t.json()["detail"].lower()


@pytest.mark.anyio
async def test_cors_allows_vercel_origin_without_credentials(
    monkeypatch: pytest.MonkeyPatch,
    ml_service,
) -> None:
    from backend.config import get_settings
    from backend.main import create_app

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("CORS_ORIGINS", "https://fixora-seven-tau.vercel.app")
    get_settings.cache_clear()
    try:
        prod_app = create_app()
        prod_app.state.ml_service = ml_service
    finally:
        get_settings.cache_clear()

    transport = httpx.ASGITransport(app=prod_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        preflight = await client.options(
            "/api/triage",
            headers={
                "Origin": "https://fixora-seven-tau.vercel.app",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type",
            },
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == "https://fixora-seven-tau.vercel.app"
        assert preflight.headers.get("access-control-allow-credentials") != "true"

        health = await client.get(
            "/api/health",
            headers={"Origin": "https://fixora-seven-tau.vercel.app"},
        )
        assert health.status_code == 200
        assert health.headers.get("access-control-allow-origin") == "https://fixora-seven-tau.vercel.app"
        assert health.headers.get("access-control-allow-credentials") != "true"

        blocked = await client.options(
            "/api/triage",
            headers={
                "Origin": "https://untrusted.example.com",
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "Content-Type",
            },
        )
        assert blocked.status_code == 400
        assert "access-control-allow-origin" not in blocked.headers


@pytest.mark.anyio
async def test_cors_defaults_include_vercel_and_local_when_env_unset(
    monkeypatch: pytest.MonkeyPatch,
    ml_service,
) -> None:
    from backend.config import get_settings
    from backend.main import create_app

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    get_settings.cache_clear()
    try:
        prod_app = create_app()
        prod_app.state.ml_service = ml_service
    finally:
        get_settings.cache_clear()

    expected_origins = (
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://fixora-seven-tau.vercel.app",
    )
    transport = httpx.ASGITransport(app=prod_app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
        for origin in expected_origins:
            resp = await client.get("/api/health", headers={"Origin": origin})
            assert resp.status_code == 200
            assert resp.headers.get("access-control-allow-origin") == origin
            assert resp.headers.get("access-control-allow-credentials") != "true"
            assert resp.json()["config"]["cors_origins"] == list(expected_origins)

            preflight = await client.options(
                "/api/triage",
                headers={
                    "Origin": origin,
                    "Access-Control-Request-Method": "POST",
                    "Access-Control-Request-Headers": "Content-Type",
                },
            )
            assert preflight.status_code == 200
            assert preflight.headers.get("access-control-allow-origin") == origin
