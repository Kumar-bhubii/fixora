<<<<<<< HEAD
# Fixora – AI-Powered GitHub Issue Auto-Triage

**Turning GitHub Issues into Actionable Insights.**

Fixora is a full-stack machine learning and developer triage application that analyzes public GitHub repository issues using a trained **Scikit-learn** classifier, **TF-IDF + cosine similarity** potential duplicate detection, transparent **heuristic priority estimation**, and on-demand **Gemini API** maintainer recommendations.

---

## Key Capabilities

1. **Supervised Issue Classification (`Scikit-learn`)**: Classifies issues into `Bug`, `Feature Request`, `Documentation`, or `Question` using separate word 1–2 gram TF-IDF vectorizers (`title` weighted `1.5`, `body` weighted `1.0`) and balanced `LogisticRegression`.
2. **Feature-Level Explanations**: Extracts top positive TF-IDF linear contributions (`coef_ * tfidf_value`) to show which title/body terms drove the prediction.
3. **Explainable Priority Estimation (Heuristic)**: Scores `Critical`, `High`, `Medium`, or `Low` priority from issue class, impact/failure keywords, and engagement signals—always labeled as a heuristic estimate rather than a verified severity label.
4. **Potential Duplicate Detection (`TF-IDF + Cosine Similarity`)**: Compares repository issues pairwise (strictly excluding self-matches), surfaces shared TF-IDF terms, and groups connected *potential* duplicate clusters.
5. **Maintainer Recommendations (`Gemini API` via `google-genai`)**: Generates triage summaries, concrete next steps, label suggestions, and a draft reply on demand (with deterministic fallback when `GEMINI_API_KEY` is not set).
6. **Multi-Page SaaS Workbench (`React 19 + Vite 6 + Tailwind CSS v4 + Framer Motion`)**:
   - **Home (`/`)**: Interactive SaaS landing page with animated preview, problem overview, feature directory, workflow steps, and clear explanations.
   - **Dashboard (`/dashboard`)**: Live KPI counters, animated category & priority charts, and priority triage highlights.
   - **Issue Analysis (`/analyze`)**: Full triage workbench with search/filter/sort, ML term explanations, heuristic priority signals, duplicate clusters, and editable maintainer draft replies.
   - **ML Insights (`/ml-insights`)**: Live evaluation benchmarks (Stratified 80/20, Cross-Repo holdout, NLBSE'24), 4×4 confusion matrix, plain-English glossary, and dataset caveats.
   - **GitHub Integration (`/github`)**: Live REST API status, rate-limit diagnostics, PR filtering details, and repository sync tester.
   - **About (`/about`)** & **Settings (`/settings`)**: Architecture overview, local default preferences, and live non-secret backend diagnostics.

---

## Project Structure

```text
fixora/
├── .env.example                 # Placeholder environment variables (copy to .env)
├── .gitignore                   # Ignores .env, .venv, node_modules, dist, caches
├── pytest.ini                   # Pytest configuration (pythonpath = .)
├── requirements.txt             # Pinned Python dependencies
├── README.md
├── backend/
│   ├── main.py                  # FastAPI entry point, CORS, startup lifespan
│   ├── config.py                # Safe root .env loader (secrets hidden from repr/logs)
│   ├── schemas.py               # Pydantic API request/response contracts
│   ├── routers/
│   │   ├── health.py            # GET /api/health, GET /api/model-info
│   │   └── triage.py            # POST /api/triage, POST /api/issues/{number}/recommend
│   └── services/
│       ├── github_service.py    # Public GitHub REST API client (pagination, PR filter, rate limits)
│       ├── ml_service.py        # Loads Joblib pipeline + computes top TF-IDF term explanations
│       ├── priority_service.py  # Explainable rule-based heuristic priority scorer
│       ├── duplicate_service.py # Pairwise TF-IDF cosine similarity (excludes self-matches)
│       └── gemini_service.py    # google-genai maintainer recommendation client + fallback
├── ml/
│   ├── collect_dataset.py       # Reproducible repository audit + dataset collector
│   ├── text_utils.py            # Shared title/body sanitization (no repo IDs as features)
│   ├── train.py                 # Stratified 80/20, cross-repo holdout, & NLBSE'24 benchmark
│   ├── data/
│   │   ├── dataset_card.md      # Sources, licensing flags, exclusions, & class distributions
│   │   ├── issues_4class.csv    # 1,245 cleaned 4-class issues across 4 repositories
│   │   └── nlbse/               # Separate official NLBSE'24 train (1,500) & test (1,500) sets
│   └── artifacts/
│       ├── issue_classifier.joblib
│       └── metrics.json         # Genuine evaluation scores across all 3 tracks
├── tests/                       # Pytest unit & HTTPX FastAPI integration suite (28 tests)
└── frontend/                    # React 19 + Vite 6 + Tailwind CSS v4 workbench
```

---

## Real ML Evaluation Summary

All scores below are measured directly by [`ml/train.py`](ml/train.py) and saved in [`ml/artifacts/metrics.json`](ml/artifacts/metrics.json):

- **Track 1A — 4-Class Stratified 80/20 Split** (`996` train / `249` test):
  - Accuracy: **75.1%** | Macro Precision: **77.0%** | Macro Recall: **74.6%** | Macro F1: **74.8%**
- **Track 1B — 4-Class Cross-Repository Holdout (Leave-One-Repository-Out across 4 repos)**:
  - Mean Accuracy: **58.5%** | Mean Macro F1: **58.0%**
  - Held-out `pandas-dev/pandas`: `76.7%` acc / `75.4%` F1
  - Held-out `scikit-learn/scikit-learn`: `63.0%` acc / `63.3%` F1
  - Held-out `pytest-dev/pytest`: `48.1%` acc / `48.1%` F1
  - Held-out `pydantic/pydantic`: `46.3%` acc / `45.0%` F1
- **Track 2 — Separate NLBSE'24 3-Class Benchmark** (`1,500` train -> untouched `1,500` test):
  - Accuracy: **75.5%** | Macro F1: **75.5%**

See [`ml/data/dataset_card.md`](ml/data/dataset_card.md) for dataset provenance, licensing flags (including the empty NLBSE'24 GitHub `LICENSE` file), exclusions (`1,247` PRs skipped, `71` multi-label conflicts removed), and limitations.

---

## Local Setup & Running Fixora

### 1. Configure Environment Variables (Optional for Public Repos, Required for Live Gemini)

```powershell
Copy-Item .env.example .env
```

Edit `.env` and add your `GEMINI_API_KEY`. Public GitHub repositories work **without** a GitHub token (optional `GITHUB_TOKEN` only raises GitHub's 60 req/hr unauthenticated limit). Never commit `.env`.

### 2. Start the FastAPI Backend (Terminal 1)

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --reload --port 8000
```

### 3. Start the React + Vite Frontend (Terminal 2)

*(On Windows PowerShell, use `npm.cmd` if `npm.ps1` script execution is restricted.)*

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Open **http://localhost:5173** in your browser. Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## Running Tests & Retraining

- **Run automated unit & FastAPI integration tests**:
  ```powershell
  .\.venv\Scripts\python.exe -m pytest -v
  ```
- **Build frontend production bundle**:
  ```powershell
  cd frontend
  npm.cmd run build
  ```
- **Re-run ML training & evaluations**:
  ```powershell
  .\.venv\Scripts\python.exe -m ml.train
  ```

---

## Hackathon Demo Walkthrough

1. Open `http://localhost:5173` (or run `powershell -ExecutionPolicy Bypass -File .\scripts\start_dev.ps1` to launch both servers).
2. Click **`Model & Dataset Card`** in the header to show the real Scikit-learn metrics (`75.1%` stratified 80/20 accuracy, `58.0%` Leave-One-Repository-Out mean Macro F1, and `75.5%` separate NLBSE'24 3-class benchmark) plus documented dataset caveats.
3. Click a sample public repository (e.g., `pytest-dev/pytest` or `pallets/flask`) or paste any public `github.com/owner/repo` URL and click **Analyze Issues**.
4. Show the interactive **ML Issue Classification** & **Heuristic Priority Estimate** breakdowns, click an issue to inspect top contributing TF-IDF terms (`title:` / `body:`), switch to **Potential Duplicate Clusters** to show pairwise cosine similarity excluding self-matches, and click **Generate Maintainer Brief** for on-demand Gemini recommendations.

---

## Cloud Deployment (Render + Vercel)

1. **Backend (`render.yaml`)**: Deploy the repository root on Render as a Python Web Service (`uvicorn backend.main:app --host 0.0.0.0 --port $PORT`). Set `GEMINI_API_KEY` and `CORS_ORIGINS` (your Vercel domain) in Render's environment variables.
2. **Frontend (`frontend/vercel.json`)**: Deploy `frontend/` on Vercel (`npm run build`, output `dist`) with `VITE_API_BASE_URL` pointing to your deployed Render backend URL (see `frontend/.env.example`).
=======
# fixora
Fixora is an intelligent GitHub issue management platform that uses Machine Learning to automate issue classification, prioritization, and developer assignment. It helps development teams streamline issue triage, reduce manual effort, and improve project workflows through data-driven insights.
>>>>>>> origin/main
