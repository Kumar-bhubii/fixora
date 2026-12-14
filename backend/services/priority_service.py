"""Explainable rule-based heuristic priority estimation service.

Produces a transparent score and human-readable reasoning from issue category,
severity/urgency keywords, and community engagement—never presented as a
verified maintainer severity label.
"""

from __future__ import annotations

import re

from backend.schemas import PriorityEstimate, PrioritySignal

CRITICAL_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("security / vulnerability", re.compile(r"\b(security|vulnerability|cve|exploit|rce|xss|csrf|sql injection|auth bypass)\b", re.I)),
    ("data loss / corruption", re.compile(r"\b(data loss|corrupt(?:ion|ed)?|deleted unexpectedly)\b", re.I)),
    ("crash / panic / outage", re.compile(r"\b(crash(?:es|ing)?|segfault|panic|outage|unusable|fatal error|production down)\b", re.I)),
)

HIGH_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("regression / breaking", re.compile(r"\b(regression|breaking|breaks|broken|blocker|cannot start|fails to start)\b", re.I)),
    ("runtime error / traceback", re.compile(r"\b(traceback|unhandled exception|500 error|memory leak|deadlock|infinite loop|hangs?)\b", re.I)),
)

LOW_URGENCY_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("minor / cosmetic phrasing", re.compile(r"\b(typo|nit|cosmetic|minor|nice to have|spelling)\b", re.I)),
)


def estimate_priority(
    *,
    predicted_label: str,
    confidence: float,
    title: str,
    body: str,
    comments_count: int = 0,
    reactions_count: int = 0,
) -> PriorityEstimate:
    """Estimate issue priority using transparent heuristic rules."""
    text = f"{title}\n{body}"
    signals: list[PrioritySignal] = []

    if predicted_label == "Bug":
        pts = 3 if confidence >= 0.55 else 2
        signals.append(
            PrioritySignal(
                factor="Predicted Bug",
                points=pts,
                detail=f"ML classifier predicted Bug ({round(confidence * 100)}% confidence).",
            )
        )
    elif predicted_label == "Feature Request":
        signals.append(
            PrioritySignal(
                factor="Feature Request",
                points=1,
                detail="Enhancement/feature requests start at baseline medium-low priority.",
            )
        )
    else:
        signals.append(
            PrioritySignal(
                factor=predicted_label,
                points=0,
                detail=f"{predicted_label} issues default to lower urgency unless severe keywords appear.",
            )
        )

    critical_hits = [name for name, pattern in CRITICAL_PATTERNS if pattern.search(text)]
    if critical_hits:
        signals.append(
            PrioritySignal(
                factor="Critical impact keywords",
                points=4,
                detail=f"Matched severe signals: {', '.join(critical_hits)}.",
            )
        )

    high_hits = [name for name, pattern in HIGH_PATTERNS if pattern.search(text)]
    if high_hits:
        signals.append(
            PrioritySignal(
                factor="Failure / regression keywords",
                points=2,
                detail=f"Matched failure signals: {', '.join(high_hits)}.",
            )
        )

    low_hits = [name for name, pattern in LOW_URGENCY_PATTERNS if pattern.search(text)]
    if low_hits and not critical_hits:
        signals.append(
            PrioritySignal(
                factor="Low-urgency indicator",
                points=-1,
                detail=f"Matched minor/cosmetic wording ({', '.join(low_hits)}).",
            )
        )

    if comments_count >= 10:
        signals.append(
            PrioritySignal(
                factor="High discussion volume",
                points=2,
                detail=f"{comments_count} comments indicate active user/maintainer attention.",
            )
        )
    elif comments_count >= 3:
        signals.append(
            PrioritySignal(
                factor="Moderate discussion",
                points=1,
                detail=f"{comments_count} comments on this issue.",
            )
        )

    if reactions_count >= 10:
        signals.append(
            PrioritySignal(
                factor="High community demand",
                points=2,
                detail=f"{reactions_count} reactions from affected users.",
            )
        )
    elif reactions_count >= 3:
        signals.append(
            PrioritySignal(
                factor="Community reactions",
                points=1,
                detail=f"{reactions_count} reactions from users.",
            )
        )

    total_score = sum(s.points for s in signals)

    if total_score >= 7:
        level = "Critical"
    elif total_score >= 4:
        level = "High"
    elif total_score >= 2:
        level = "Medium"
    else:
        level = "Low"

    reasons = "; ".join(f"{s.factor} ({s.points:+d})" for s in signals if s.points != 0)
    explanation = (
        f"Estimated {level} priority (heuristic score {total_score}): {reasons}."
        if reasons
        else f"Estimated {level} priority (heuristic score {total_score}): no elevated urgency signals detected."
    )

    return PriorityEstimate(
        level=level,  # type: ignore[arg-type]
        score=total_score,
        signals=signals,
        explanation=explanation,
    )
