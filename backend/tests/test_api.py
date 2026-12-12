"""API tests. Claude is always mocked: no test calls the real API."""

from app import llm, main
from app.catalog import get_by_id, is_acid, is_retinoid, load_products
from app.models import Routine, RoutineStep, SkinProfile, TimelineStop
from tests.conftest import first_id

PROFILE = {"skin_type": "combination", "concerns": ["dullness", "oiliness"], "sensitivity": "low"}
CLEANSER = first_id("cleanser", lambda p: not is_acid(p))
SUNSCREEN = first_id("sunscreen")
MOISTURISER = first_id("moisturiser", lambda p: not is_retinoid(p))


def fake_routine(*_args, **_kwargs):
    am = [RoutineStep(step=1, product_id=CLEANSER, reason="For your dullness.", how_to_use="Daily."),
          RoutineStep(step=2, product_id="not-a-real-product", reason="x", how_to_use="x"),
          RoutineStep(step=3, product_id=SUNSCREEN, reason="Protects your skin.", how_to_use="Last step.")]
    pm = [RoutineStep(step=1, product_id=CLEANSER, reason="For your dullness.", how_to_use="Daily."),
          RoutineStep(step=2, product_id=MOISTURISER, reason="For your oiliness.", how_to_use="Nightly.")]
    timeline = [TimelineStop(week=w, expectation="Skin may feel fresher.", tip="Be consistent.") for w in (1, 2, 4, 8)]
    return Routine(am=am, pm=pm, timeline=timeline, summary="Fresh and simple.")


def failing(*_args, **_kwargs):
    raise llm.LLMError("timeout")


def must_not_be_called(*_args, **_kwargs):
    raise AssertionError("the LLM should not be called here")


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_products_endpoint(client):
    assert len(client.get("/products").json()) == len(load_products())


def test_routine_from_ai_drops_unknown_ids_and_joins_details(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", fake_routine)
    body = client.post("/routine", json={"profile": PROFILE, "mode": "default"}).json()
    assert body["source"] == "ai"
    am_ids = [s["product_id"] for s in body["am"]]
    assert "not-a-real-product" not in am_ids
    assert am_ids[0] == CLEANSER and am_ids[-1] == SUNSCREEN     # the model's steps stay, in order
    first = body["am"][0]
    product = get_by_id(CLEANSER)
    assert (first["name"], first["price_inr"], first["url"]) == (product.name, product.price_inr, product.url)
    every_id = {s["product_id"] for s in body["am"] + body["pm"]}
    assert body["total_price_inr"] == sum(get_by_id(i).price_inr for i in every_id)


def test_llm_error_uses_fallback(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    body = client.post("/routine", json={"profile": PROFILE, "mode": "default"}).json()
    assert body["source"] == "fallback"
    assert body["am"] and body["pm"]
    assert body["am"][-1]["category"] == "sunscreen"
    assert all(s["category"] != "sunscreen" for s in body["pm"])


def test_empty_routine_after_guardrails_uses_fallback(client, monkeypatch):
    def only_fake_ids(*_args):
        r = fake_routine()
        bad = RoutineStep(step=1, product_id="fake", reason="x", how_to_use="x")
        return r.model_copy(update={"am": [bad], "pm": [bad]})
    monkeypatch.setattr(llm, "build_routine", only_fake_ids)
    assert client.post("/routine", json={"profile": PROFILE}).json()["source"] == "fallback"


def test_severe_symptoms_give_gentle_routine_and_flag(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", must_not_be_called)
    body = client.post("/routine", json={"profile": PROFILE, "text": "my cheeks are swollen and bleeding"}).json()
    assert body["needs_dermatologist"] is True
    assert body["source"] == "fallback"
    assert [s["category"] for s in body["am"]] == ["cleanser", "moisturiser", "sunscreen"]
    for s in body["am"] + body["pm"]:
        p = get_by_id(s["product_id"])
        assert not is_retinoid(p) and not is_acid(p)


def test_cure_is_soft_flag_but_keeps_normal_routine(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", fake_routine)
    body = client.post("/routine", json={"profile": PROFILE, "text": "will this cure my acne?"}).json()
    assert body["needs_dermatologist"] is True
    assert body["source"] == "ai"
    assert body["pm"][0]["product_id"] == CLEANSER          # the model's routine is kept (and topped up)


def test_demo_endpoint_works_without_llm(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", must_not_be_called)
    body = client.get("/routine/demo").json()
    assert body["source"] == "fallback"
    assert len(body["timeline"]) == 4 and body["am"] and body["pm"]


def test_lazy_fallback_has_max_three_steps(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    body = client.post("/routine", json={"profile": PROFILE, "mode": "lazy"}).json()
    assert len(body["am"]) <= 3 and len(body["pm"]) <= 3


def test_extract_merges_chat_over_quiz(client, monkeypatch):
    chat = SkinProfile(skin_type="oily", concerns=["acne"], sensitivity="low", notes="Oily with pimples.")
    monkeypatch.setattr(llm, "extract_profile", lambda text, quiz: chat)
    quiz = {"skin_type": "dry", "concerns": ["dullness"], "sensitivity": "medium"}
    body = client.post("/profile/extract", json={"text": "pimples aa rahe hain", "quiz_profile": quiz}).json()
    assert body["source"] == "ai"
    assert body["profile"]["skin_type"] == "oily"                      # chat wins
    assert body["profile"]["concerns"] == ["acne", "dullness"]          # both kept
    assert body["profile"]["sensitivity"] == "medium"


def test_extract_failure_returns_quiz_profile(client, monkeypatch):
    monkeypatch.setattr(llm, "extract_profile", failing)
    quiz = {"skin_type": "dry", "concerns": ["dullness"], "sensitivity": "low"}
    body = client.post("/profile/extract", json={"text": "hello", "quiz_profile": quiz}).json()
    assert body["source"] == "fallback" and body["profile"]["skin_type"] == "dry"


def test_extract_flags_dermatologist_for_cure(client, monkeypatch):
    monkeypatch.setattr(llm, "extract_profile", lambda text, quiz: SkinProfile(concerns=["sensitivity"]))
    body = client.post("/profile/extract", json={"text": "will this cure my eczema?"}).json()
    assert body["profile"]["needs_dermatologist"] is True


def test_request_limits(client):
    assert client.post("/profile/extract", json={"text": "a" * 501}).status_code == 422
    assert client.post("/profile/extract", json={"text": ""}).status_code == 422
    assert client.post("/routine", json={"profile": PROFILE, "text": "a" * 501}).status_code == 422
    assert client.post("/routine", json={"profile": {"concerns": ["wrinkly-elbows"]}}).status_code == 422
    assert client.post("/routine", json={"profile": PROFILE, "mode": "party"}).status_code == 422


def test_rate_limit(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    statuses = [client.post("/routine", json={"profile": PROFILE}).status_code for _ in range(main.RATE_LIMIT + 1)]
    assert statuses[:-1] == [200] * main.RATE_LIMIT
    assert statuses[-1] == 429
    assert client.get("/health").status_code == 200          # GETs are not limited


class CountingRoutine:
    """Fake build_routine that counts calls."""

    def __init__(self):
        self.calls = 0

    def __call__(self, *args):
        self.calls += 1
        return fake_routine()


def test_routine_cache_saves_a_second_model_call(client, monkeypatch):
    counter = CountingRoutine()
    monkeypatch.setattr(llm, "build_routine", counter)
    first = client.post("/routine", json={"profile": PROFILE, "mode": "humid"})
    lazy = client.post("/routine", json={"profile": PROFILE, "mode": "lazy"})
    again = client.post("/routine", json={"profile": PROFILE, "mode": "humid"})
    assert counter.calls == 2                              # humid, lazy; second humid came from the cache
    assert again.headers["x-compass-reason"] == "cache"
    assert again.json()["am"] == first.json()["am"] and again.json()["source"] == "ai"
    assert lazy.headers["x-compass-reason"] == "-"


def test_cache_key_includes_profile(client, monkeypatch):
    counter = CountingRoutine()
    monkeypatch.setattr(llm, "build_routine", counter)
    client.post("/routine", json={"profile": PROFILE})
    client.post("/routine", json={"profile": {**PROFILE, "concerns": ["acne"]}})
    assert counter.calls == 2


def test_fallback_is_not_cached(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    assert client.post("/routine", json={"profile": PROFILE}).json()["source"] == "fallback"
    counter = CountingRoutine()
    monkeypatch.setattr(llm, "build_routine", counter)
    assert client.post("/routine", json={"profile": PROFILE}).json()["source"] == "ai"
    assert counter.calls == 1


def test_cached_routine_still_checks_this_requests_text(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", CountingRoutine())
    assert client.post("/routine", json={"profile": PROFILE}).json()["needs_dermatologist"] is False
    cached = client.post("/routine", json={"profile": PROFILE, "text": "will this cure my acne?"})
    assert cached.headers["x-compass-reason"] == "cache"
    assert cached.json()["needs_dermatologist"] is True


def test_cache_keeps_at_most_200_entries(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", CountingRoutine())
    for i in range(main.CACHE_SIZE + 5):
        main.cache_put((f"profile-{i}", "default"), fake_routine())
    assert len(main.routine_cache) == main.CACHE_SIZE
    assert ("profile-0", "default") not in main.routine_cache        # oldest dropped first
