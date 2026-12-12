"""Fit a routine into the shopper's budget, in code.

The prompt asks the model to respect the budget too, but we never trust it blindly.
The budget is how much the shopper wants to spend on the routine: a one-time cost for the
products, where a product used in both AM and PM counts once.

Order of changes (we stop as soon as the routine fits):
  1. Drop optional steps: mask, then eye, then toner.
  2. Use one cleanser and one moisturiser for both AM and PM (keep the cheaper one).
  3. Swap serums for cheaper serums.
  4. Swap core products (cleanser, moisturiser, sunscreen) for cheaper ones.
  5. Drop serums, most expensive first (then try step 4 once more).
Core steps are never dropped. If even the cheapest core set is over budget, we keep it and
say so kindly in the summary.
"""

from app.catalog import concern_overlap, fits_skin_type, get_by_id, is_acid, is_retinoid, load_products
from app.models import Product, Routine, RoutineStep, SkinProfile

OPTIONAL_CATEGORIES = ["mask", "eye", "toner"]
SHARED_CATEGORIES = ["cleanser", "moisturiser"]
CORE_CATEGORIES = ["cleanser", "moisturiser", "sunscreen"]


def unique_total(routine: Routine) -> int:
    """Price of every product in the routine, counted once even if it's in AM and PM."""
    ids = {s.product_id for s in routine.am + routine.pm}
    return sum(get_by_id(i).price_inr for i in ids)


def is_within_budget(routine: Routine, budget_inr: int | None) -> bool | None:
    return None if budget_inr is None else unique_total(routine) <= budget_inr


def over_budget_summary(total: int, budget: int) -> str:
    return f"The leanest routine Compass found is ₹{total}, a little over your ₹{budget} budget."


# ---------------------------------------------------------------- small helpers

def _product(step: RoutineStep) -> Product:
    return get_by_id(step.product_id)


def _ids_in_category(routine: Routine, category: str) -> list[str]:
    """Unique product ids of one category, most expensive first."""
    ids = {s.product_id for s in routine.am + routine.pm if _product(s).category == category}
    return sorted(ids, key=lambda i: -get_by_id(i).price_inr)


def _times_used(routine: Routine, product_id: str) -> set[str]:
    return ({"am"} if any(s.product_id == product_id for s in routine.am) else set()) | \
           ({"pm"} if any(s.product_id == product_id for s in routine.pm) else set())


def _is_strong(p: Product) -> bool:
    return is_acid(p) or is_retinoid(p)


def _other_strong(routine: Routine, old_id: str, times: set[str]) -> bool:
    """Is there another acid/retinol product in the AM or PM routine(s) this product is used in?"""
    steps = (routine.am if "am" in times else []) + (routine.pm if "pm" in times else [])
    return any(_is_strong(_product(s)) for s in steps if s.product_id != old_id)


def _cheaper_option(routine: Routine, old: Product, profile: SkinProfile) -> Product | None:
    """Cheapest product of the same category that fits the skin and the AM/PM slots it's used in.

    An acid or retinol product is only allowed if nothing else in that routine is one
    (keeps the clash rules intact), and never for high sensitivity. Anything but a core step must
    still match one of the shopper's concerns: a cheaper swap never brings in an irrelevant product.
    """
    times = _times_used(routine, old.id)
    in_use = {s.product_id for s in routine.am + routine.pm}   # never two serums turning into the same one
    strong_ok = profile.sensitivity != "high" and not _other_strong(routine, old.id, times)
    options = [
        p for p in load_products()
        if p.category == old.category and p.price_inr < old.price_inr and p.id not in in_use
        and fits_skin_type(p, profile) and times <= set(p.time_of_day)
        and (strong_ok or not _is_strong(p))
        and (old.category in CORE_CATEGORIES or not profile.concerns or concern_overlap(p, profile) > 0)
    ]
    options.sort(key=lambda p: (p.price_inr, -concern_overlap(p, profile)))
    return options[0] if options else None


def _replace(routine: Routine, old_id: str, new: Product, profile: SkinProfile) -> Routine:
    from app.fallback import reason_for   # imported here: fallback.py imports this module

    def swap(steps):
        return [s.model_copy(update={"product_id": new.id, "reason": reason_for(new, profile),
                                     "how_to_use": new.usage}) if s.product_id == old_id else s
                for s in steps]
    return routine.model_copy(update={"am": swap(routine.am), "pm": swap(routine.pm)})


def _drop(routine: Routine, product_id: str) -> Routine:
    return routine.model_copy(update={"am": [s for s in routine.am if s.product_id != product_id],
                                      "pm": [s for s in routine.pm if s.product_id != product_id]})


def _renumber(routine: Routine) -> Routine:
    """Drop duplicates a swap may have created (two serums -> the same cheaper one), then renumber."""
    def renumber(steps):
        seen, kept = set(), []
        for s in steps:
            if s.product_id not in seen:
                seen.add(s.product_id)
                kept.append(s)
        return [s.model_copy(update={"step": i}) for i, s in enumerate(kept, start=1)]
    return routine.model_copy(update={"am": renumber(routine.am), "pm": renumber(routine.pm)})


# ---------------------------------------------------------------- the main function

def fit_budget(routine: Routine, profile: SkinProfile) -> Routine:
    """Return a routine whose unique-product total fits profile.budget_inr, if at all possible."""
    budget = profile.budget_inr
    if budget is None or unique_total(routine) <= budget:
        return routine

    def done(r: Routine) -> bool:
        return unique_total(r) <= budget

    # 1. Drop optional steps.
    for category in OPTIONAL_CATEGORIES:
        for pid in _ids_in_category(routine, category):
            routine = _drop(routine, pid)
            if done(routine):
                return _renumber(routine)

    # 2. One cleanser and one moisturiser for both AM and PM.
    for category in SHARED_CATEGORIES:
        am = next((s for s in routine.am if _product(s).category == category), None)
        pm = next((s for s in routine.pm if _product(s).category == category), None)
        if am and pm and am.product_id != pm.product_id:
            keep, other = sorted([_product(am), _product(pm)], key=lambda p: p.price_inr)
            if {"am", "pm"} <= set(keep.time_of_day):
                routine = _replace(routine, other.id, keep, profile)
                if done(routine):
                    return _renumber(routine)

    def swap_cheaper(categories: list[str]) -> Routine:
        nonlocal routine
        for category in categories:
            for pid in _ids_in_category(routine, category):
                cheaper = _cheaper_option(routine, get_by_id(pid), profile)
                if cheaper:
                    routine = _replace(routine, pid, cheaper, profile)
                    if done(routine):
                        return routine
        return routine

    # 3 + 4. Swap serums, then core products, for cheaper ones.
    if done(swap_cheaper(["serum", *CORE_CATEGORIES])):
        return _renumber(routine)

    # 5. Drop serums, most expensive first.
    for pid in _ids_in_category(routine, "serum"):
        routine = _drop(routine, pid)
        if done(routine):
            return _renumber(routine)

    # Without serums, a cheaper core product may now be allowed (e.g. an acid cleanser).
    if done(swap_cheaper(CORE_CATEGORIES)):
        return _renumber(routine)

    # Still over: keep the cheapest core set and be honest about it.
    routine = routine.model_copy(update={"summary": over_budget_summary(unique_total(routine), budget)})
    return _renumber(routine)
