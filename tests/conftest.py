"""Shared pytest fixtures for Fixora backend and integration tests."""

from __future__ import annotations

import pytest

from backend.main import create_app
from backend.services.ml_service import create_default_ml_service


@pytest.fixture(scope="session")
def anyio_backend() -> str:
    return "asyncio"


@pytest.fixture(scope="session")
def ml_service():
    service = create_default_ml_service()
    service.load()
    return service


@pytest.fixture()
def app(ml_service):
    application = create_app()
    application.state.ml_service = ml_service
    return application
