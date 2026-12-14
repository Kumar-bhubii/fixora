"""TF-IDF and cosine similarity service for potential duplicate issue detection.

Strictly excludes self-matches and frames all results as potential duplicates
requiring maintainer confirmation.
"""

from __future__ import annotations

from typing import Any

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from backend.schemas import DuplicateCluster, PotentialDuplicate
from ml.text_utils import sanitize_issue_text


def detect_potential_duplicates(
    issues: list[dict[str, Any]],
    *,
    threshold: float = 0.45,
    max_matches_per_issue: int = 5,
) -> tuple[dict[int, list[PotentialDuplicate]], list[DuplicateCluster]]:
    """Compute pairwise TF-IDF cosine similarity across issues, excluding self-matches."""
    if len(issues) < 2:
        return {int(item["number"]): [] for item in issues}, []

    documents = [
        f"{sanitize_issue_text(item.get('title'))} {sanitize_issue_text(item.get('body'))}".strip()
        for item in issues
    ]

    if all(not doc for doc in documents):
        return {int(item["number"]): [] for item in issues}, []

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        stop_words="english",
        max_features=12000,
        sublinear_tf=True,
    )

    try:
        tfidf_matrix = vectorizer.fit_transform(documents)
    except ValueError:
        # Happens only if all documents consist exclusively of stop words.
        return {int(item["number"]): [] for item in issues}, []

    if tfidf_matrix.shape[1] == 0:
        return {int(item["number"]): [] for item in issues}, []

    feature_names = vectorizer.get_feature_names_out()
    sim_matrix = cosine_similarity(tfidf_matrix)
    # Never compare an issue with itself.
    np.fill_diagonal(sim_matrix, 0.0)

    matches_by_number: dict[int, list[PotentialDuplicate]] = {}
    adjacency: dict[int, set[int]] = {i: set() for i in range(len(issues))}
    pair_shared_terms: dict[tuple[int, int], list[str]] = {}

    for i, issue_i in enumerate(issues):
        num_i = int(issue_i["number"])
        row_sims = sim_matrix[i]
        candidate_indices = np.argsort(-row_sims)
        issue_matches: list[PotentialDuplicate] = []

        for j in candidate_indices:
            j = int(j)
            if i == j:
                continue
            similarity = float(row_sims[j])
            if similarity < threshold:
                break

            shared_terms = _extract_shared_terms(tfidf_matrix[i], tfidf_matrix[j], feature_names)
            issue_j = issues[j]
            issue_matches.append(
                PotentialDuplicate(
                    issue_number=int(issue_j["number"]),
                    title=str(issue_j.get("title", "")),
                    html_url=str(issue_j.get("html_url", "")),
                    similarity=round(similarity, 4),
                    shared_terms=shared_terms,
                )
            )
            adjacency[i].add(j)
            adjacency[j].add(i)
            pair_key = (min(i, j), max(i, j))
            pair_shared_terms[pair_key] = shared_terms

            if len(issue_matches) >= max_matches_per_issue:
                break

        matches_by_number[num_i] = issue_matches

    clusters = _build_duplicate_clusters(issues, adjacency, sim_matrix, pair_shared_terms)
    return matches_by_number, clusters


def _extract_shared_terms(
    vec_i: Any,
    vec_j: Any,
    feature_names: np.ndarray,
    top_n: int = 5,
) -> list[str]:
    """Return top shared TF-IDF terms ranked by joint overlap product."""
    overlap = vec_i.multiply(vec_j).tocsr()
    if overlap.nnz == 0:
        return []
    order = np.argsort(-overlap.data)
    return [str(feature_names[overlap.indices[idx]]) for idx in order[:top_n]]


def _build_duplicate_clusters(
    issues: list[dict[str, Any]],
    adjacency: dict[int, set[int]],
    sim_matrix: np.ndarray,
    pair_shared_terms: dict[tuple[int, int], list[str]],
) -> list[DuplicateCluster]:
    """Group connected potential duplicates into clusters using BFS."""
    visited: set[int] = set()
    clusters: list[DuplicateCluster] = []
    cluster_id = 1

    for start_idx in range(len(issues)):
        if start_idx in visited or not adjacency[start_idx]:
            continue

        component: list[int] = []
        queue = [start_idx]
        visited.add(start_idx)
        while queue:
            curr = queue.pop(0)
            component.append(curr)
            for neighbor in adjacency[curr]:
                if neighbor not in visited:
                    visited.add(neighbor)
                    queue.append(neighbor)

        if len(component) < 2:
            continue

        max_sim = 0.0
        term_counts: dict[str, int] = {}
        for idx_a in range(len(component)):
            for idx_b in range(idx_a + 1, len(component)):
                a, b = component[idx_a], component[idx_b]
                sim = float(sim_matrix[a, b])
                if sim > max_sim:
                    max_sim = sim
                for term in pair_shared_terms.get((min(a, b), max(a, b)), []):
                    term_counts[term] = term_counts.get(term, 0) + 1

        top_cluster_terms = [
            term for term, _ in sorted(term_counts.items(), key=lambda kv: -kv[1])[:5]
        ]
        issue_numbers = sorted(int(issues[idx]["number"]) for idx in component)
        clusters.append(
            DuplicateCluster(
                cluster_id=cluster_id,
                issue_numbers=issue_numbers,
                max_similarity=round(max_sim, 4),
                shared_terms=top_cluster_terms,
            )
        )
        cluster_id += 1

    clusters.sort(key=lambda c: -c.max_similarity)
    return clusters
