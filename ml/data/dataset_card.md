# Fixora Dataset Card

**Generated (UTC)**: `2026-12-13T19:45:59.421820+00:00`

---

## 1. Dataset Tracks & Strict Separation

Fixora keeps two separate dataset tracks on disk so benchmark evaluation never leaks into 4-class training:

1. **Track A — Official NLBSE'24 3-Class Benchmark (`ml/data/nlbse/`)**
   - Files: `issues_train.csv` and `issues_test.csv` stored separately.
   - Classes: **3 classes only** (`bug`, `feature`, `question`). Does **not** include `Documentation`.
   - Rule: `issues_test.csv` is **never** merged into training data or used for fitting, tuning, or preprocessing decisions.
2. **Track B — Curated 4-Class Public GitHub Issues Corpus (`ml/data/issues_4class.csv`)**
   - Classes: **4 classes** (`Bug`, `Feature Request`, `Documentation`, `Question`).
   - Used to train Fixora's 4-class Scikit-learn classifier and evaluate both stratified 80/20 splits and complete held-out repositories.

---

## 2. Sources, Provenance & Licensing Status

### Track A: NLBSE'24 Issue Report Classification
- **Source Repository**: `https://github.com/nlbse2024/issue-report-classification`
- **Train CSV**: `https://raw.githubusercontent.com/nlbse2024/issue-report-classification/main/data/issues_train.csv` (1500 rows)
- **Test CSV**: `https://raw.githubusercontent.com/nlbse2024/issue-report-classification/main/data/issues_test.csv` (1500 rows)
- **Licensing Status**: **Unresolved / Unverified**. The repository's `LICENSE` file is currently `0` bytes (empty), and underlying issue descriptions originate from third-party GitHub repositories (`facebook/react`, `tensorflow/tensorflow`, `microsoft/vscode`, `bitcoin/bitcoin`, `opencv/opencv`) subject to GitHub Terms of Service and contributor copyright. Use strictly for educational/research prototyping; do not treat as commercially cleared.

### Track B: Public GitHub REST API Repositories
- **Collection Method**: Public GitHub REST API (`https://api.github.com/repos/{owner}/{repo}/issues`), paginated (`per_page=100`, capped at 4 pages per label), respecting rate limits.
- **Licensing Status**: Code licenses per repository are listed below; however, user-authored GitHub issue text is governed by GitHub Terms of Service and original contributor copyright (**Redistribution permissions unresolved** beyond local research/prototyping).

| Repository | Code License | Verified Label Mapping | Notes |
|---|---|---|---|
| `scikit-learn/scikit-learn` | BSD-3-Clause | `Bug` → Bug, `Enhancement` → Feature Request, `New Feature` → Feature Request, `Documentation` → Documentation, `Question` → Question | Explicit type labels maintained by scikit-learn triage. |
| `pandas-dev/pandas` | BSD-3-Clause | `Bug` → Bug, `Enhancement` → Feature Request, `Docs` → Documentation, `Usage Question` → Question | 'Usage Question' is pandas' explicit label for user usage inquiries. |
| `pytest-dev/pytest` | MIT | `type: bug` → Bug, `type: enhancement` → Feature Request, `type: docs` → Documentation, `type: question` → Question | Prefixed 'type:' taxonomy for all four issue categories. |
| `pydantic/pydantic` | MIT | `bug V1` → Bug, `bug V2` → Bug, `feature request` → Feature Request, `documentation` → Documentation, `question` → Question | Explicit bug V1/V2, feature request, documentation, and question labels. |

---

## 3. Pre-Collection Repository Audit (Real Counts, PRs Excluded)

| Repository | Bug | Feature Request | Documentation | Question | 4-Class Viable (>=50/class) |
|---|---:|---:|---:|---:|:---:|
| `scikit-learn/scikit-learn` | 2467 | 1998 | 1563 | 121 | Yes |
| `pandas-dev/pandas` | 9487 | 3819 | 2658 | 1732 | Yes |
| `fastapi/fastapi` | 121 | 145 | 19 | 3127 | No |
| `pytest-dev/pytest` | 1421 | 708 | 408 | 760 | Yes |
| `pydantic/pydantic` | 3165 | 1125 | 216 | 638 | Yes |

---

## 4. Preprocessing, Filtering & Exclusions (Track B)

All records preserve audit metadata (`source`, `repository`, `issue_id`, `issue_number`, `issue_url`, `raw_labels`) in `issues_4class.csv`, while **only `title` and `body`** are used as ML model inputs (never repository names or IDs).

- **Pull requests skipped**: 1247
- **Same issue ID seen across multiple labels**: 0
- **Multi-label conflicts excluded**: 71
- **Empty or too-short issues excluded** (< 30 chars or < 5 words): 0
- **Exact `(title, body)` duplicates removed**: 0
- **Normalized text duplicates removed**: 0

---

## 5. Final Dataset Size & Class Distribution

### Track B (`ml/data/issues_4class.csv`): **1245** cleaned, deduplicated issues

| Class | Count | Share |
|---|---:|---:|
| Bug | 320 | 25.7% |
| Feature Request | 320 | 25.7% |
| Documentation | 285 | 22.9% |
| Question | 320 | 25.7% |

### Per-Repository Class Distribution (Track B Final)

| Repository | Bug | Feature Request | Documentation | Question | Total |
|---|---:|---:|---:|---:|---:|
| `pandas-dev/pandas` | 80 | 80 | 73 | 80 | 313 |
| `pydantic/pydantic` | 80 | 80 | 80 | 80 | 320 |
| `pytest-dev/pytest` | 80 | 80 | 80 | 80 | 320 |
| `scikit-learn/scikit-learn` | 80 | 80 | 52 | 80 | 292 |

### Track A (`ml/data/nlbse/`) — Separate 3-Class Benchmark
- **`issues_train.csv`**: 1500 rows — `{'bug': 500, 'feature': 500, 'question': 500}`
- **`issues_test.csv`**: 1500 rows — `{'bug': 500, 'feature': 500, 'question': 500}`

---

## 6. Known Limitations

1. **GitHub labels are noisy human proxies**: Maintainers apply labels inconsistently across repositories; labels are not infallible ground truth.
2. **Domain shift**: Training issues come primarily from Python/developer tooling repositories; predictions on unrelated domains (e.g., mobile UI or game engines) may lose confidence.
3. **Historical sampling bias**: Repositories that later migrated usage questions to GitHub Discussions may have older `Question` issues with different phrasing or templates.
4. **API sampling window**: Collecting recent issues under unauthenticated rate limits caps per-repo sample depth (`per_class_per_repo=80`).
5. **Unresolved issue-text licensing**: Issue descriptions remain subject to GitHub Terms of Service and individual contributor copyrights.
