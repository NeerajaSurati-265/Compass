"""'Try something new': one real new launch, picked in code, never clashing or duplicating."""

from app import llm
from app.catalog import get_by_id, is_acid, is_retinoid, load_products
from app.models import Routine, RoutineStep, SkinProfile, TimelineStop
from app.new_launch import pick_new_launch

BASE = {"skin_type": "combination", "concerns": ["dullness", "oiliness"], "sensitivity": "low"}
NEW_IDS = {"korean-aloe-kojic-acid-oil-free-brightening-moisturizer", "3-aha-bha-pha-detan-gel-face-wash",
           "vitamin-c-gel-face-wash", "24k-gold-serum", "24k-gold-facial-mask"}
TIMELINE = [TimelineStop(week=w, expectation="Skin may feel fresher.", tip="Be consistent.") for w in (1, 2, 4, 8)]


def failing(*_args, **_kwargs):
    raise llm.LLMError("timeout")


def routine_of(am_ids, pm_ids=()):
    steps = lambda ids: [RoutineStep(step=i, product_id=pid, reason="x", how_to_use="x") for i, pid in enumerate(ids, 1)]
    return Routine(am=steps(am_ids), pm=steps(pm_ids), timeline=TIMELINE, summary="x")


def test_only_tagged_products_are_new():
    assert {p.id for p in load_products() if p.is_new} == NEW_IDS


def test_never_duplicates_a_routine_product(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    for budget in (800, 1500, 3000, None):
        body = client.post("/routine", json={"profile": {**BASE, "budget_inr": budget}}).json()
        pick = body["new_launch"]
        assert pick is not None and pick["id"] in NEW_IDS
        assert pick["id"] not in {s["product_id"] for s in body["am"] + body["pm"]}
        assert "dullness" in pick["reason"] or "oiliness" in pick["reason"]


def test_not_counted_in_the_total(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    body = client.post("/routine", json={"profile": {**BASE, "budget_inr": 1500}}).json()
    ids = {s["product_id"] for s in body["am"] + body["pm"]}
    assert body["total_price_inr"] == sum(get_by_id(i).price_inr for i in ids)


def test_acid_new_launch_skipped_when_the_routine_has_an_acid():
    acid_new = get_by_id("3-aha-bha-pha-detan-gel-face-wash")
    assert is_acid(acid_new)
    acid_serum = next(p for p in load_products() if p.category == "serum" and is_acid(p))
    profile = SkinProfile(skin_type="oily", concerns=["acne", "uneven_texture"])
    assert pick_new_launch(routine_of([]), profile, "default").id == acid_new.id      # best match on its own
    pick = pick_new_launch(routine_of([], [acid_serum.id]), profile, "default")    # the routine has an acid
    assert pick is None or not (is_acid(get_by_id(pick.id)) or is_retinoid(get_by_id(pick.id)))


def test_retinoid_routine_blocks_acid_new_launch():
    retinoid = next(p for p in load_products() if is_retinoid(p) and "pm" in p.time_of_day)
    profile = SkinProfile(skin_type="oily", concerns=["acne", "uneven_texture"])
    pick = pick_new_launch(routine_of([], [retinoid.id]), profile, "default")
    assert pick is None or not is_acid(get_by_id(pick.id))


def test_null_when_nothing_relevant():
    # Only dark circles: no new launch covers it.
    assert pick_new_launch(routine_of([]), SkinProfile(skin_type="dry", concerns=["dark_circles"]), "default") is None


def test_null_on_lazy_days_and_severe_symptoms(client, monkeypatch):
    monkeypatch.setattr(llm, "build_routine", failing)
    lazy = client.post("/routine", json={"profile": BASE, "mode": "lazy"}).json()
    severe = client.post("/routine", json={"profile": BASE, "text": "it is bleeding"}).json()
    assert lazy["new_launch"] is None and severe["new_launch"] is None


def test_high_sensitivity_gets_no_strong_actives():
    profile = SkinProfile(skin_type="combination", concerns=["acne", "dullness"], sensitivity="high")
    pick = pick_new_launch(routine_of([]), profile, "default")
    assert pick is not None and not is_acid(get_by_id(pick.id)) and not is_retinoid(get_by_id(pick.id))
