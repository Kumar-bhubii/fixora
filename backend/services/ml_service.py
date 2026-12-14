"""Scikit-learn issue classification and linear feature explanation service."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np

from backend.config import get_settings
from backend.schemas import ClassificationResult, FeatureContribution
from ml.text_utils import build_feature_frame


class MLArtifactError(RuntimeError):
    """Raised when the trained Scikit-learn artifact is missing or corrupted."""


class MLClassifierService:
    """Loads the trained Scikit-learn pipeline and computes predictions + explanations."""

    def __init__(self, model_path: Path, metrics_path: Path) -> None:
        self.model_path = model_path
        self.metrics_path = metrics_path
        self._bundle: dict[str, Any] | None = None
        self._metrics: dict[str, Any] | None = None
        self._feature_names: np.ndarray | None = None
        self.load_error: str | None = None

    def load(self) -> None:
        """Load the Joblib model bundle and metrics JSON from disk."""
        if not self.model_path.exists():
            self.load_error = (
                "Trained ML classifier artifact is missing. Run 'python -m ml.train' to generate it."
            )
            raise MLArtifactError(self.load_error)
        try:
            bundle = joblib.load(self.model_path)
            if not isinstance(bundle, dict) or "pipeline" not in bundle:
                raise ValueError("Model bundle missing 'pipeline' key.")
            pipeline = bundle["pipeline"]
            feature_names = pipeline.named_steps["features"].get_feature_names_out()
        except Exception as exc:
            self._bundle = None
            self._feature_names = None
            self.load_error = (
                f"Trained ML classifier artifact could not be loaded ({type(exc).__name__}). "
                "Re-run 'python -m ml.train' to rebuild it."
            )
            raise MLArtifactError(self.load_error) from exc

        self._bundle = bundle
        self._feature_names = feature_names
        self.load_error = None

        if self.metrics_path.exists():
            try:
                self._metrics = json.loads(self.metrics_path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                self._metrics = {}
        else:
            self._metrics = {}

    @property
    def is_loaded(self) -> bool:
        return self._bundle is not None

    def get_model_info(self) -> dict[str, Any]:
        """Return honest model metadata and evaluation metrics without exposing file paths."""
        if not self.is_loaded:
            self.load()
        assert self._bundle is not None
        return {
            "classes": self._bundle.get("classes", []),
            "trained_at_utc": self._bundle.get("trained_at_utc"),
            "dataset_rows": self._bundle.get("dataset_rows"),
            "training_repositories": self._bundle.get("repositories", []),
            "metrics": self._metrics or {},
        }

    def classify_issue(self, title: str, body: str, top_k: int = 5) -> ClassificationResult:
        """Classify a single issue and extract the top contributing TF-IDF terms."""
        if not self.is_loaded:
            self.load()
        assert self._bundle is not None and self._feature_names is not None

        pipeline = self._bundle["pipeline"]
        features_step = pipeline.named_steps["features"]
        clf = pipeline.named_steps["classifier"]

        X_df = build_feature_frame([title], [body])
        X_vec = features_step.transform(X_df)
        probs = clf.predict_proba(X_vec)[0]
        classes = list(clf.classes_)

        pred_idx = int(np.argmax(probs))
        predicted_label = str(classes[pred_idx])
        confidence = round(float(probs[pred_idx]), 4)
        prob_map = {str(c): round(float(p), 4) for c, p in zip(classes, probs)}

        top_terms = self._extract_top_terms(X_vec, clf.coef_[pred_idx], top_k=top_k)
        explanation = self._format_explanation(predicted_label, confidence, top_terms)

        return ClassificationResult(
            predicted_label=predicted_label,  # type: ignore[arg-type]
            confidence=confidence,
            probabilities=prob_map,
            top_terms=top_terms,
            explanation=explanation,
        )

    def _extract_top_terms(
        self,
        X_vec: Any,
        class_coefs: np.ndarray,
        top_k: int = 5,
    ) -> list[FeatureContribution]:
        """Multiply active TF-IDF weights by linear coefficients to explain the prediction."""
        assert self._feature_names is not None
        row = X_vec.tocsr()
        if row.nnz == 0:
            return []

        indices = row.indices
        values = row.data
        contributions = values * class_coefs[indices]

        # Prefer positive contributions toward the predicted class.
        sorted_order = np.argsort(-contributions)
        results: list[FeatureContribution] = []
        for pos in sorted_order:
            score = float(contributions[pos])
            if score <= 0:
                continue
            raw_name = str(self._feature_names[indices[pos]])
            if "__" in raw_name:
                source_prefix, term = raw_name.split("__", 1)
                source = "title" if source_prefix == "title" else "body"
            else:
                source = "body"
                term = raw_name
            results.append(
                FeatureContribution(
                    term=term,
                    source=source,  # type: ignore[arg-type]
                    weight=round(score, 4),
                )
            )
            if len(results) >= top_k:
                break

        return results

    @staticmethod
    def _format_explanation(
        predicted_label: str,
        confidence: float,
        top_terms: list[FeatureContribution],
    ) -> str:
        pct = round(confidence * 100)
        if not top_terms:
            return (
                f"Predicted {predicted_label} ({pct}% confidence) from overall text balance; "
                "few distinctive vocabulary tokens matched."
            )
        term_list = ", ".join(f"'{item.term}' ({item.source})" for item in top_terms[:4])
        return f"Predicted {predicted_label} ({pct}% confidence) driven by key terms: {term_list}."


def create_default_ml_service() -> MLClassifierService:
    """Instantiate MLClassifierService using configured artifact paths."""
    settings = get_settings()
    return MLClassifierService(
        model_path=settings.ml_artifacts_dir / "issue_classifier.joblib",
        metrics_path=settings.ml_artifacts_dir / "metrics.json",
    )
