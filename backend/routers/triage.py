"""Repository auto-triage and Gemini maintainer recommendation routes."""

from __future__ import annotations

import asyncio
from collections import Counter
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from backend.schemas import (
    MaintainerRecommendationRequest,
    MaintainerRecommendationResponse,
    TriageRequest,
    TriageResponse,
    TriageSummary,
    TriagedIssue,
)
from backend.services.duplicate_service import detect_potential_duplicates
from backend.services.gemini_service import generate_maintainer_recommendation
from backend.services.github_service import (
    GitHubFetchResult,
    GitHubServiceError,
    fetch_repo_and_issues,
)
from backend.services.ml_service import MLArtifactError, MLClassifierService
from backend.services.priority_service import estimate_priority

router = APIRouter(prefix="/api", tags=["triage"])

CLASS_KEYS = ("Bug", "Feature Request", "Documentation", "Question")
PRIORITY_KEYS = ("Critical", "High", "Medium", "Low")


def _analyze_issues_sync(
    gh_result: GitHubFetchResult,
    ml_service: MLClassifierService,
    duplicate_threshold: float,
) -> TriageResponse:
    """Run CPU-bound TF-IDF duplicate detection, ML classification, and priority scoring."""
    raw_issues = gh_result.issues
    matches_by_number, clusters = detect_potential_duplicates(
        raw_issues,
        threshold=duplicate_threshold,
    )

    class_counts: Counter[str] = Counter({k: 0 for k in CLASS_KEYS})
    priority_counts: Counter[str] = Counter({k: 0 for k in PRIORITY_KEYS})
    triaged_issues: list[TriagedIssue] = []

    for item in raw_issues:
        issue_num = int(item["number"])
        title = str(item.get("title") or "")
        body = str(item.get("body") or "")
        comments_count = int(item.get("comments", 0) or 0)
        reactions_obj = item.get("reactions") or {}
        reactions_count = int(reactions_obj.get("total_count", 0) or 0)

        classification = ml_service.classify_issue(title, body)
        priority_estimate = estimate_priority(
            predicted_label=classification.predicted_label,
            confidence=classification.confidence,
            title=title,
            body=body,
            comments_count=comments_count,
            reactions_count=reactions_count,
        )

        class_counts[classification.predicted_label] += 1
        priority_counts[priority_estimate.level] += 1

        body_preview = " ".join(body.split())
        if len(body_preview) > 220:
            body_preview = body_preview[:217].rstrip() + "..."

        labels = [
            str(lbl["name"])
            for lbl in item.get("labels", [])
            if isinstance(lbl, dict) and lbl.get("name")
        ]
        user_obj = item.get("user") or {}

        triaged_issues.append(
            TriagedIssue(
                issue_number=issue_num,
                title=title,
                body_preview=body_preview,
                body=body,
                html_url=str(item.get("html_url") or ""),
                state=str(item.get("state") or "open"),
                author=str(user_obj.get("login") or "unknown"),
                existing_labels=labels,
                comments_count=comments_count,
                reactions_count=reactions_count,
                created_at=str(item.get("created_at") or ""),
                updated_at=str(item.get("updated_at") or ""),
                classification=classification,
                priority_estimate=priority_estimate,
                potential_duplicates=matches_by_number.get(issue_num, []),
            )
        )

    issues_with_dups = sum(1 for issue in triaged_issues if issue.potential_duplicates)
    summary = TriageSummary(
        total_issues_analyzed=len(triaged_issues),
        pull_requests_filtered=gh_result.pull_requests_filtered,
        by_class={k: class_counts[k] for k in CLASS_KEYS},
        by_priority={k: priority_counts[k] for k in PRIORITY_KEYS},
        issues_with_potential_duplicates=issues_with_dups,
        duplicate_clusters_count=len(clusters),
    )

    return TriageResponse(
        repository=gh_result.repository,
        summary=summary,
        issues=triaged_issues,
        duplicate_clusters=clusters,
        rate_limit_remaining=gh_result.rate_limit_remaining,
    )


@router.post("/triage", response_model=TriageResponse)
async def triage_repository(payload: TriageRequest, request: Request) -> TriageResponse:
    """Fetch public GitHub issues and run ML classification, priority estimation, and duplicate detection."""
    ml_service = getattr(request.app.state, "ml_service", None)
    if not ml_service or not ml_service.is_loaded:
        detail = getattr(ml_service, "load_error", None) or "ML classifier is unavailable."
        raise HTTPException(status_code=503, detail=detail)

    try:
        gh_result = await fetch_repo_and_issues(
            payload.repo_url,
            state=payload.state,
            max_issues=payload.max_issues,
        )
    except GitHubServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    try:
        return await asyncio.to_thread(
            _analyze_issues_sync,
            gh_result,
            ml_service,
            payload.duplicate_threshold,
        )
    except MLArtifactError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/issues/{issue_number}/recommend", response_model=MaintainerRecommendationResponse)
async def recommend_for_issue(
    issue_number: int,
    payload: MaintainerRecommendationRequest,
) -> MaintainerRecommendationResponse:
    """Generate Gemini maintainer recommendations for a triaged issue."""
    if payload.issue_number != issue_number:
        raise HTTPException(
            status_code=400,
            detail="Path issue_number does not match request body issue_number.",
        )
    return await generate_maintainer_recommendation(payload)
