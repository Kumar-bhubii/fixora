"""Tests for Scikit-learn issue classification explanations and heuristic priority scoring."""

from __future__ import annotations

from pathlib import Path
import pytest

from backend.services.ml_service import MLArtifactError, MLClassifierService
from backend.services.priority_service import estimate_priority


def test_ml_classifier_predicts_all_four_classes_and_explains(ml_service) -> None:
    bug_res = ml_service.classify_issue(
        "TypeError crash when calling fit on sparse matrix",
        "Traceback raises ValueError in v1.4 when passing empty array.",
    )
    assert bug_res.predicted_label == "Bug"
    assert abs(sum(bug_res.probabilities.values()) - 1.0) < 0.01
    assert len(bug_res.top_terms) > 0
    assert all(t.weight > 0 for t in bug_res.top_terms)
    assert "Bug" in bug_res.explanation

    feat_res = ml_service.classify_issue(
        "ENH: Add support for async middleware hooks and new configuration option",
        "Feature request to allow users to configure custom async hooks as a new feature.",
    )
    assert feat_res.predicted_label == "Feature Request"

    doc_res = ml_service.classify_issue(
        "Documentation typo in quickstart installation guide",
        "The API reference page and docstring example have an outdated parameter description.",
    )
    assert doc_res.predicted_label == "Documentation"

    q_res = ml_service.classify_issue(
        "How do I configure custom validation with nested models?",
        "Is there a recommended way to do this? I read the docs but still unsure how it works.",
    )
    assert q_res.predicted_label == "Question"


def test_ml_missing_and_corrupted_artifacts_raise_clear_errors(tmp_path: Path) -> None:
    missing = MLClassifierService(tmp_path / "missing.joblib", tmp_path / "metrics.json")
    with pytest.raises(MLArtifactError) as exc_missing:
        missing.load()
    assert "missing" in str(exc_missing.value).lower()

    corrupted_file = tmp_path / "corrupt.joblib"
    corrupted_file.write_bytes(b"not a valid joblib archive")
    corrupt = MLClassifierService(corrupted_file, tmp_path / "metrics.json")
    with pytest.raises(MLArtifactError) as exc_corrupt:
        corrupt.load()
    assert "could not be loaded" in str(exc_corrupt.value).lower()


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
