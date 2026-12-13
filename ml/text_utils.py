"""Shared text preprocessing utilities for Fixora issue classification.

Strictly processes issue title and body text only—never uses repository names,
issue IDs, or external metadata as model features.
"""

from __future__ import annotations

import re

import pandas as pd

URL_REGEX = re.compile(r"https?://\S+|www\.\S+", re.IGNORECASE)
GITHUB_REF_REGEX = re.compile(r"\b[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+#\d+\b")
CODE_BLOCK_REGEX = re.compile(r"```[\s\S]*?```")
INLINE_BACKTICK_REGEX = re.compile(r"`([^`]*)`")
HTML_COMMENT_REGEX = re.compile(r"<!--[\s\S]*?-->")
WHITESPACE_REGEX = re.compile(r"\s+")


def sanitize_issue_text(text: str | None, *, strip_code_blocks: bool = False) -> str:
    """Clean raw GitHub markdown text while preserving diagnostic keywords."""
    if not text:
        return ""
    cleaned = str(text).replace("\x00", " ")
    cleaned = HTML_COMMENT_REGEX.sub(" ", cleaned)
    if strip_code_blocks:
        cleaned = CODE_BLOCK_REGEX.sub(" code_block ", cleaned)
    cleaned = URL_REGEX.sub(" url_link ", cleaned)
    cleaned = GITHUB_REF_REGEX.sub(" issue_ref ", cleaned)
    cleaned = INLINE_BACKTICK_REGEX.sub(r" \1 ", cleaned)
    cleaned = WHITESPACE_REGEX.sub(" ", cleaned).strip()
    return cleaned


def build_feature_frame(titles: list[str] | pd.Series, bodies: list[str] | pd.Series) -> pd.DataFrame:
    """Build a model-ready DataFrame containing only cleaned title and body columns."""
    clean_titles = [sanitize_issue_text(t, strip_code_blocks=False) for t in titles]
    clean_bodies = [sanitize_issue_text(b, strip_code_blocks=False) for b in bodies]
    return pd.DataFrame(
        {
            "title_clean": clean_titles,
            "body_clean": clean_bodies,
        }
    )
