"""Tests for Gemini maintainer recommendation service and secret safety."""

from __future__ import annotations

import pytest

from backend.config import Settings
from backend.schemas import MaintainerRecommendationRequest, PotentialDuplicate
from backend.services import gemini_service


def _sample_req() -> MaintainerRecommendationRequest:
    return MaintainerRecommendationRequest(
        repository="owner/repo",
        issue_number=42,
        title="App crashes on empty CSV upload",
        body="Raises ValueError in parser.py line 88.",
        predicted_class="Bug",
        confidence=0.84,
        priority_level="High",
        priority_explanation="Predicted Bug (+3); Failure keywords (+2)",
        potential_duplicates=[
            PotentialDuplicate(
                issue_number=19,
                title="Crash on empty CSV",
                html_url="https://github.com/owner/repo/issues/19",
                similarity=0.72,
                shared_terms=["empty", "csv", "crash"],
            )
        ],
    )


@pytest.mark.anyio
async def test_gemini_fallback_when_api_key_missing() -> None:
    settings = Settings(gemini_api_key="")
    res = await gemini_service.generate_maintainer_recommendation(_sample_req(), settings=settings)

    assert res.available is False
    assert res.generated_by == "fallback"
    assert res.issue_number == 42
    assert len(res.recommended_actions) >= 2
    assert "#19" in res.draft_response


@pytest.mark.anyio
async def test_gemini_success_with_mocked_sdk(monkeypatch: pytest.MonkeyPatch) -> None:
    def fake_call(api_key: str, model_name: str, prompt: str):
        assert api_key == "AIza_FAKE_TEST_KEY"
        assert "Issue #42" in prompt
        return {
            "summary": "Likely regression in CSV parser when input is empty.",
            "recommended_actions": ["Add empty-file guard", "Verify duplicate #19"],
            "suggested_labels": ["bug", "priority:high"],
            "draft_response": "Thanks for reporting! We are checking this against #19.",
        }

    monkeypatch.setattr(gemini_service, "_call_gemini_sync", fake_call)
    settings = Settings(gemini_api_key="AIza_FAKE_TEST_KEY", gemini_model="gemini-2.5-flash")
    res = await gemini_service.generate_maintainer_recommendation(_sample_req(), settings=settings)

    assert res.available is True
    assert res.generated_by == "gemini"
    assert res.suggested_labels == ["bug", "priority:high"]
    assert "AIza_FAKE_TEST_KEY" not in res.note


@pytest.mark.anyio
async def test_gemini_exception_never_leaks_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    secret = "AIza_SUPER_SECRET_SHOULD_NEVER_LEAK"

    def failing_call(api_key: str, model_name: str, prompt: str):
        raise RuntimeError(f"Auth failure with key {api_key}")

    monkeypatch.setattr(gemini_service, "_call_gemini_sync", failing_call)
    settings = Settings(gemini_api_key=secret)
    res = await gemini_service.generate_maintainer_recommendation(_sample_req(), settings=settings)

    assert res.available is False
    assert res.generated_by == "fallback"
    assert secret not in res.note
    assert secret not in res.summary
    assert secret not in res.draft_response
