"""Gemini API maintainer recommendation service using google-genai.

Used strictly for maintainer triage guidance and draft responses—never as a
replacement for the Scikit-learn classification model.
"""

from __future__ import annotations

import asyncio
import json
from typing import Any

from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from backend.config import Settings, get_settings
from backend.schemas import (
    MaintainerRecommendationRequest,
    MaintainerRecommendationResponse,
)


class _GeminiRecommendationSchema(BaseModel):
    summary: str = Field(description="Concise 1-2 sentence triage summary for maintainers.")
    recommended_actions: list[str] = Field(
        description="3-4 concrete next steps for the maintainer."
    )
    suggested_labels: list[str] = Field(
        description="2-4 concise GitHub label suggestions."
    )
    draft_response: str = Field(
        description="Polite, helpful draft first reply to the issue author."
    )


def _build_prompt(req: MaintainerRecommendationRequest) -> str:
    dup_lines = (
        "\n".join(
            f"- #{d.issue_number}: {d.title} (cosine similarity {round(d.similarity * 100)}%)"
            for d in req.potential_duplicates[:3]
        )
        or "None detected above similarity threshold."
    )
    body_excerpt = (req.body or "").strip()[:1800] or "(No issue body provided.)"

    return (
        "You are assisting an open-source repository maintainer with issue triage.\n"
        f"Repository: {req.repository}\n"
        f"Issue #{req.issue_number}: {req.title}\n"
        f"ML Classifier Prediction: {req.predicted_class} ({round(req.confidence * 100)}% confidence)\n"
        f"Heuristic Priority Estimate: {req.priority_level} ({req.priority_explanation})\n"
        f"Potential Duplicate Candidates:\n{dup_lines}\n\n"
        f"Issue Body Excerpt:\n{body_excerpt}\n\n"
        "Provide practical maintainer recommendations, suggested GitHub labels, and a concise "
        "polite draft response. Return valid JSON matching the schema."
    )


def _build_fallback_response(
    req: MaintainerRecommendationRequest,
    *,
    model_name: str,
    note: str,
) -> MaintainerRecommendationResponse:
    """Provide deterministic, honest fallback recommendations when Gemini is unavailable."""
    actions = [
        f"Review the ML classification ({req.predicted_class}, {round(req.confidence * 100)}% confidence) against repository guidelines.",
        f"Verify heuristic priority ({req.priority_level}) before assigning milestone or severity labels.",
    ]
    if req.potential_duplicates:
        dup_refs = ", ".join(f"#{d.issue_number}" for d in req.potential_duplicates[:3])
        actions.append(f"Check potential duplicate issue(s): {dup_refs} before starting implementation.")
    else:
        actions.append("Request minimal reproduction steps or clarification if context is missing.")

    label_map = {
        "Bug": ["bug", "needs-reproduction"],
        "Feature Request": ["enhancement", "needs-triage"],
        "Documentation": ["documentation", "good first issue"],
        "Question": ["question", "support"],
    }
    suggested_labels = label_map.get(req.predicted_class, ["triage"])
    if req.priority_level in ("Critical", "High"):
        suggested_labels = [*suggested_labels, f"priority:{req.priority_level.lower()}"]

    draft = (
        f"Thanks for opening issue #{req.issue_number}! Based on initial triage, this looks like a "
        f"{req.predicted_class.lower()}."
    )
    if req.potential_duplicates:
        draft += (
            f" Could you confirm whether this relates to #{req.potential_duplicates[0].issue_number}?"
        )
    else:
        draft += " A maintainer will review this shortly—feel free to add any extra environment details."

    return MaintainerRecommendationResponse(
        issue_number=req.issue_number,
        generated_by="fallback",
        model=model_name,
        available=False,
        summary=(
            f"Automated fallback triage brief for {req.predicted_class} "
            f"({req.priority_level} heuristic priority)."
        ),
        recommended_actions=actions,
        suggested_labels=suggested_labels,
        draft_response=draft,
        note=note,
    )


def _call_gemini_sync(api_key: str, model_name: str, prompt: str) -> dict[str, Any]:
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=20000),
    )
    response = client.models.generate_content(
        model=model_name,
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=_GeminiRecommendationSchema,
            temperature=0.3,
        ),
    )
    text = (response.text or "").strip()
    if not text:
        raise ValueError("Gemini returned an empty response.")
    return json.loads(text)


async def generate_maintainer_recommendation(
    req: MaintainerRecommendationRequest,
    *,
    settings: Settings | None = None,
) -> MaintainerRecommendationResponse:
    """Generate structured maintainer recommendations via Gemini API with safe fallback."""
    active_settings = settings or get_settings()

    if not active_settings.has_gemini_api_key:
        return _build_fallback_response(
            req,
            model_name=active_settings.gemini_model,
            note=(
                "GEMINI_API_KEY is not configured in the root .env file. "
                "Showing deterministic fallback guidance instead."
            ),
        )

    prompt = _build_prompt(req)
    try:
        parsed = await asyncio.wait_for(
            asyncio.to_thread(
                _call_gemini_sync,
                active_settings.gemini_api_key,
                active_settings.gemini_model,
                prompt,
            ),
            timeout=25.0,
        )
        return MaintainerRecommendationResponse(
            issue_number=req.issue_number,
            generated_by="gemini",
            model=active_settings.gemini_model,
            available=True,
            summary=str(parsed.get("summary", "")).strip() or "Maintainer triage summary generated.",
            recommended_actions=[
                str(a).strip() for a in parsed.get("recommended_actions", []) if str(a).strip()
            ][:5]
            or ["Review issue details and assign appropriate repository labels."],
            suggested_labels=[
                str(lbl).strip() for lbl in parsed.get("suggested_labels", []) if str(lbl).strip()
            ][:5],
            draft_response=str(parsed.get("draft_response", "")).strip()
            or "Thanks for reporting this issue! We will review it shortly.",
            note="Generated on demand by Gemini API using ML classification, priority, and duplicate context.",
        )
    except Exception as exc:
        # Never expose API keys or raw sensitive headers in error messages.
        safe_err = type(exc).__name__
        return _build_fallback_response(
            req,
            model_name=active_settings.gemini_model,
            note=(
                f"Gemini API request could not be completed ({safe_err}). "
                "Showing deterministic fallback guidance instead."
            ),
        )
