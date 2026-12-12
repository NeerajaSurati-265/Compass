"""Rule-based routine: used when the LLM fails, for severe cases, and for the guided-tour demo.

No AI here, just simple rules, so the demo never breaks.
"""

from app.budget import fit_budget
from app.catalog import best_in_category, fits_skin_type, is_acid, is_retinoid, load_products, prefilter
from app.models import Mode, Routine, RoutineStep, SkinProfile, TimelineStop

FALLBACK_TIMELINE = [
    TimelineStop(week=1, expectation="Your skin is getting used to the new routine. Small changes in how it feels are normal.",
                 tip="Patch-test each new product on your jaw or inner arm first."),
    TimelineStop(week=2, expectation="Skin may start to feel softer and more comfortable after washing.",
                 tip="Stay consistent: same steps, morning and night."),
    TimelineStop(week=4, expectation="Some people notice a slightly more even, fresher look by now.",
                 tip="Keep using sunscreen every morning, even indoors."),
    TimelineStop(week=8, expectation="This is a fair point to judge how the routine suits you.",
                 tip="If something irritates or nothing changes, see a dermatologist."),
]

DEMO_PROFILE = SkinProfile(skin_type="combination", concerns=["dullness", "oiliness"], sensitivity="low",
                           notes="Demo profile for the guided tour")

CONCERN_WORDS = {
    "acne": "breakouts", "oiliness": "oiliness", "dryness": "dryness", "dullness": "dullness",
    "pigmentation": "dark spots", "sensitivity": "sensitive skin", "fine_lines": "fine lines",
    "dark_circles": "dark circles", "large_pores": "pores", "uneven_texture": "uneven texture",
}


def reason_for(product, profile) -> str:
    shared = [c for c in product.concerns if c in profile.concerns]
    if shared:
        return f"Picked for your {CONCERN_WORDS[shared[0]]}."
    return f"A simple {product.category} step that suits your skin."


def make_steps(products, profile) -> list[RoutineStep]:
    return [RoutineStep(step=i, product_id=p.id, reason=reason_for(p, profile), how_to_use=p.usage)
            for i, p in enumerate(products, start=1)]


def fallback_routine(profile: SkinProfile, mode: Mode = "default") -> Routine:
    """Best concern match per category, cheapest as tie-break.

    AM: cleanser -> serum -> moisturiser -> sunscreen.  PM: cleanser -> serum -> moisturiser.
    Lazy day: AM cleanser -> moisturiser -> sunscreen (no serum); PM keeps its serum.
    Travel day: no serums at all (fewest products).
    A budget is applied last with budget.fit_budget, exactly like for AI routines.
    """
    candidates = prefilter(profile, mode)
    cleanser = best_in_category(candidates, "cleanser", profile, mode)
    moisturiser = best_in_category(candidates, "moisturiser", profile, mode)
    sunscreen = best_in_category(candidates, "sunscreen", profile, mode)

    am_serums = [p for p in candidates if p.category == "serum" and "am" in p.time_of_day
                 and not (is_acid(p) or is_retinoid(p))]
    pm_serums = [p for p in candidates if p.category == "serum" and "pm" in p.time_of_day]
    am_serum = best_in_category(am_serums, "serum", profile, mode)
    pm_serum = best_in_category(pm_serums, "serum", profile, mode)

    if mode in ("lazy", "travel"):
        am_serum = None
    if mode == "travel":
        pm_serum = None
    am = [p for p in (cleanser, am_serum, moisturiser, sunscreen) if p]
    pm = [p for p in (cleanser, pm_serum, moisturiser) if p]

    concerns = ", ".join(CONCERN_WORDS[c] for c in profile.concerns[:2]) or "everyday care"
    routine = Routine(am=make_steps(am, profile), pm=make_steps(pm, profile),
                      timeline=list(FALLBACK_TIMELINE),
                      summary=f"A simple AM/PM routine for {concerns}.")
    return fit_budget(routine, profile)   # same budget rules as the AI routine


# For the gentle routine: ingredients that can sting irritated skin, and words that mean "mild".
HARSH_INGREDIENTS = {"vitamin c", "AHA", "BHA", "salicylic acid", "glycolic acid", "kojic acid",
                     "alpha arbutin", "retinol", "tea tree"}
STRONG_MILD_WORDS = ["gentle", "soothing", "calm", "ceramide", "barrier", "aloe"]   # 2 points each
HYDRATING_WORDS = ["hydrating", "hydra", "hyaluronic", "squalane"]               # 1 point each


def is_harsh(p) -> bool:
    return bool(HARSH_INGREDIENTS & set(p.key_ingredients))


def mildness(p) -> int:
    """Higher = gentler: mild words in the name/ingredients, plus a point for the sensitivity concern."""
    text = (p.name + " " + " ".join(p.key_ingredients)).lower()
    return (2 * sum(word in text for word in STRONG_MILD_WORDS)
            + sum(word in text for word in HYDRATING_WORDS)
            + ("sensitivity" in p.concerns))


def mildest(category: str, profile: SkinProfile):
    options = [p for p in load_products()
               if p.category == category and fits_skin_type(p, profile) and not is_harsh(p)]
    options.sort(key=lambda p: (-mildness(p), p.price_inr))
    return options[0] if options else None


def gentle_routine(profile: SkinProfile) -> Routine:
    """For severe symptoms: only the mildest basics (cleanser, moisturiser, sunscreen).

    No vitamin C, acids, retinol or tea tree. Prefer gentle/soothing/hydrating/ceramide/aloe products.
    A budget is NOT applied here: mildness matters more than price. The response still reports
    honestly whether it fits (within_budget).
    """
    gentle = profile.model_copy(update={"sensitivity": "high"})
    cleanser = mildest("cleanser", gentle)
    moisturiser = mildest("moisturiser", gentle)
    sunscreen = mildest("sunscreen", gentle)
    am = [p for p in (cleanser, moisturiser, sunscreen) if p]
    pm = [p for p in (cleanser, moisturiser) if p]
    return Routine(am=make_steps(am, gentle), pm=make_steps(pm, gentle),
                   timeline=list(FALLBACK_TIMELINE),
                   summary="A gentle basic routine. Please see a dermatologist about your symptoms.")
