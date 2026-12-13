"""Train and evaluate Fixora's Scikit-learn issue classification pipeline.

Evaluations performed (strictly without data leakage):
1. Track 1A: 80/20 Stratified Train/Test Split on ml/data/issues_4class.csv
2. Track 1B: Cross-Repository Holdout Evaluation (Leave-One-Repository-Out across all 4 repos)
3. Track 2:  Separate 3-Class NLBSE'24 Benchmark (issues_train.csv -> issues_test.csv)

Finally fits the production 4-class pipeline on all 1,245 rows of issues_4class.csv
and saves ml/artifacts/issue_classifier.joblib and ml/artifacts/metrics.json.

Usage:
    python -m ml.train
"""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

from ml.text_utils import build_feature_frame

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "ml" / "data"
ARTIFACTS_DIR = BASE_DIR / "ml" / "artifacts"

FOUR_CLASS_CSV = DATA_DIR / "issues_4class.csv"
NLBSE_TRAIN_CSV = DATA_DIR / "nlbse" / "issues_train.csv"
NLBSE_TEST_CSV = DATA_DIR / "nlbse" / "issues_test.csv"

FOUR_CLASS_LABELS = ["Bug", "Feature Request", "Documentation", "Question"]
NLBSE_LABELS = ["bug", "feature", "question"]
RANDOM_STATE = 42


def build_classifier_pipeline(alpha_value: float = 0.5) -> Pipeline:
    """Create a TF-IDF (title + body) + balanced Logistic Regression pipeline.

    Keep English function/question words (stop_words=None) because words like
    'how', 'why', 'what', 'should', and 'not' carry strong Bug vs Question intent.
    """
    vectorizer = ColumnTransformer(
        transformers=[
            (
                "title",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=6000,
                    sublinear_tf=True,
                ),
                "title_clean",
            ),
            (
                "body",
                TfidfVectorizer(
                    ngram_range=(1, 2),
                    min_df=2,
                    max_features=20000,
                    sublinear_tf=True,
                ),
                "body_clean",
            ),
        ],
        transformer_weights={"title": 1.5, "body": 1.0},
    )

    classifier = LogisticRegression(
        alpha=alpha_value,
        max_iter=1000,
        class_weight="balanced",
        random_state=RANDOM_STATE,
    )

    return Pipeline(
        steps=[
            ("features", vectorizer),
            ("classifier", classifier),
        ]
    )


def compute_metrics(
    y_true: pd.Series | list[str],
    y_pred: np.ndarray | list[str],
    labels: list[str],
) -> dict[str, Any]:
    """Compute accuracy, macro/weighted & per-class precision/recall/F1, and confusion matrix."""
    report = classification_report(
        y_true,
        y_pred,
        labels=labels,
        output_dict=True,
        zero_division=0,
    )
    cm = confusion_matrix(y_true, y_pred, labels=labels)

    per_class = {
        label: {
            "precision": round(float(report[label]["precision"]), 4),
            "recall": round(float(report[label]["recall"]), 4),
            "f1_score": round(float(report[label]["f1-score"]), 4),
            "support": int(report[label]["support"]),
        }
        for label in labels
    }

    return {
        "sample_count": int(len(y_true)),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "macro_precision": round(float(precision_score(y_true, y_pred, labels=labels, average="macro", zero_division=0)), 4),
        "macro_recall": round(float(recall_score(y_true, y_pred, labels=labels, average="macro", zero_division=0)), 4),
        "macro_f1": round(float(f1_score(y_true, y_pred, labels=labels, average="macro", zero_division=0)), 4),
        "weighted_precision": round(float(precision_score(y_true, y_pred, labels=labels, average="weighted", zero_division=0)), 4),
        "weighted_recall": round(float(recall_score(y_true, y_pred, labels=labels, average="weighted", zero_division=0)), 4),
        "weighted_f1": round(float(f1_score(y_true, y_pred, labels=labels, average="weighted", zero_division=0)), 4),
        "per_class": per_class,
        "confusion_matrix": {
            "labels": labels,
            "matrix": cm.tolist(),
        },
    }


def evaluate_stratified_split(df: pd.DataFrame) -> dict[str, Any]:
    """Track 1A: 80/20 stratified split on the 4-class dataset."""
    X_all = build_feature_frame(df["title"], df["body"])
    y_all = df["label"]

    X_train, X_test, y_train, y_test = train_test_split(
        X_all,
        y_all,
        test_size=0.20,
        stratify=y_all,
        random_state=RANDOM_STATE,
    )

    pipeline = build_classifier_pipeline()
    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    metrics = compute_metrics(y_test, y_pred, FOUR_CLASS_LABELS)
    metrics["train_samples"] = int(len(X_train))
    metrics["test_samples"] = int(len(X_test))
    return metrics


def evaluate_cross_repository(df: pd.DataFrame) -> dict[str, Any]:
    """Track 1B: Leave-One-Repository-Out across every 4-class repository."""
    repos = sorted(df["repository"].unique().tolist())
    per_repo_results: dict[str, Any] = {}

    for held_out_repo in repos:
        train_df = df[df["repository"] != held_out_repo]
        test_df = df[df["repository"] == held_out_repo]

        X_train = build_feature_frame(train_df["title"], train_df["body"])
        y_train = train_df["label"]
        X_test = build_feature_frame(test_df["title"], test_df["body"])
        y_test = test_df["label"]

        pipeline = build_classifier_pipeline()
        pipeline.fit(X_train, y_train)
        y_pred = pipeline.predict(X_test)

        repo_metrics = compute_metrics(y_test, y_pred, FOUR_CLASS_LABELS)
        repo_metrics["train_repositories"] = [r for r in repos if r != held_out_repo]
        repo_metrics["train_samples"] = int(len(train_df))
        per_repo_results[held_out_repo] = repo_metrics

    accuracies = [r["accuracy"] for r in per_repo_results.values()]
    macro_f1s = [r["macro_f1"] for r in per_repo_results.values()]
    macro_precisions = [r["macro_precision"] for r in per_repo_results.values()]
    macro_recalls = [r["macro_recall"] for r in per_repo_results.values()]

    return {
        "protocol": "Leave-One-Repository-Out (complete repository held out per fold)",
        "repositories_evaluated": repos,
        "mean_accuracy": round(float(np.mean(accuracies)), 4),
        "mean_macro_precision": round(float(np.mean(macro_precisions)), 4),
        "mean_macro_recall": round(float(np.mean(macro_recalls)), 4),
        "mean_macro_f1": round(float(np.mean(macro_f1s)), 4),
        "per_repository": per_repo_results,
    }


def evaluate_nlbse_benchmark() -> dict[str, Any]:
    """Track 2: Separate 3-class NLBSE'24 benchmark using official train/test CSVs."""
    train_df = pd.read_csv(NLBSE_TRAIN_CSV)
    test_df = pd.read_csv(NLBSE_TEST_CSV)

    X_train = build_feature_frame(train_df["title"], train_df["body"])
    y_train = train_df["label"]
    X_test = build_feature_frame(test_df["title"], test_df["body"])
    y_test = test_df["label"]

    pipeline = build_classifier_pipeline()
    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    metrics = compute_metrics(y_test, y_pred, NLBSE_LABELS)
    metrics["protocol"] = (
        "Separate 3-class benchmark (fit strictly on nlbse/issues_train.csv, "
        "evaluated on untouched nlbse/issues_test.csv)"
    )
    metrics["train_samples"] = int(len(train_df))
    metrics["test_samples"] = int(len(test_df))
    return metrics


def train_and_save() -> dict[str, Any]:
    """Run all three evaluations, fit the final 4-class model, and save artifacts."""
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    df_4class = pd.read_csv(FOUR_CLASS_CSV)

    print("1/3 Running Track 1A: 80/20 Stratified Split Evaluation...")
    stratified_metrics = evaluate_stratified_split(df_4class)

    print("2/3 Running Track 1B: 4-Fold Leave-One-Repository-Out Evaluation...")
    cross_repo_metrics = evaluate_cross_repository(df_4class)

    print("3/3 Running Track 2: Separate NLBSE'24 3-Class Benchmark...")
    nlbse_metrics = evaluate_nlbse_benchmark()

    print("Fitting final 4-class production model on issues_4class.csv...")
    X_full = build_feature_frame(df_4class["title"], df_4class["body"])
    y_full = df_4class["label"]
    final_pipeline = build_classifier_pipeline()
    final_pipeline.fit(X_full, y_full)

    model_path = ARTIFACTS_DIR / "issue_classifier.joblib"
    joblib.dump(
        {
            "pipeline": final_pipeline,
            "classes": FOUR_CLASS_LABELS,
            "trained_at_utc": datetime.now(timezone.utc).isoformat(),
            "dataset_rows": int(len(df_4class)),
            "repositories": sorted(df_4class["repository"].unique().tolist()),
        },
        model_path,
    )

    metrics_payload: dict[str, Any] = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "model_architecture": {
            "vectorizer": "ColumnTransformer(title TF-IDF 1-2 ngrams w=1.5 + body TF-IDF 1-2 ngrams w=1.0, stop_words=None)",
            "classifier": "LogisticRegression(alpha=0.5, class_weight='balanced', max_iter=1000)",
            "input_features": ["title_clean", "body_clean"],
            "excluded_identifiers": ["repository", "issue_id", "issue_number", "issue_url", "raw_labels"],
        },
        "track_1a_stratified_split": stratified_metrics,
        "track_1b_cross_repository": cross_repo_metrics,
        "track_2_nlbse_benchmark": nlbse_metrics,
    }

    metrics_path = ARTIFACTS_DIR / "metrics.json"
    metrics_path.write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")

    print(f"\nSaved trained model: {model_path}")
    print(f"Saved metrics report: {metrics_path}")
    return metrics_payload


def main() -> int:
    metrics = train_and_save()

    s = metrics["track_1a_stratified_split"]
    print("\n--- Track 1A: 80/20 Stratified Split (4-Class) ---")
    print(
        f"Accuracy={s['accuracy']:.4f} | Macro P={s['macro_precision']:.4f} "
        f"| Macro R={s['macro_recall']:.4f} | Macro F1={s['macro_f1']:.4f}"
    )

    c = metrics["track_1b_cross_repository"]
    print("\n--- Track 1B: Cross-Repository Holdout (4-Class Mean) ---")
    print(
        f"Mean Accuracy={c['mean_accuracy']:.4f} | Mean Macro P={c['mean_macro_precision']:.4f} "
        f"| Mean Macro R={c['mean_macro_recall']:.4f} | Mean Macro F1={c['mean_macro_f1']:.4f}"
    )
    for repo, rm in c["per_repository"].items():
        print(f"  Held-out {repo}: Acc={rm['accuracy']:.4f}, Macro F1={rm['macro_f1']:.4f}")

    n = metrics["track_2_nlbse_benchmark"]
    print("\n--- Track 2: Separate NLBSE'24 Benchmark (3-Class) ---")
    print(
        f"Accuracy={n['accuracy']:.4f} | Macro P={n['macro_precision']:.4f} "
        f"| Macro R={n['macro_recall']:.4f} | Macro F1={n['macro_f1']:.4f}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
