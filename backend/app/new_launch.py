"""'Try something new ✨': one new launch next to the routine, picked in code (no extra AI call).

It's an optional extra: never part of the routine or its budget total. A product counts as new only
if the snapshot's tags say so (is_new, see scripts/build_products.py). The pick must:
  - match the shopper's skin type and (if they gave any) at least one of their concerns,
  - not already be in the routine,
  - keep the clash rules with the routine(s) it would join: one acid, no retinoid + acid,
  - have no acid/retinoid for high sensitivity.
Nothing on a lazy day or for severe symptoms (the dermatologist comes first). None when nothing fits.
"""

from app.catalog import concern_overlap, fits_skin_type, get_by_id, is_acid, is_retinoid, load_products
from app.models import Mode, NewLaunchOut, Product, Routine, SkinProfile

CORE = {"cleanser", "moisturiser", "sunscreen"}


def _strong(p: Product) -> bool:
    return is_acid(p) or is_retinoid(p)


def _clashes(p: Product, routine: Routine) -> bool:
    """Would p clash with the AM and/or PM routine it would be used in?"""
    for time, steps in (("am", routine.am), ("pm", routine.pm)):
        if time not in p.time_of_day:
            continue
        others = [get_by_id(s.product_id) for s in steps]
        if _strong(p) and any(_strong(o) for o in others):
            return True
    return False


def pick_new_launch(routine: Routine, profile: SkinProfile, mode: Mode, severe: bool = False) -> NewLaunchOut | None:
    from app.fallback import CONCERN_WORDS   # imported here: fallback imports tiers -> budget

    if mode == "lazy" or severe:
        return None
    in_routine = {s.product_id for s in routine.am + routine.pm}
    covered = {c for pid in in_routine for c in get_by_id(pid).concerns}
    options = [
        p for p in load_products()
        if p.is_new and p.id not in in_routine and fits_skin_type(p, profile)
        and (not profile.concerns or concern_overlap(p, profile) > 0)
        and not _clashes(p, routine)
        and not (profile.sensitivity == "high" and _strong(p))
    ]
    if not options:
        return None
    options.sort(key=lambda p: (-len(set(p.concerns) & set(profile.concerns) - covered),
                                -concern_overlap(p, profile), p.category in CORE, p.price_inr))
    best = options[0]
    shared = [c for c in best.concerns if c in profile.concerns]
    reason = (f"New from Pilgrim, picked for your {CONCERN_WORDS[shared[0]]}." if shared
              else "New from Pilgrim and a gentle fit for your skin type.")
    return NewLaunchOut(id=best.id, name=best.name, category=best.category, price_inr=best.price_inr,
                        url=best.url, image=best.image, key_ingredients=best.key_ingredients, reason=reason)
