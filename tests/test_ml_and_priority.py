"""Tests for Scikit-learn issue classification explanations and heuristic priority scoring."""

from __future__ import annotations

from backend.services.priority_service import estimate_priority


def test_ml_classifier_predicts_and_explains(ml_service) -> None:
    bug_res = ml_service.classify_issue(
        "TypeError crash when calling fit on sparse matrix",
        "Traceback raises ValueError in v1.4 when passing empty array.",
    )
    assert bug_res.predicted_label == "Bug"
    assert abs(sum(bug_res.probabilities.values()) - 1.0) < 0.01
    assert len(bug_res.top_terms) > 0
    assert all(t.weight > 0 for t in bug_res.top_terms)
    assert "Bug" in bug_res.explanation

    doc_res = ml_service.classify_issue(
        "Documentation typo in quickstart installation guide",
        "The API reference page and docstring example have an outdated parameter description.",
    )
    assert doc_res.predicted_label == "Documentation"


def test_ml_model_info_contains_honest_evaluation_tracks(ml_service) -> None:
    info = ml_service.get_model_info()
    assert info["dataset_rows"] == 1245
    assert set(info["classes"]) == {"Bug", "Feature Request", "Documentation", "Question"}
    metrics = info["metrics"]
    assert "track_1a_stratified_split" in metrics
    assert "track_1b_cross_repository" in metrics
    assert "track_2_nlbse_benchmark" in metrics


def test_priority_estimator_is_transparent_heuristic() -> None:
    critical = estimate_priority(
        predicted_label="Bug",
        confidence=0.88,
        title="Security vulnerability causes production crash and data loss",
        body="Regression with unhandled exception traceback since upgrade.",
        comments_count=14,
        reactions_count=12,
    )
    assert critical.is_heuristic is True
    assert "not a verified" in critical.disclaimer.lower()
    assert critical.level == "Critical"
    assert critical.score >= 7
    assert len(critical.signals) >= 4

    low = estimate_priority(
        predicted_label="Documentation",
        confidence=0.81,
        title="Minor typo in README",
        body="Cosmetic spelling fix suggestion.",
        comments_count=0,
        reactions_count=0,
    )
    assert low.level == "Low"
    assert low.score <= 1
