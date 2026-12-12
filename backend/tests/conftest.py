import pytest
from fastapi.testclient import TestClient

from app import llm_claude, llm_gemini, main
from app.catalog import load_products


def no_network():
    raise AssertionError("tests must not call a real model API")


@pytest.fixture(autouse=True)
def block_real_model_calls(monkeypatch):
    """backend/.env may hold a real key: make sure no test can reach Google or Anthropic."""
    monkeypatch.setattr(llm_gemini, "get_client", no_network)
    monkeypatch.setattr(llm_claude, "get_client", no_network)


@pytest.fixture(autouse=True)
def reset_rate_limit_and_cache():
    main.recent_requests.clear()
    main.routine_cache.clear()
    yield
    main.recent_requests.clear()
    main.routine_cache.clear()


@pytest.fixture
def client():
    return TestClient(main.app)


def first_id(category, test=lambda p: True):
    """Id of the first real product in a category (optionally matching a test)."""
    return next(p.id for p in load_products() if p.category == category and test(p))
