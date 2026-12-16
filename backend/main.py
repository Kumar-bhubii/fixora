"""FastAPI application entry point for Fixora."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import DEFAULT_CORS_ORIGINS, get_settings
from backend.routers.health import router as health_router
from backend.routers.triage import router as triage_router
from backend.services.ml_service import MLArtifactError, create_default_ml_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the Scikit-learn classifier once at startup (degrades gracefully if missing)."""
    ml_service = create_default_ml_service()
    try:
        ml_service.load()
    except MLArtifactError:
        pass
    app.state.ml_service = ml_service
    yield


def create_app() -> FastAPI:
    """Build and configure the FastAPI application."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="AI-Powered GitHub Issue Auto-Triage API",
        lifespan=lifespan,
    )

    origins = [origin for origin in settings.cors_origins if origin != "*"]
    if not origins:
        origins = list(DEFAULT_CORS_ORIGINS) if settings.environment.lower() == "production" else list(settings.cors_origins)

    # Fixora uses stateless JSON API calls without cookies or credentials,
    # so credentials remain disabled and wildcard origins are never paired with credentials.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "HEAD", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    app.include_router(health_router)
    app.include_router(triage_router)
    return app


app = create_app()
