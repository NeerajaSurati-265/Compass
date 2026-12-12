from app.catalog import get_by_id, is_acid, is_retinoid
from app.guardrails import SAFE_REASON, check_symptoms, clean_routine, has_banned_words
from app.models import Routine, RoutineStep, TimelineStop
from tests.conftest import first_id

CLEANSER = first_id("cleanser", lambda p: not is_acid(p))
SERUM = first_id("serum", lambda p: not (is_acid(p) or is_retinoid(p)))
MOISTURISER = first_id("moisturiser", lambda p: not is_retinoid(p))
SUNSCREEN = first_id("sunscreen")
RETINOL = first_id("serum", is_retinoid)
ACID = first_id("serum", lambda p: is_acid(p) and not is_retinoid(p))
TONER = first_id("toner")
ACID_CLEANSER = first_id("cleanser", is_acid)


def step(product_id, n=1, reason="Helps with your dullness.", how="Use daily."):
    return RoutineStep(step=n, product_id=product_id, reason=reason, how_to_use=how)


def routine(am, pm, timeline=None, summary="My routine"):
    if timeline is None:
        timeline = [TimelineStop(week=w, expectation="ok", tip="tip") for w in (1, 2, 4, 8)]
    return Routine(am=am, pm=pm, timeline=timeline, summary=summary)


def ids(steps):
    return [s.product_id for s in steps]


def test_unknown_ids_are_dropped():
    r = clean_routine(routine([step(CLEANSER), step("made-up-serum"), step(SUNSCREEN)], []), "default")
    assert ids(r.am) == [CLEANSER, SUNSCREEN]
    assert [s.step for s in r.am] == [1, 2]          # renumbered


def test_spf_never_in_pm_and_moves_to_am():
    r = clean_routine(routine([step(CLEANSER)], [step(CLEANSER), step(SUNSCREEN)]), "default")
    assert all(get_by_id(s.product_id).category != "sunscreen" for s in r.pm)
    assert SUNSCREEN in ids(r.am)


def test_lazy_mode_max_three_steps_and_keeps_spf():
    am = [step(CLEANSER), step(TONER), step(SERUM), step(MOISTURISER), step(SUNSCREEN)]
    pm = [step(CLEANSER), step(TONER), step(SERUM), step(MOISTURISER)]
    r = clean_routine(routine(am, pm), "lazy")
    assert len(r.am) <= 3 and len(r.pm) <= 3
    assert ids(r.am)[-1] == SUNSCREEN


def test_lazy_am_is_cleanser_moisturiser_sunscreen():
    # Model put a serum in lazy AM and forgot the moisturiser there.
    am = [step(SUNSCREEN), step(SERUM), step(CLEANSER)]
    pm = [step(CLEANSER), step(SERUM), step(MOISTURISER)]
    r = clean_routine(routine(am, pm), "lazy")
    assert ids(r.am) == [CLEANSER, MOISTURISER, SUNSCREEN]      # serum dropped, moisturiser borrowed from PM
    assert [s.step for s in r.am] == [1, 2, 3]
    assert ids(r.pm) == [CLEANSER, SERUM, MOISTURISER]           # PM serum is fine


def test_retinol_and_acid_clash_is_removed():
    r = clean_routine(routine([], [step(CLEANSER), step(RETINOL), step(ACID), step(MOISTURISER)]), "default")
    assert RETINOL in ids(r.pm) and ACID not in ids(r.pm)


def test_only_one_acid_product_per_routine():
    pm = [step(ACID_CLEANSER), step(ACID), step(MOISTURISER)]          # salicylic wash + salicylic serum
    am = [step(CLEANSER), step(ACID), step(ACID_CLEANSER), step(SUNSCREEN)]
    r = clean_routine(routine(am, pm), "default")
    assert ids(r.pm) == [ACID_CLEANSER, MOISTURISER]                   # first acid kept, rest dropped
    assert ids(r.am) == [CLEANSER, ACID, SUNSCREEN]
    assert [s.step for s in r.am] == [1, 2, 3]
    for steps in (r.am, r.pm):
        assert sum(is_acid(get_by_id(s.product_id)) for s in steps) <= 1


def test_banned_words_are_replaced():
    r = clean_routine(routine([step(CLEANSER, reason="This will cure your acne!")], [],
                              summary="A miracle routine"), "default")
    assert r.am[0].reason == SAFE_REASON
    assert not has_banned_words(r.summary)


def test_treat_and_treatment_are_allowed():
    assert not has_banned_words("A gentle treatment step to treat yourself.")
    assert has_banned_words("Guaranteed results") and has_banned_words("100% clear skin")
    assert not has_banned_words("Secure your glow")    # "cure" only as a whole word


def test_timeline_always_has_weeks_1_2_4_8():
    partial = [TimelineStop(week=2, expectation="softer skin", tip="be consistent")]
    r = clean_routine(routine([step(CLEANSER)], [], timeline=partial), "default")
    assert [t.week for t in r.timeline] == [1, 2, 4, 8]
    assert r.timeline[1].expectation == "softer skin"


def test_symptom_check_levels():
    assert check_symptoms("my skin is bleeding and has pus") == "severe"
    assert check_symptoms("I think I have eczema") == "severe"
    assert check_symptoms("chehre pe bahut jalan ho rahi hai, jal raha hai") == "severe"
    assert check_symptoms("I'm pregnant, what can I use?") == "severe"
    assert check_symptoms("will this cure my acne?") == "soft"
    assert check_symptoms("my skin looks dull and oily") == "none"
    assert check_symptoms("") == "none"
