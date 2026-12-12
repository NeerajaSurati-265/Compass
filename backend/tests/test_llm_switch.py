"""The LLM_PROVIDER switch, with fake Gemini and Claude clients (no network)."""

import json
import logging
from types import SimpleNamespace

import anthropic
import httpx
import httpx2
import pytest
from google.genai._interactions import RateLimitError as GeminiRateLimitError

from app import llm, llm_claude, llm_gemini
from app.catalog import load_products, prefilter
from app.models import SkinProfile

PROFILE = SkinProfile(skin_type="combination", concerns=["dullness"])
CANDIDATES = prefilter(PROFILE)
CLEANSER = next(p.id for p in CANDIDATES if p.category == "cleanser")
SUNSCREEN = next(p.id for p in CANDIDATES if p.category == "sunscreen")

# The real (uncached) client factory, saved before conftest swaps get_client for a network block.
REAL_GEMINI_CLIENT = llm_gemini.get_client.__wrapped__

ROUTINE_JSON = {
    "am": [{"step": 1, "product_id": CLEANSER, "reason": "For your dullness.", "how_to_use": "Daily."},
           {"step": 2, "product_id": SUNSCREEN, "reason": "Protects your glow.", "how_to_use": "Last step."}],
    "pm": [{"step": 1, "product_id": CLEANSER, "reason": "For your dullness.", "how_to_use": "Nightly."}],
    "timeline": [{"week": w, "expectation": "Skin may feel fresher.", "tip": "Be consistent."} for w in (1, 2, 4, 8)],
    "summary": "Fresh and simple.",
}
PROFILE_JSON = {"skin_type": "oily", "concerns": ["acne"], "sensitivity": "low", "notes": "Oily with pimples."}


# ---- fake clients

class FakeGemini:
    """Stands in for genai.Client: records the call and returns canned JSON (or raises)."""

    def __init__(self, answer=None, error=None):
        self.calls, self.answer, self.error = [], answer, error
        self.interactions = self

    def create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        return SimpleNamespace(output_text=self.answer)


class FakeClaude:
    """Stands in for anthropic.Anthropic: returns one tool_use block (or raises)."""

    def __init__(self, tool_name=None, tool_input=None, error=None):
        self.calls, self.tool_name, self.tool_input, self.error = [], tool_name, tool_input, error
        self.messages = self

    def create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        content = [SimpleNamespace(type="tool_use", name=self.tool_name, input=self.tool_input)] if self.tool_name else []
        return SimpleNamespace(stop_reason="tool_use" if self.tool_name else "end_turn", content=content)


def gemini_429():
    return GeminiRateLimitError("RESOURCE_EXHAUSTED: quota exceeded", body=None,
                                response=httpx.Response(429, request=httpx.Request("POST", "https://example")))


def claude_429():
    return anthropic.RateLimitError("rate limited", body=None,
                                    response=httpx2.Response(429, request=httpx2.Request("POST", "https://example")))


# ---- the switch

def test_default_provider_is_gemini(monkeypatch):
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    assert llm.provider() is llm_gemini


def test_claude_provider(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "Claude")
    assert llm.provider() is llm_claude


def test_unknown_provider_falls_back(client, monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "gpt")
    r = client.post("/routine", json={"profile": PROFILE.model_dump()})
    assert r.json()["source"] == "fallback"
    assert r.headers["x-compass-reason"] == "error"


def test_switch_routes_to_chosen_provider(monkeypatch):
    gemini = FakeGemini(answer=json.dumps(ROUTINE_JSON))
    claude = FakeClaude("build_routine", ROUTINE_JSON)
    monkeypatch.setattr(llm_gemini, "get_client", lambda: gemini)
    monkeypatch.setattr(llm_claude, "get_client", lambda: claude)

    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    llm.build_routine(PROFILE, "default", CANDIDATES)
    assert len(gemini.calls) == 1 and len(claude.calls) == 0

    monkeypatch.setenv("LLM_PROVIDER", "claude")
    llm.build_routine(PROFILE, "default", CANDIDATES)
    assert len(gemini.calls) == 1 and len(claude.calls) == 1


def test_both_providers_get_the_same_prompt(monkeypatch):
    gemini = FakeGemini(answer=json.dumps(ROUTINE_JSON))
    claude = FakeClaude("build_routine", ROUTINE_JSON)
    monkeypatch.setattr(llm_gemini, "get_client", lambda: gemini)
    monkeypatch.setattr(llm_claude, "get_client", lambda: claude)
    llm_gemini.build_routine(PROFILE, "humid", CANDIDATES)
    llm_claude.build_routine(PROFILE, "humid", CANDIDATES)
    assert gemini.calls[0]["system_instruction"] == claude.calls[0]["system"]
    assert gemini.calls[0]["input"] == claude.calls[0]["messages"][0]["content"]


# ---- Gemini

def test_gemini_routine_parses_and_is_grounded(monkeypatch):
    fake = FakeGemini(answer=json.dumps(ROUTINE_JSON))
    monkeypatch.setattr(llm_gemini, "get_client", lambda: fake)
    routine = llm_gemini.build_routine(PROFILE, "default", CANDIDATES)
    assert [s.product_id for s in routine.am] == [CLEANSER, SUNSCREEN]
    call = fake.calls[0]
    schema = call["response_format"]["schema"]
    assert schema["$defs"]["RoutineStep"]["properties"]["product_id"]["enum"] == [p.id for p in CANDIDATES]
    assert call["store"] is False


def test_gemini_profile_parses_and_schema_has_no_flag(monkeypatch):
    fake = FakeGemini(answer=json.dumps(PROFILE_JSON))
    monkeypatch.setattr(llm_gemini, "get_client", lambda: fake)
    profile = llm_gemini.extract_profile("pimples aa rahe hain", None)
    assert profile.skin_type == "oily" and profile.concerns == ["acne"]
    assert "needs_dermatologist" not in fake.calls[0]["response_format"]["schema"]["properties"]
    assert "<user_text>\npimples aa rahe hain\n</user_text>" in fake.calls[0]["input"]


def test_gemini_bad_json_is_invalid(monkeypatch):
    monkeypatch.setattr(llm_gemini, "get_client", lambda: FakeGemini(answer='{"am": "oops"}'))
    with pytest.raises(llm.LLMError) as caught:
        llm_gemini.build_routine(PROFILE, "default", CANDIDATES)
    assert caught.value.reason == "invalid"


def test_gemini_quota_is_reason_quota(monkeypatch):
    fake = FakeGemini(error=gemini_429())
    monkeypatch.setattr(llm_gemini, "get_client", lambda: fake)
    with pytest.raises(llm.LLMError) as caught:
        llm_gemini.extract_profile("dull skin", None)
    assert caught.value.reason == "quota"
    assert len(fake.calls) == 1                       # asked once, no retry in our code


def test_gemini_quota_goes_to_fallback_and_is_logged(client, monkeypatch, caplog):
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    fake = FakeGemini(error=gemini_429())
    monkeypatch.setattr(llm_gemini, "get_client", lambda: fake)
    with caplog.at_level(logging.INFO, logger="compass"):
        r = client.post("/routine", json={"profile": PROFILE.model_dump()})
    assert r.status_code == 200 and r.json()["source"] == "fallback"
    assert len(fake.calls) == 1
    assert any("source=fallback reason=quota" in m for m in caplog.messages)


def test_gemini_client_has_no_retries_and_20s_timeout(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    options = REAL_GEMINI_CLIENT()._api_client._http_options    # builds a client; makes no request
    assert options.retry_options.attempts == 1
    assert options.timeout == 20_000


def test_gemini_missing_key_is_llm_error(monkeypatch):
    monkeypatch.setattr(llm_gemini, "get_client", REAL_GEMINI_CLIENT)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    with pytest.raises(llm.LLMError):
        llm_gemini.extract_profile("dull skin", None)


# ---- Claude (path unchanged, now also mocked here)

def test_claude_routine_parses(monkeypatch):
    fake = FakeClaude("build_routine", ROUTINE_JSON)
    monkeypatch.setattr(llm_claude, "get_client", lambda: fake)
    routine = llm_claude.build_routine(PROFILE, "default", CANDIDATES)
    assert routine.summary == "Fresh and simple."
    assert fake.calls[0]["tool_choice"] == {"type": "auto"}


def test_claude_no_tool_call_is_invalid(monkeypatch):
    monkeypatch.setattr(llm_claude, "get_client", lambda: FakeClaude())
    with pytest.raises(llm.LLMError) as caught:
        llm_claude.build_routine(PROFILE, "default", CANDIDATES)
    assert caught.value.reason == "invalid"


def test_claude_quota_is_reason_quota(monkeypatch):
    monkeypatch.setattr(llm_claude, "get_client", lambda: FakeClaude(error=claude_429()))
    with pytest.raises(llm.LLMError) as caught:
        llm_claude.extract_profile("dull skin", None)
    assert caught.value.reason == "quota"


def test_products_loaded():
    assert load_products()
