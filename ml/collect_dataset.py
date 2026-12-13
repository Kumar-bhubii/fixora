"""Reproducible dataset collection, auditing, cleaning, and documentation for Fixora.

Usage:
    python -m ml.collect_dataset --audit
    python -m ml.collect_dataset --collect --per-class-per-repo 80
"""

from __future__ import annotations

import argparse
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sys
import time
from typing import Any
from urllib.parse import quote

import httpx
import pandas as pd

from backend.config import get_settings

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "ml" / "data"
NLBSE_DIR = DATA_DIR / "nlbse"

NLBSE_TRAIN_URL = (
    "https://raw.githubusercontent.com/nlbse2024/issue-report-classification/main/data/issues_train.csv"
)
NLBSE_TEST_URL = (
    "https://raw.githubusercontent.com/nlbse2024/issue-report-classification/main/data/issues_test.csv"
)

TARGET_CLASSES = ("Bug", "Feature Request", "Documentation", "Question")
MIN_TEXT_CHARS = 30
MIN_TEXT_WORDS = 5
MAX_PAGES_PER_LABEL = 4  # Caps pagination per (repo, label) so unauthenticated runs stay safe.

URL_PATTERN = re.compile(r"https?://\S+")
NON_ALNUM_PATTERN = re.compile(r"[^a-z0-9\s]+")
WHITESPACE_PATTERN = re.compile(r"\s+")


@dataclass(frozen=True)
class RepoLabelSpec:
    """Verified repository-specific label mappings and code license metadata."""

    repository: str
    code_license: str
    label_to_class: dict[str, str]
    notes: str


# Explicit per-repository label mappings (never silently map generic 'support'/'usage').
CANDIDATE_REPOS: tuple[RepoLabelSpec, ...] = (
    RepoLabelSpec(
        repository="scikit-learn/scikit-learn",
        code_license="BSD-3-Clause",
        label_to_class={
            "Bug": "Bug",
            "Enhancement": "Feature Request",
            "New Feature": "Feature Request",
            "Documentation": "Documentation",
            "Question": "Question",
        },
        notes="Explicit type labels maintained by scikit-learn triage.",
    ),
    RepoLabelSpec(
        repository="pandas-dev/pandas",
        code_license="BSD-3-Clause",
        label_to_class={
            "Bug": "Bug",
            "Enhancement": "Feature Request",
            "Docs": "Documentation",
            "Usage Question": "Question",
        },
        notes="'Usage Question' is pandas' explicit label for user usage inquiries.",
    ),
    RepoLabelSpec(
        repository="fastapi/fastapi",
        code_license="MIT",
        label_to_class={
            "bug": "Bug",
            "feature": "Feature Request",
            "enhancement": "Feature Request",
            "docs": "Documentation",
            "question": "Question",
        },
        notes="Explicit issue type labels (including historical 'question' issues).",
    ),
    RepoLabelSpec(
        repository="pytest-dev/pytest",
        code_license="MIT",
        label_to_class={
            "type: bug": "Bug",
            "type: enhancement": "Feature Request",
            "type: docs": "Documentation",
            "type: question": "Question",
        },
        notes="Prefixed 'type:' taxonomy for all four issue categories.",
    ),
    RepoLabelSpec(
        repository="pydantic/pydantic",
        code_license="MIT",
        label_to_class={
            "bug V1": "Bug",
            "bug V2": "Bug",
            "feature request": "Feature Request",
            "documentation": "Documentation",
            "question": "Question",
        },
        notes="Explicit bug V1/V2, feature request, documentation, and question labels.",
    ),
)


class GitHubCollectionError(RuntimeError):
    """Raised when GitHub API requests fail or hit rate limits."""


def build_github_headers() -> dict[str, str]:
    """Build safe GitHub REST API headers using optional token from .env."""
    settings = get_settings()
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "Fixora-Dataset-Collector/1.0",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if settings.has_github_token:
        headers["Authorization"] = f"Bearer {settings.github_token}"
    return headers


def request_with_retry(
    client: httpx.Client,
    url: str,
    *,
    max_retries: int = 3,
    wait_on_search_limit: bool = True,
) -> httpx.Response:
    """Execute GET request with timeout handling, retries, and rate-limit awareness."""
    backoff_seconds = 2.0
    for attempt in range(1, max_retries + 1):
        try:
            response = client.get(url)
        except (httpx.TimeoutException, httpx.RequestError) as exc:
            if attempt == max_retries:
                raise GitHubCollectionError(f"Network/timeout error fetching {url}: {exc}") from exc
            time.sleep(backoff_seconds)
            backoff_seconds *= 2
            continue

        remaining = response.headers.get("X-RateLimit-Remaining")
        reset_ts = response.headers.get("X-RateLimit-Reset")

        if response.status_code in (403, 429):
            reset_wait = 60
            if reset_ts and reset_ts.isdigit():
                reset_wait = max(1, int(reset_ts) - int(time.time()) + 2)
            # Search API resets every 60s; wait politely if requested and wait is short.
            if wait_on_search_limit and "/search/" in url and reset_wait <= 70 and attempt < max_retries:
                print(f"  [rate-limit] Search quota reached; waiting {reset_wait}s for reset...")
                time.sleep(reset_wait)
                continue
            raise GitHubCollectionError(
                f"GitHub API rate limit/forbidden ({response.status_code}) on {url}. "
                f"Remaining={remaining}, resets in ~{reset_wait}s. "
                "Add optional GITHUB_TOKEN to root .env for 5,000 req/hr."
            )

        if response.status_code >= 500:
            if attempt == max_retries:
                raise GitHubCollectionError(
                    f"GitHub server error {response.status_code} on {url} after {max_retries} attempts."
                )
            time.sleep(backoff_seconds)
            backoff_seconds *= 2
            continue

        if response.status_code != 200:
            raise GitHubCollectionError(
                f"Unexpected GitHub status {response.status_code} for {url}: {response.text[:250]}"
            )

        return response

    raise GitHubCollectionError(f"Exhausted retries for {url}")


def normalize_text(title: str, body: str) -> str:
    """Normalize title + body solely for duplicate detection before dataset splitting."""
    combined = f"{title} {body}".lower()
    combined = URL_PATTERN.sub(" ", combined)
    combined = NON_ALNUM_PATTERN.sub(" ", combined)
    return WHITESPACE_PATTERN.sub(" ", combined).strip()


def clean_issue_text(text: str | None) -> str:
    """Normalize line endings and strip null bytes without leaking repo identifiers."""
    if not text:
        return ""
    cleaned = text.replace("\x00", " ").replace("\r\n", "\n").strip()
    return cleaned


def has_sufficient_text(title: str, body: str) -> bool:
    """Return True if issue has usable non-empty text for classification."""
    if not title.strip():
        return False
    combined = WHITESPACE_PATTERN.sub(" ", f"{title} {body}".strip())
    if len(combined) < MIN_TEXT_CHARS:
        return False
    if len(combined.split()) < MIN_TEXT_WORDS:
        return False
    return True


def audit_repositories(repos: tuple[RepoLabelSpec, ...] = CANDIDATE_REPOS) -> dict[str, Any]:
    """Query GitHub Search API (is:issue excludes PRs) for real per-label & per-class counts."""
    settings = get_settings()
    headers = build_github_headers()
    audit_report: dict[str, Any] = {
        "audited_at_utc": datetime.now(timezone.utc).isoformat(),
        "github_token_configured": settings.has_github_token,
        "repositories": {},
    }

    with httpx.Client(
        headers=headers,
        timeout=settings.github_api_timeout_seconds,
        follow_redirects=True,
    ) as client:
        for spec in repos:
            print(f"\nAuditing {spec.repository} ({spec.code_license})...")
            class_totals: Counter[str] = Counter()
            label_details: dict[str, dict[str, Any]] = {}

            for raw_label, target_class in spec.label_to_class.items():
                query = f'repo:{spec.repository} is:issue label:"{raw_label}"'
                url = f"https://api.github.com/search/issues?q={quote(query)}&per_page=3"
                resp = request_with_retry(client, url, wait_on_search_limit=True)
                payload = resp.json()
                count = int(payload.get("total_count", 0))
                sample_titles = [
                    item.get("title", "")[:90]
                    for item in payload.get("items", [])
                    if "pull_request" not in item
                ]
                label_details[raw_label] = {
                    "mapped_class": target_class,
                    "issue_count_excl_prs": count,
                    "sample_titles": sample_titles,
                }
                class_totals[target_class] += count
                print(f"  - {raw_label!r} -> {target_class}: {count} issues")
                # Respect 10 req/min unauthenticated search ceiling politely.
                if not settings.has_github_token:
                    time.sleep(1.0)

            min_class_count = min(class_totals.get(cls, 0) for cls in TARGET_CLASSES)
            audit_report["repositories"][spec.repository] = {
                "code_license": spec.code_license,
                "notes": spec.notes,
                "class_totals_raw": {cls: class_totals.get(cls, 0) for cls in TARGET_CLASSES},
                "min_class_count": min_class_count,
                "four_class_viable": min_class_count >= 50,
                "label_details": label_details,
            }

    return audit_report


def download_nlbse_benchmark() -> dict[str, Any]:
    """Download official NLBSE'24 train and test CSVs separately without mixing them."""
    NLBSE_DIR.mkdir(parents=True, exist_ok=True)
    settings = get_settings()
    summary: dict[str, Any] = {"files": {}}

    with httpx.Client(
        headers={"User-Agent": "Fixora-Dataset-Collector/1.0"},
        timeout=settings.github_api_timeout_seconds,
        follow_redirects=True,
    ) as client:
        for split_name, url, filename in (
            ("train", NLBSE_TRAIN_URL, "issues_train.csv"),
            ("test", NLBSE_TEST_URL, "issues_test.csv"),
        ):
            dest = NLBSE_DIR / filename
            resp = request_with_retry(client, url, wait_on_search_limit=False)
            dest.write_bytes(resp.content)
            df = pd.read_csv(dest)
            summary["files"][split_name] = {
                "path": str(dest.relative_to(BASE_DIR)).replace("\\", "/"),
                "source_url": url,
                "rows": int(len(df)),
                "columns": list(df.columns),
                "label_counts": df["label"].value_counts().to_dict() if "label" in df.columns else {},
                "repo_counts": df["repo"].value_counts().to_dict() if "repo" in df.columns else {},
            }
            print(f"Saved NLBSE {split_name}: {dest} ({len(df)} rows)")

    return summary


def _parse_next_link(link_header: str | None) -> str | None:
    if not link_header:
        return None
    for part in link_header.split(","):
        pieces = [p.strip() for p in part.split(";")]
        if len(pieces) == 2 and pieces[1] == 'rel="next"':
            return pieces[0].lstrip("<").rstrip(">")
    return None


def collect_four_class_github_issues(
    repos: tuple[RepoLabelSpec, ...],
    per_class_per_repo: int = 80,
) -> tuple[pd.DataFrame, dict[str, Any]]:
    """Collect real issues across verified 4-class repos with PR, conflict, empty & dup filtering."""
    settings = get_settings()
    headers = build_github_headers()

    records: list[dict[str, Any]] = []
    stats: dict[str, Any] = {
        "collected_at_utc": datetime.now(timezone.utc).isoformat(),
        "per_class_per_repo_cap": per_class_per_repo,
        "exclusions": Counter(),
        "per_repo_raw_kept": {},
    }

    with httpx.Client(
        headers=headers,
        timeout=settings.github_api_timeout_seconds,
        follow_redirects=True,
    ) as client:
        for spec in repos:
            print(f"\nCollecting issues from {spec.repository}...")
            repo_seen_ids: set[int] = set()
            class_counts: Counter[str] = Counter()

            # Group source labels by target class so each target class has an equal cap.
            labels_by_class: dict[str, list[str]] = {cls: [] for cls in TARGET_CLASSES}
            for raw_label, target_class in spec.label_to_class.items():
                labels_by_class[target_class].append(raw_label)

            for target_class in TARGET_CLASSES:
                for raw_label in labels_by_class[target_class]:
                    if class_counts[target_class] >= per_class_per_repo:
                        break

                    # Use /search/issues?q=...&is:issue so GitHub already excludes PRs and
                    # provides a higher per-minute quota alongside core /issues checks.
                    # We still explicitly check "pull_request" not in item as defense-in-depth.
                    url: str | None = (
                        f"https://api.github.com/repos/{spec.repository}/issues"
                        f"?state=all&labels={quote(raw_label)}&sort=created&direction=desc&per_page=100"
                    )
                    pages_fetched = 0

                    while url and pages_fetched < MAX_PAGES_PER_LABEL:
                        if class_counts[target_class] >= per_class_per_repo:
                            break
                        resp = request_with_retry(client, url, wait_on_search_limit=False)
                        pages_fetched += 1
                        items = resp.json()
                        if not items:
                            break

                        for item in items:
                            if class_counts[target_class] >= per_class_per_repo:
                                break
                            if "pull_request" in item:
                                stats["exclusions"]["pull_requests_skipped"] += 1
                                continue

                            issue_id = int(item["id"])
                            if issue_id in repo_seen_ids:
                                stats["exclusions"]["same_issue_id_across_labels_skipped"] += 1
                                continue

                            raw_labels = [lbl["name"] for lbl in item.get("labels", []) if isinstance(lbl, dict)]
                            mapped_classes = {
                                spec.label_to_class[name]
                                for name in raw_labels
                                if name in spec.label_to_class
                            }
                            if len(mapped_classes) != 1:
                                stats["exclusions"]["multi_label_conflict_skipped"] += 1
                                continue

                            mapped_class = next(iter(mapped_classes))
                            if mapped_class != target_class:
                                stats["exclusions"]["unexpected_label_mismatch_skipped"] += 1
                                continue

                            title = clean_issue_text(item.get("title"))
                            body = clean_issue_text(item.get("body"))
                            if not has_sufficient_text(title, body):
                                stats["exclusions"]["empty_or_too_short_skipped"] += 1
                                continue

                            repo_seen_ids.add(issue_id)
                            class_counts[target_class] += 1
                            records.append(
                                {
                                    "source": "github_rest_api",
                                    "repository": spec.repository,
                                    "code_license": spec.code_license,
                                    "issue_id": issue_id,
                                    "issue_number": int(item["number"]),
                                    "issue_url": item.get("html_url", ""),
                                    "state": item.get("state", ""),
                                    "created_at": item.get("created_at", ""),
                                    "raw_labels": "|".join(raw_labels),
                                    "label": mapped_class,
                                    "title": title,
                                    "body": body,
                                }
                            )

                        url = _parse_next_link(resp.headers.get("Link"))

            stats["per_repo_raw_kept"][spec.repository] = dict(class_counts)
            print(f"  Kept (before cross-repo dedup): {dict(class_counts)}")

    df = pd.DataFrame(records)
    if df.empty:
        return df, stats

    before_exact = len(df)
    df = df.drop_duplicates(subset=["title", "body"], keep="first").reset_index(drop=True)
    stats["exclusions"]["exact_text_duplicates_removed"] = int(before_exact - len(df))

    df["_norm_text"] = [normalize_text(t, b) for t, b in zip(df["title"], df["body"])]
    before_norm = len(df)
    df = df.drop_duplicates(subset=["_norm_text"], keep="first").reset_index(drop=True)
    stats["exclusions"]["normalized_text_duplicates_removed"] = int(before_norm - len(df))
    df = df.drop(columns=["_norm_text"])

    stats["exclusions"] = dict(stats["exclusions"])
    stats["final_rows"] = int(len(df))
    stats["final_class_distribution"] = df["label"].value_counts().to_dict()
    stats["final_repo_by_class"] = (
        df.groupby(["repository", "label"]).size().unstack(fill_value=0).to_dict(orient="index")
    )
    return df, stats


def write_dataset_card(
    audit_report: dict[str, Any],
    nlbse_summary: dict[str, Any],
    collection_stats: dict[str, Any],
    df_4class: pd.DataFrame,
) -> Path:
    """Generate ml/data/dataset_card.md documenting provenance, licenses, exclusions, and limits."""
    card_path = DATA_DIR / "dataset_card.md"
    exclusions = collection_stats.get("exclusions", {})
    repo_by_class = collection_stats.get("final_repo_by_class", {})
    class_dist = collection_stats.get("final_class_distribution", {})

    lines: list[str] = [
        "# Fixora Dataset Card",
        "",
        f"**Generated (UTC)**: `{collection_stats.get('collected_at_utc', '')}`",
        "",
        "---",
        "",
        "## 1. Dataset Tracks & Strict Separation",
        "",
        "Fixora keeps two separate dataset tracks on disk so benchmark evaluation never leaks into 4-class training:",
        "",
        "1. **Track A — Official NLBSE'24 3-Class Benchmark (`ml/data/nlbse/`)**",
        "   - Files: `issues_train.csv` and `issues_test.csv` stored separately.",
        "   - Classes: **3 classes only** (`bug`, `feature`, `question`). Does **not** include `Documentation`.",
        "   - Rule: `issues_test.csv` is **never** merged into training data or used for fitting, tuning, or preprocessing decisions.",
        "2. **Track B — Curated 4-Class Public GitHub Issues Corpus (`ml/data/issues_4class.csv`)**",
        "   - Classes: **4 classes** (`Bug`, `Feature Request`, `Documentation`, `Question`).",
        "   - Used to train Fixora's 4-class Scikit-learn classifier and evaluate both stratified 80/20 splits and complete held-out repositories.",
        "",
        "---",
        "",
        "## 2. Sources, Provenance & Licensing Status",
        "",
        "### Track A: NLBSE'24 Issue Report Classification",
        f"- **Source Repository**: `https://github.com/nlbse2024/issue-report-classification`",
        f"- **Train CSV**: `{NLBSE_TRAIN_URL}` ({nlbse_summary['files']['train']['rows']} rows)",
        f"- **Test CSV**: `{NLBSE_TEST_URL}` ({nlbse_summary['files']['test']['rows']} rows)",
        "- **Licensing Status**: **Unresolved / Unverified**. The repository's `LICENSE` file is currently `0` bytes (empty), and underlying issue descriptions originate from third-party GitHub repositories (`facebook/react`, `tensorflow/tensorflow`, `microsoft/vscode`, `bitcoin/bitcoin`, `opencv/opencv`) subject to GitHub Terms of Service and contributor copyright. Use strictly for educational/research prototyping; do not treat as commercially cleared.",
        "",
        "### Track B: Public GitHub REST API Repositories",
        "- **Collection Method**: Public GitHub REST API (`https://api.github.com/repos/{owner}/{repo}/issues`), paginated (`per_page=100`, capped at 4 pages per label), respecting rate limits.",
        "- **Licensing Status**: Code licenses per repository are listed below; however, user-authored GitHub issue text is governed by GitHub Terms of Service and original contributor copyright (**Redistribution permissions unresolved** beyond local research/prototyping).",
        "",
        "| Repository | Code License | Verified Label Mapping | Notes |",
        "|---|---|---|---|",
    ]

    for spec in CANDIDATE_REPOS:
        if spec.repository in repo_by_class:
            mapping_str = ", ".join(f"`{k}` → {v}" for k, v in spec.label_to_class.items())
            lines.append(f"| `{spec.repository}` | {spec.code_license} | {mapping_str} | {spec.notes} |")

    lines.extend(
        [
            "",
            "---",
            "",
            "## 3. Pre-Collection Repository Audit (Real Counts, PRs Excluded)",
            "",
            "| Repository | Bug | Feature Request | Documentation | Question | 4-Class Viable (>=50/class) |",
            "|---|---:|---:|---:|---:|:---:|",
        ]
    )

    for repo_name, info in audit_report.get("repositories", {}).items():
        counts = info["class_totals_raw"]
        viable = "Yes" if info["four_class_viable"] else "No"
        lines.append(
            f"| `{repo_name}` | {counts['Bug']} | {counts['Feature Request']} | "
            f"{counts['Documentation']} | {counts['Question']} | {viable} |"
        )

    lines.extend(
        [
            "",
            "---",
            "",
            "## 4. Preprocessing, Filtering & Exclusions (Track B)",
            "",
            "All records preserve audit metadata (`source`, `repository`, `issue_id`, `issue_number`, `issue_url`, `raw_labels`) in `issues_4class.csv`, while **only `title` and `body`** are used as ML model inputs (never repository names or IDs).",
            "",
            f"- **Pull requests skipped**: {exclusions.get('pull_requests_skipped', 0)}",
            f"- **Same issue ID seen across multiple labels**: {exclusions.get('same_issue_id_across_labels_skipped', 0)}",
            f"- **Multi-label conflicts excluded**: {exclusions.get('multi_label_conflict_skipped', 0)}",
            f"- **Empty or too-short issues excluded** (< {MIN_TEXT_CHARS} chars or < {MIN_TEXT_WORDS} words): {exclusions.get('empty_or_too_short_skipped', 0)}",
            f"- **Exact `(title, body)` duplicates removed**: {exclusions.get('exact_text_duplicates_removed', 0)}",
            f"- **Normalized text duplicates removed**: {exclusions.get('normalized_text_duplicates_removed', 0)}",
            "",
            "---",
            "",
            "## 5. Final Dataset Size & Class Distribution",
            "",
            f"### Track B (`ml/data/issues_4class.csv`): **{len(df_4class)}** cleaned, deduplicated issues",
            "",
            "| Class | Count | Share |",
            "|---|---:|---:|",
        ]
    )

    total_rows = max(1, len(df_4class))
    for cls in TARGET_CLASSES:
        cnt = int(class_dist.get(cls, 0))
        lines.append(f"| {cls} | {cnt} | {cnt / total_rows:.1%} |")

    lines.extend(
        [
            "",
            "### Per-Repository Class Distribution (Track B Final)",
            "",
            "| Repository | Bug | Feature Request | Documentation | Question | Total |",
            "|---|---:|---:|---:|---:|---:|",
        ]
    )

    for repo_name, cls_counts in repo_by_class.items():
        b = int(cls_counts.get("Bug", 0))
        f = int(cls_counts.get("Feature Request", 0))
        d = int(cls_counts.get("Documentation", 0))
        q = int(cls_counts.get("Question", 0))
        lines.append(f"| `{repo_name}` | {b} | {f} | {d} | {q} | {b + f + d + q} |")

    nlbse_train = nlbse_summary["files"]["train"]
    nlbse_test = nlbse_summary["files"]["test"]
    lines.extend(
        [
            "",
            "### Track A (`ml/data/nlbse/`) — Separate 3-Class Benchmark",
            f"- **`issues_train.csv`**: {nlbse_train['rows']} rows — `{nlbse_train['label_counts']}`",
            f"- **`issues_test.csv`**: {nlbse_test['rows']} rows — `{nlbse_test['label_counts']}`",
            "",
            "---",
            "",
            "## 6. Known Limitations",
            "",
            "1. **GitHub labels are noisy human proxies**: Maintainers apply labels inconsistently across repositories; labels are not infallible ground truth.",
            "2. **Domain shift**: Training issues come primarily from Python/developer tooling repositories; predictions on unrelated domains (e.g., mobile UI or game engines) may lose confidence.",
            "3. **Historical sampling bias**: Repositories that later migrated usage questions to GitHub Discussions may have older `Question` issues with different phrasing or templates.",
            "4. **API sampling window**: Collecting recent issues under unauthenticated rate limits caps per-repo sample depth (`per_class_per_repo="
            f"{collection_stats.get('per_class_per_repo_cap', 80)}`).",
            "5. **Unresolved issue-text licensing**: Issue descriptions remain subject to GitHub Terms of Service and individual contributor copyrights.",
        ]
    )

    card_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return card_path


def main() -> int:
    parser = argparse.ArgumentParser(description="Fixora dataset audit and collection tool.")
    parser.add_argument("--audit", action="store_true", help="Audit candidate repositories for real 4-class counts.")
    parser.add_argument("--collect", action="store_true", help="Download NLBSE benchmark and collect 4-class dataset.")
    parser.add_argument(
        "--per-class-per-repo",
        type=int,
        default=80,
        help="Maximum issues to keep per class per repository (default: 80).",
    )
    args = parser.parse_args()

    if not args.audit and not args.collect:
        parser.print_help()
        return 1

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    audit_path = DATA_DIR / "repo_audit.json"

    if args.audit:
        report = audit_repositories()
        audit_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"\nSaved audit report to {audit_path}")

    if args.collect:
        if audit_path.exists():
            audit_report = json.loads(audit_path.read_text(encoding="utf-8"))
        else:
            audit_report = audit_repositories()
            audit_path.write_text(json.dumps(audit_report, indent=2), encoding="utf-8")

        viable_repos = tuple(
            spec
            for spec in CANDIDATE_REPOS
            if audit_report.get("repositories", {}).get(spec.repository, {}).get("four_class_viable", False)
        )
        if len(viable_repos) < 2:
            print("ERROR: Fewer than 2 viable 4-class repositories found. Check repo_audit.json.", file=sys.stderr)
            return 1

        print(f"\nVerified 4-class repositories ({len(viable_repos)}): {[r.repository for r in viable_repos]}")
        nlbse_summary = download_nlbse_benchmark()
        df_4class, collection_stats = collect_four_class_github_issues(
            viable_repos,
            per_class_per_repo=args.per_class_per_repo,
        )

        out_csv = DATA_DIR / "issues_4class.csv"
        df_4class.to_csv(out_csv, index=False, encoding="utf-8")
        print(f"\nSaved 4-class dataset: {out_csv} ({len(df_4class)} rows)")

        stats_path = DATA_DIR / "collection_stats.json"
        stats_path.write_text(json.dumps(collection_stats, indent=2), encoding="utf-8")

        card_path = write_dataset_card(audit_report, nlbse_summary, collection_stats, df_4class)
        print(f"Generated dataset card: {card_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
