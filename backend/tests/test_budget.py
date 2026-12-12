"""Budget tests: how much the shopper wants to spend on the routine (one-time cost, unique products).

The cheapest core set in the catalog (cleanser + moisturiser + sunscreen) costs ₹773,
so ₹500 can never fit: Compass keeps the core steps and says so.
"""

from app import llm, main
from app.budget import fit_budget, unique_total
from app.catalog import get_by_id, load_products, prefilter
from app.fallback import fallback_routine
from app.models import Routine, RoutineStep, SkinProfile, TimelineStop

BASE = {"skin_type": "combination", "concerns": ["dullness", "oiliness"], "sensitivity": "low"}
CORE = {"cleanser", "moisturiser", "sunscreen"}


def cheapest(category: str) -> int:
    return min(p.price_inr for p in load_products() if p.category == category)


CHEAPEST_CORE = sum(cheapest(c) for c in CORE)


def categories(body) -> set[str]:
    return {s["category"] for s in body["am"] + body["pm"]}


def unique_sum(body) -> int:
    return sum({s["product_id"]: s["price_inr"] for s in body["am"] + body["pm"]}.values())


def failing(*_args, **_kwargs):
    raise llm.LLMError("timeout")


def pricey_routine(*_args, **_kwargs):
    """An AI answer that ignores the budget: the most expensive product in every slot."""
    def priciest(category, time):
        return max((p for p in load_products() if p.category == category and time in p.time_of_day),
                   key=lambda p: p.price_inr)
    am_ids = [priciest(c, "am").id for c in ("cleanser", "toner", "serum", "moisturiser", "sunscreen")]
    pm_ids = [priciest(c, "pm").id for c in ("cleanser", "serum", "eye", "moisturiser")]
    to_steps = lambda ids: [RoutineStep(step=i, product_id=pid, reason="For your dullness.", how_to_use="Daily.")
                            for i, pid in enumerate(ids, start=1)]
    timeline = [TimelineStop(week=w, expectation="Skin may feel fresher.", tip="Be consistent.") for w in (1, 2, 4, 8)]
    return Routine(am=to_steps(am_ids), pm=to_steps(pm_ids), timeline=timeline, summary="Fresh and simple.")


# ---------------------------------------------------------------- the four budget cases

def test_tight_budget_fits_with_core_steps(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", pricey_routine)
    body = client.post("/routine", json={"profile": {**BASE, "budget_inr": 900}, "mode": "default"}).json()
    assert body["budget_inr"] == 900
    assert body["within_budget"] is True
    assert body["total_price_inr"] == unique_sum(body) <= 900
    assert CORE <= categories(body)


def test_normal_budget_fits(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", pricey_routine)
    body = client.post("/routine", json={"profile": {**BASE, "budget_inr": 1500}, "mode": "default"}).json()
    assert body["within_budget"] is True
    assert body["total_price_inr"] <= 1500
    assert body["source"] == "ai"


def test_no_budget_swaps_nothing(client, monkeypatch):
    """No budget = Complete tier: nothing is swapped for price. The morning is kept as the model built it
    (PM may gain a night cream or a weekly mask, or lose an eye step the shopper's concerns don't need)."""
    monkeypatch.setattr(llm, "build_routine", pricey_routine)
    body = client.post("/routine", json={"profile": BASE, "mode": "default"}).json()
    assert body["budget_inr"] is None and body["within_budget"] is None
    assert [s["product_id"] for s in body["am"]] == [s.product_id for s in pricey_routine().am]


def test_impossible_budget_keeps_cheapest_core_and_says_so(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", pricey_routine)
    body = client.post("/routine", json={"profile": {**BASE, "budget_inr": 500}, "mode": "default"}).json()
    assert body["within_budget"] is False
    assert CORE <= categories(body)                      # never drops cleanser, moisturiser or SPF
    assert body["total_price_inr"] <= CHEAPEST_CORE + 150   # close to the leanest possible set
    assert "₹500" in body["summary"]


# ---------------------------------------------------------------- fallback, prefilter, model

def test_fallback_respects_budget(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    body = client.post("/routine", json={"profile": {**BASE, "budget_inr": 1000}, "mode": "default"}).json()
    assert body["source"] == "fallback"
    assert body["within_budget"] is True and body["total_price_inr"] <= 1000


def test_fallback_routine_function_fits_budget():
    profile = SkinProfile(**BASE, budget_inr=900)
    assert unique_total(fallback_routine(profile)) <= 900


def test_prefilter_drops_products_above_budget():
    profile = SkinProfile(**BASE, budget_inr=400)
    assert all(p.price_inr <= 400 for p in prefilter(profile))


def test_budget_is_clamped_not_rejected():
    assert SkinProfile(budget_inr=100).budget_inr == 300
    assert SkinProfile(budget_inr=50_000).budget_inr == 10_000
    assert SkinProfile(budget_inr=1499.6).budget_inr == 1500
    assert SkinProfile().budget_inr is None


def test_fit_budget_reuses_cleanser_and_moisturiser():
    profile = SkinProfile(**BASE, budget_inr=1200)
    fitted = fit_budget(pricey_routine(), profile)
    cleansers = {s.product_id for s in fitted.am + fitted.pm if get_by_id(s.product_id).category == "cleanser"}
    assert len(cleansers) == 1
    assert unique_total(fitted) <= 1200


def test_budget_steps_are_renumbered_without_duplicates():
    fitted = fit_budget(pricey_routine(), SkinProfile(**BASE, budget_inr=900))
    for steps in (fitted.am, fitted.pm):
        assert [s.step for s in steps] == list(range(1, len(steps) + 1))
        assert len({s.product_id for s in steps}) == len(steps)


# ---------------------------------------------------------------- cache and merge

def test_cache_key_includes_budget(client, monkeypatch):
    calls = []
    monkeypatch.setattr(llm, "build_routine", lambda *a, **k: calls.append(1) or pricey_routine())
    for budget in (900, 1500, 900):
        client.post("/routine", json={"profile": {**BASE, "budget_inr": budget}, "mode": "default"})
    assert len(calls) == 2   # 900 and 1500 are different keys; the second 900 is a cache hit


def test_merge_chat_budget_wins_else_quiz_budget():
    quiz = SkinProfile(concerns=["acne"], budget_inr=1500)
    assert main.merge_profiles(quiz, SkinProfile(budget_inr=800)).budget_inr == 800
    assert main.merge_profiles(quiz, SkinProfile()).budget_inr == 1500


def test_severe_symptoms_report_budget_honestly(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    body = client.post("/routine", json={"profile": {**BASE, "budget_inr": 300},
                                          "mode": "default", "text": "my skin is bleeding"}).json()
    assert body["needs_dermatologist"] is True
    assert body["budget_inr"] == 300 and body["within_budget"] is False


def test_800_preset_fits_unless_sensitivity_is_high(client, monkeypatch):
    """₹800 is the lowest frontend preset; the cheapest clash-free core set is ₹773."""
    monkeypatch.setattr(llm, "build_routine", pricey_routine)
    body = client.post("/routine", json={"profile": {**BASE, "budget_inr": 800}, "mode": "default"}).json()
    assert body["within_budget"] is True and body["total_price_inr"] <= 800
    # High sensitivity rules out the cheapest (salicylic acid) cleanser, so it honestly reports over budget.
    sensitive = {**BASE, "sensitivity": "high", "budget_inr": 800}
    body = client.post("/routine", json={"profile": sensitive, "mode": "default"}).json()
    assert CORE <= categories(body) and body["within_budget"] is False
