"""Health check and ML model transparency endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Request

from backend.config import get_settings
from backend.schemas import HealthResponse

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check(request: Request) -> HealthResponse:
    """Return service status, ML readiness, and safe non-secret configuration."""
    settings = get_settings()
    ml_service = getattr(request.app.state, "ml_service", None)
    model_loaded = bool(ml_service and ml_service.is_loaded)
    return HealthResponse(
        status="ok" if model_loaded else "degraded",
        model_loaded=model_loaded,
        config=settings.safe_summary(),
    )


@router.get("/model-info")
async def model_info(request: Request) -> dict[str, Any]:
    """Return real Scikit-learn training metadata and evaluation metrics."""
    ml_service = request.app.state.ml_service
    return ml_service.get_model_info()
