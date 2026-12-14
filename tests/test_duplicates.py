"""Tests for TF-IDF cosine similarity potential duplicate detection."""

from __future__ import annotations

from backend.services.duplicate_service import detect_potential_duplicates


def test_potential_duplicates_exclude_self_matches_and_cluster_similar_issues() -> None:
    issues = [
        {
            "number": 101,
            "title": "Segmentation fault when exporting large CSV file",
            "body": "Exporting a CSV file with 100k rows crashes with segfault on Windows.",
            "html_url": "https://github.com/org/repo/issues/101",
        },
        {
            "number": 102,
            "title": "Crash segfault exporting large CSV on Windows",
            "body": "When exporting large CSV files with 100k rows the process hits a segmentation fault.",
            "html_url": "https://github.com/org/repo/issues/102",
        },
        {
            "number": 103,
            "title": "Add dark mode theme toggle to settings sidebar",
            "body": "Would be nice to customize CSS colors and toggle dark theme.",
            "html_url": "https://github.com/org/repo/issues/103",
        },
    ]

    matches, clusters = detect_potential_duplicates(issues, threshold=0.30)

    # Self-matches must never appear
    for num, dup_list in matches.items():
        assert all(d.issue_number != num for d in dup_list)

    assert [d.issue_number for d in matches[101]] == [102]
    assert [d.issue_number for d in matches[102]] == [101]
    assert matches[103] == []
    assert len(clusters) == 1
    assert clusters[0].issue_numbers == [101, 102]
    assert clusters[0].max_similarity >= 0.30
    assert len(clusters[0].shared_terms) > 0


def test_potential_duplicates_handles_empty_and_single_issue() -> None:
    matches_empty, clusters_empty = detect_potential_duplicates([])
    assert matches_empty == {}
    assert clusters_empty == []

    matches_one, clusters_one = detect_potential_duplicates(
        [{"number": 1, "title": "Single issue", "body": "Only one issue", "html_url": "u1"}]
    )
    assert matches_one == {1: []}
    assert clusters_one == []
