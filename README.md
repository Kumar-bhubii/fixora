# Fixora – AI-Powered GitHub Issue Auto-Triage

**Turning GitHub Issues into Actionable Insights.**

Fixora analyzes public GitHub repository issues using a trained Scikit-learn machine learning classifier, TF-IDF cosine similarity for potential duplicate detection, transparent priority estimation heuristics, and Gemini-powered maintainer recommendations.

---

## Core Capabilities (Planned)

1. **Issue Classification (`Scikit-learn`)**: Predicts `Bug`, `Feature Request`, `Documentation`, or `Question` using a supervised TF-IDF + linear model trained on real, documented public GitHub issue data (evaluated with both a stratified train/test split and a cross-repository holdout check).
2. **Prediction Explanations**: Surfaces top contributing TF-IDF terms/phrases behind each classification decision.
3. **Priority Estimation (Explainable Heuristic)**: Estimates `Critical`, `High`, `Medium`, or `Low` priority as a transparent heuristic score with explicit reasoning—never presented as a verified severity label.
4. **Potential Duplicate Detection (`TF-IDF + Cosine Similarity`)**: Compares repository issues pairwise (excluding self-matches) to surface *potential* duplicate candidates and shared terms.
5. **Maintainer Recommendations (`Gemini API` via `google-genai`)**: Generates actionable next steps, label/triage suggestions, and draft responses on demand.
6. **Developer Triage Workbench (`React + Vite + Tailwind CSS`)**: Interactive UI with clear loading, empty, error, and success states.

---

## Current Project Structure (Stage 0 Foundation)

```text
fixora/
├── .env.example          # Placeholder environment configuration template
├── .gitignore            # Excludes .env, .venv, node_modules, caches, temp files
├── README.md             # Project documentation
├── requirements.txt      # Pinned Python dependencies
└── backend/
    ├── __init__.py       # Backend package marker
    ├── config.py         # Safe root .env loader and runtime settings
    ├── routers/
    │   └── __init__.py   # API route package (upcoming)
    └── services/
        └── __init__.py   # GitHub, ML, duplicate, and Gemini services (upcoming)
```

---

## Local Setup (Foundation)

1. **Activate the Python virtual environment**:
   ```powershell
   .\.venv\Scripts\Activate.ps1
   ```
2. **Create your local `.env` file** by copying `.env.example`:
   ```powershell
   Copy-Item .env.example .env
   ```
   Add your `GEMINI_API_KEY` inside `.env`. Never commit `.env` or paste keys into source code.
3. **Verify `.env` is ignored by Git**:
   ```powershell
   git check-ignore -v .env
   ```

---

## Security & Data Integrity Principles

- **Secrets stay local**: API keys and optional tokens live only in the root `.env` file and are never returned in API responses, logs, or frontend code.
- **No fabricated metrics or labels**: All classification scores come from real held-out evaluations, and dataset limitations/label noise are documented explicitly.
- **Public repos first**: Public GitHub repositories work without requiring a GitHub personal access token, with pagination, PR filtering, timeouts, and clear rate-limit error handling.
