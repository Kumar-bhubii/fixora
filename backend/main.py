"""FastAPI application entry point for Fixora."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import get_settings
from backend.routers.health import router as health_router
from backend.routers.triage import router as triage_router
from backend.services.ml_service import create_default_ml_service


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the Scikit-learn classifier once at startup."""
    ml_service = create_default_ml_service()
    ml_service.load()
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

    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health_router)
    app.include_router(triage_router)
    return app


app = create_app()
