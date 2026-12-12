"""Budget tiers: the budget shapes the routine (Essentials / Standard / Complete), never with padding."""

import pytest

from app import llm
from app.catalog import get_by_id, is_acid, is_retinoid
from app.fallback import fallback_routine
from app.models import Routine, RoutineStep, SkinProfile, TimelineStop
from app.tiers import pick_tier
from tests.conftest import first_id

BASE = {"skin_type": "combination", "concerns": ["dullness", "oiliness"], "sensitivity": "low"}
CORE = {"cleanser", "moisturiser", "sunscreen"}


def failing(*_args, **_kwargs):
    raise llm.LLMError("timeout")


def post(client, budget=None, mode="default", profile=BASE, **extra):
    return client.post("/routine", json={"profile": {**profile, "budget_inr": budget}, "mode": mode, **extra}).json()


def cats(steps):
    return [s["category"] for s in steps]


def serums(steps):
    return [s["product_id"] for s in steps if s["category"] == "serum"]


def assert_no_clash(steps):
    products = [get_by_id(s["product_id"]) for s in steps]
    assert sum(is_acid(p) for p in products) <= 1
    assert sum(is_retinoid(p) for p in products) <= 1
    assert not (any(is_acid(p) for p in products) and any(is_retinoid(p) for p in products))


@pytest.fixture
def fallback_only(monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)


# ---------------------------------------------------------------- tier picking

@pytest.mark.parametrize("budget, tier", [(800, "essentials"), (1000, "essentials"), (1001, "standard"),
                                          (2000, "standard"), (2001, "complete"), (None, "complete")])
def test_tier_from_budget(budget, tier):
    assert pick_tier(SkinProfile(**BASE, budget_inr=budget), "default") == tier


def test_lazy_travel_and_high_sensitivity_cap_at_essentials():
    rich = SkinProfile(**BASE, budget_inr=5000)
    assert pick_tier(rich, "lazy") == pick_tier(rich, "travel") == "essentials"
    assert pick_tier(rich.model_copy(update={"sensitivity": "high"}), "default") == "essentials"


# ---------------------------------------------------------------- the three tiers

def test_800_is_essentials(client, fallback_only):
    body = post(client, 800)
    assert body["tier"] == "essentials" and body["within_budget"] is True
    assert CORE <= set(cats(body["am"]))
    assert set(cats(body["am"] + body["pm"])) <= CORE | {"serum"}
    assert len(set(serums(body["am"] + body["pm"]))) <= 1


def test_1500_is_standard_with_two_different_serums(client, fallback_only):
    body = post(client, 1500)
    assert body["tier"] == "standard" and body["within_budget"] is True
    am, pm = serums(body["am"]), serums(body["pm"])
    assert len(am) == 1 and len(pm) == 1 and am != pm
    assert "toner" not in cats(body["am"] + body["pm"])


def test_3000_is_complete_with_more_steps_and_higher_total(client, fallback_only):
    standard, complete = post(client, 1500), post(client, 3000)
    assert complete["tier"] == "complete" and complete["within_budget"] is True
    assert complete["total_price_inr"] > standard["total_price_inr"]
    assert len(complete["am"]) + len(complete["pm"]) > len(standard["am"]) + len(standard["pm"])
    assert "toner" in cats(complete["am"])
    masks = [s for s in complete["pm"] if s["category"] == "mask"]
    assert masks and all(s["optional"] for s in masks)
    assert not any(s["optional"] for s in complete["am"] + complete["pm"] if s["category"] != "mask")
    assert serums(complete["am"]) != serums(complete["pm"])


def test_no_budget_is_complete(client, fallback_only):
    assert post(client, None)["tier"] == "complete"


def test_eye_step_only_for_dark_circles_or_fine_lines(client, fallback_only):
    assert "eye" not in cats(post(client, 3000)["am"])                        # dullness + oiliness
    eyes = post(client, 3000, profile={**BASE, "skin_type": "dry", "concerns": ["dark_circles", "dryness"]})
    assert "eye" in cats(eyes["am"])


def test_added_steps_always_match_a_concern(client, fallback_only):
    for budget in (800, 1500, 3000, None):
        body = post(client, budget)
        for s in body["am"] + body["pm"]:
            if s["category"] not in CORE:
                assert set(get_by_id(s["product_id"]).concerns) & set(BASE["concerns"]), s["product_id"]


def test_nothing_relevant_left_means_dont_spend_more(client, fallback_only):
    body = post(client, 3000, profile={"skin_type": "oily", "concerns": ["acne"], "sensitivity": "low"})
    assert body["total_price_inr"] < 0.6 * 3000
    assert "don't need to spend more" in body["tier_note"]


def test_clash_rules_hold_in_every_tier(client, fallback_only):
    for profile in (BASE, {"skin_type": "oily", "concerns": ["acne", "fine_lines"], "sensitivity": "low"}):
        for budget in (800, 1500, 3000):
            body = post(client, budget, profile=profile)
            assert_no_clash(body["am"])
            assert_no_clash(body["pm"])


# ---------------------------------------------------------------- overrides

def test_lazy_still_three_steps_on_a_big_budget(client, fallback_only):
    body = post(client, 3000, mode="lazy")
    assert body["tier"] == "essentials" and body["tier_note"] == "Lazy day: 3 steps max."
    assert cats(body["am"]) == ["cleanser", "moisturiser", "sunscreen"]
    assert len(body["pm"]) <= 3


def test_high_sensitivity_stays_essentials_and_gentle(client, fallback_only):
    body = post(client, 3000, profile={**BASE, "sensitivity": "high"})
    assert body["tier"] == "essentials"
    for s in body["am"] + body["pm"]:
        p = get_by_id(s["product_id"])
        assert not (is_acid(p) or is_retinoid(p))


def test_severe_symptoms_are_gentle_and_not_shaped(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    body = post(client, 3000, text="my skin is bleeding")
    assert body["tier"] == "gentle"
    assert cats(body["am"]) == ["cleanser", "moisturiser", "sunscreen"]


# ---------------------------------------------------------------- AI routines are shaped too

def test_fallback_builds_the_same_tier():
    for budget, tier_serums in ((800, 1), (1500, 2)):
        routine = fallback_routine(SkinProfile(**BASE, budget_inr=budget))
        ids = {s.product_id for s in routine.am + routine.pm if get_by_id(s.product_id).category == "serum"}
        assert len(ids) <= tier_serums


def test_short_ai_routine_is_topped_up_to_the_tier(client, monkeypatch):
    cleanser = first_id("cleanser", lambda p: not is_acid(p))
    sunscreen = first_id("sunscreen")

    def too_short(*_args, **_kwargs):
        step = lambda i, pid: RoutineStep(step=i, product_id=pid, reason="For your dullness.", how_to_use="Daily.")
        timeline = [TimelineStop(week=w, expectation="Skin may feel fresher.", tip="Be consistent.") for w in (1, 2, 4, 8)]
        return Routine(am=[step(1, cleanser), step(2, sunscreen)], pm=[step(1, cleanser)],
                       timeline=timeline, summary="Fresh and simple.")

    monkeypatch.setattr(llm, "build_routine", too_short)
    body = post(client, 1500)
    assert body["source"] == "ai" and body["tier"] == "standard"
    assert cats(body["am"]) == ["cleanser", "serum", "moisturiser", "sunscreen"]
    assert cats(body["pm"]) == ["cleanser", "serum", "moisturiser"]
    assert body["total_price_inr"] <= 1500


def test_ai_gets_told_the_tier(client, monkeypatch):
    seen = {}
    monkeypatch.setattr(llm, "build_routine", lambda *a, **k: seen.update(tier=a[3] if len(a) > 3 else k.get("tier"))
                        or failing())
    post(client, 1500)
    assert seen["tier"] == "standard"
