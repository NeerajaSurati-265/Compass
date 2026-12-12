"""Routine tiers: the budget shapes the routine, it doesn't only cap it.

    Essentials (budget <= ₹1,000): cleanser, moisturiser, SPF, + 1 serum if a relevant one fits.
    Standard   (₹1,001-2,000):     + an AM serum and a different PM treatment serum.
    Complete   (> ₹2,000 / none):  + toner, AM/PM serums for different concerns, a night cream if one
                                   fits, an eye product for dark circles / fine lines, a weekly mask (optional).

Lazy and travel days and high sensitivity are capped at Essentials; the severe-symptom routine is
"gentle" and never shaped. Steps are only ever added if they match the shopper's concerns and skin
type, never as padding. The clash rules (one acid per routine, no retinoid + acid, one retinoid) and
the budget always hold: shape_to_tier prefers what fits, and fit_budget trims afterwards (it makes
room with cheaper products first, then drops mask -> eye -> toner -> serums; core steps always stay).
"""

from app.budget import fit_budget, unique_total
from app.catalog import concern_overlap, fits_skin_type, get_by_id, is_acid, is_retinoid, prefilter, texture_rank
from app.models import Mode, Product, Routine, RoutineStep, SkinProfile, Tier

ESSENTIALS_MAX, STANDARD_MAX = 1_000, 2_000
SPEND_TARGET = 0.6          # aim to use at least ~60% of a budget, but only with relevant products

AM_ORDER = ["cleanser", "toner", "serum", "eye", "moisturiser", "sunscreen"]
PM_ORDER = ["cleanser", "toner", "serum", "eye", "moisturiser", "mask"]
ALLOWED = {
    "essentials": {"cleanser", "serum", "moisturiser", "sunscreen"},
    "standard": {"cleanser", "serum", "moisturiser", "sunscreen"},
    "complete": {"cleanser", "toner", "serum", "eye", "moisturiser", "sunscreen", "mask"},
}
EYE_CONCERNS = {"dark_circles", "fine_lines"}

# What the prompt asks for, per tier (the code enforces the same thing).
TARGETS = {
    "essentials": "AM: cleanser, moisturiser, sunscreen. PM: cleanser, moisturiser. "
                  "Add ONE serum (AM or PM) only if a relevant one fits the budget.",
    "standard": "AM: cleanser, serum, moisturiser, sunscreen. "
                "PM: cleanser, a DIFFERENT treatment serum, moisturiser.",
    "complete": "AM: cleanser, toner, serum, eye (only for dark circles or fine lines), moisturiser, sunscreen. "
                "PM: cleanser, toner, a serum for a DIFFERENT concern, eye (same rule), "
                "a night cream as the moisturiser if one fits, and a weekly mask (optional extra).",
}


def pick_tier(profile: SkinProfile, mode: Mode) -> Tier:
    """Tier from the budget; lazy/travel days and high sensitivity are capped at Essentials."""
    budget = profile.budget_inr
    if budget is not None and budget <= ESSENTIALS_MAX:
        tier = "essentials"
    elif budget is not None and budget <= STANDARD_MAX:
        tier = "standard"
    else:
        tier = "complete"
    if mode in ("lazy", "travel") or profile.sensitivity == "high":
        tier = "essentials"
    return tier


def tier_note(routine: Routine, profile: SkinProfile, mode: Mode) -> str | None:
    """One kind line about why the routine is the size it is (None if nothing to say)."""
    if mode == "lazy":
        return "Lazy day: 3 steps max."
    if profile.sensitivity == "high":
        return "Kept short and gentle for sensitive skin."
    budget, total = profile.budget_inr, unique_total(routine)
    if budget is not None and total < SPEND_TARGET * budget:
        return f"Everything that suits your skin comes to ₹{total:,}, so you don't need to spend more."
    return None


# ---------------------------------------------------------------- helpers

def _p(step: RoutineStep) -> Product:
    return get_by_id(step.product_id)


def _first(steps: list[RoutineStep], category: str) -> RoutineStep | None:
    return next((s for s in steps if _p(s).category == category), None)


def _clashes(p: Product, steps: list[RoutineStep]) -> bool:
    """Would p break the clash rules in this routine? One acid, one retinoid, never both."""
    others = [_p(s) for s in steps if s.product_id != p.id]
    has_acid = any(is_acid(o) for o in others)
    has_retinoid = any(is_retinoid(o) for o in others)
    return (is_acid(p) and (has_acid or has_retinoid)) or (is_retinoid(p) and (has_acid or has_retinoid))


def _covered(routine: Routine) -> set[str]:
    return {c for s in routine.am + routine.pm for c in _p(s).concerns}


def _relevant(p: Product, profile: SkinProfile) -> bool:
    return fits_skin_type(p, profile) and (not profile.concerns or concern_overlap(p, profile) > 0)


def _affordable(routine: Routine, p: Product, profile: SkinProfile, replacing: str | None = None) -> bool:
    if profile.budget_inr is None:
        return True
    ids = {s.product_id for s in routine.am + routine.pm}
    if replacing:
        still_used = sum(s.product_id == replacing for s in routine.am + routine.pm) > 1
        if not still_used:
            ids.discard(replacing)
    ids.add(p.id)
    return sum(get_by_id(i).price_inr for i in ids) <= profile.budget_inr


def _step(p: Product, profile: SkinProfile, weekly: bool = False) -> RoutineStep:
    from app.fallback import reason_for   # imported here: fallback.py imports this module
    how = p.usage if not weekly else f"Once a week (optional): {p.usage}"
    return RoutineStep(step=0, product_id=p.id, reason=reason_for(p, profile), how_to_use=how)


def _ordered(steps: list[RoutineStep], order: list[str]) -> list[RoutineStep]:
    steps = sorted(steps, key=lambda s: order.index(_p(s).category) if _p(s).category in order else len(order))
    return [s.model_copy(update={"step": i}) for i, s in enumerate(steps, start=1)]


def _best(candidates, category, times, routine, profile, mode, *, core=False, exclude=(), pm_only=False):
    """Best product for one slot, or None. times: which routine(s) it goes into ("am", "pm")."""
    targets = [routine.am if t == "am" else routine.pm for t in times]
    used = {s.product_id for s in routine.am + routine.pm}
    covered = _covered(routine)
    options = [
        p for p in candidates
        if p.category == category and set(times) <= set(p.time_of_day)
        and p.id not in used and p.id not in exclude
        and (not pm_only or p.time_of_day == ["pm"])
        and (core or _relevant(p, profile))
        and not any(_clashes(p, t) for t in targets)
    ]
    # Prefer what fits the budget. If nothing relevant fits, take the best anyway: fit_budget then
    # makes room (cheaper core, cheaper relevant swaps) or drops it, extras first.
    options.sort(key=lambda p: (not _affordable(routine, p, profile),
                                -len(set(p.concerns) & set(profile.concerns) - covered),
                                -concern_overlap(p, profile), texture_rank(p, mode), p.price_inr))
    return options[0] if options else None


def _add(routine: Routine, p: Product, times, profile: SkinProfile, weekly: bool = False) -> Routine:
    step = _step(p, profile, weekly)
    return routine.model_copy(update={
        "am": routine.am + ([step] if "am" in times else []),
        "pm": routine.pm + ([step] if "pm" in times else []),
    })


def _trim(routine: Routine, profile: SkinProfile, tier: Tier) -> Routine:
    """Drop categories this tier doesn't use, keep one serum per routine (one in all for Essentials)."""
    eye_ok = bool(EYE_CONCERNS & set(profile.concerns))

    def keep(steps):
        kept, serum_seen = [], False
        for s in steps:
            cat = _p(s).category
            if cat not in ALLOWED[tier] or (cat == "eye" and not eye_ok):
                continue
            if cat == "serum":
                if serum_seen:
                    continue
                serum_seen = True
            kept.append(s)
        return kept

    am, pm = keep(routine.am), keep(routine.pm)
    if tier == "essentials" and _first(am, "serum") and _first(pm, "serum"):
        am = [s for s in am if _p(s).category != "serum"]    # one serum in all: keep the PM treatment
    return routine.model_copy(update={"am": am, "pm": pm})


# ---------------------------------------------------------------- the main function

def shape_to_tier(routine: Routine, profile: SkinProfile, mode: Mode, tier: Tier,
                  candidates: list[Product] | None = None) -> Routine:
    """Trim steps the tier doesn't use, then top up empty slots with the best relevant products."""
    if tier == "gentle":
        return routine
    candidates = candidates if candidates is not None else prefilter(profile, mode)
    routine = _trim(routine, profile, tier)

    def fill(category, times, weekly=False, **kw):
        nonlocal routine
        p = _best(candidates, category, times, routine, profile, mode, **kw)
        if p:
            routine = _add(routine, p, times, profile, weekly)
        return p

    # 1. Core steps are always there. PM reuses the AM cleanser/moisturiser when it can.
    for category in ("cleanser", "moisturiser", "sunscreen"):
        if not _first(routine.am, category):
            fill(category, ("am",), core=True)
    for category in ("cleanser", "moisturiser"):
        if not _first(routine.pm, category):
            am_step = _first(routine.am, category)
            if am_step and "pm" in _p(am_step).time_of_day and not _clashes(_p(am_step), routine.pm):
                routine = routine.model_copy(update={"pm": routine.pm + [am_step]})
            else:
                fill(category, ("pm",), core=True)

    # 2. Serums.
    am_serum, pm_serum = _first(routine.am, "serum"), _first(routine.pm, "serum")
    if tier == "essentials":
        if not (am_serum or pm_serum) and mode != "travel":
            fill("serum", ("pm",)) or fill("serum", ("am",))
    else:
        if am_serum and pm_serum and am_serum.product_id == pm_serum.product_id:
            # Standard/Complete want a DIFFERENT PM serum; keep the shared one if nothing else fits.
            routine = routine.model_copy(update={"pm": [s for s in routine.pm if s is not pm_serum]})
            if not fill("serum", ("pm",)):
                routine = routine.model_copy(update={"pm": routine.pm + [pm_serum]})
        if not _first(routine.am, "serum"):
            fill("serum", ("am",))
        if not _first(routine.pm, "serum"):
            fill("serum", ("pm",))

    # 3. Complete extras: toner, eye, night cream, weekly mask.
    if tier == "complete":
        if not _first(routine.am, "toner") and not _first(routine.pm, "toner"):
            fill("toner", ("am", "pm"))
        if EYE_CONCERNS & set(profile.concerns) and not _first(routine.am + routine.pm, "eye"):
            fill("eye", ("am", "pm"))
        pm_moist = _first(routine.pm, "moisturiser")
        if pm_moist and _p(pm_moist).time_of_day != ["pm"]:
            without = routine.model_copy(update={"pm": [s for s in routine.pm if s is not pm_moist]})
            night = _best(candidates, "moisturiser", ("pm",), without, profile, mode, pm_only=True)
            if night and _affordable(routine, night, profile):
                routine = _add(without, night, ("pm",), profile)
        if not _first(routine.pm, "mask"):
            fill("mask", ("pm",), weekly=True)

    return routine.model_copy(update={"am": _ordered(routine.am, AM_ORDER), "pm": _ordered(routine.pm, PM_ORDER)})


def finish_routine(routine: Routine, profile: SkinProfile, mode: Mode) -> Routine:
    """Every routine (AI or fallback) goes through this: guardrails -> tier -> budget -> guardrails."""
    from app.guardrails import clean_routine   # imported here: guardrails imports fallback, which imports this
    tier = pick_tier(profile, mode)
    routine = clean_routine(routine, mode)
    routine = shape_to_tier(routine, profile, mode, tier)
    routine = fit_budget(routine, profile)
    return clean_routine(routine, mode)
