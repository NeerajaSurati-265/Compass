"""Load products.json once, look products up, and pre-filter candidates for the LLM."""

import json
from functools import lru_cache
from pathlib import Path

from app.models import Mode, Product, SkinProfile

PRODUCTS_PATH = Path(__file__).resolve().parent.parent / "data" / "products.json"

# Every routine needs these, so the candidate list always has at least one of each.
BASE_CATEGORIES = ["cleanser", "moisturiser", "sunscreen"]

RETINOIDS = {"retinol"}
ACIDS = {"AHA", "BHA", "salicylic acid", "glycolic acid", "lactic acid"}


@lru_cache(maxsize=1)
def load_products() -> tuple[Product, ...]:
    """Read and validate products.json once. A tuple, so callers can't change the cached list."""
    data = json.loads(PRODUCTS_PATH.read_text(encoding="utf-8"))
    return tuple(Product(**item) for item in data)


def get_by_id(product_id: str) -> Product | None:
    return next((p for p in load_products() if p.id == product_id), None)


def is_retinoid(p: Product) -> bool:
    return bool(RETINOIDS & set(p.key_ingredients))


def is_acid(p: Product) -> bool:
    return bool(ACIDS & set(p.key_ingredients))


def fits_skin_type(p: Product, profile: SkinProfile) -> bool:
    return profile.skin_type is None or profile.skin_type in p.skin_types


def concern_overlap(p: Product, profile: SkinProfile) -> int:
    return len(set(p.concerns) & set(profile.concerns))


def texture_rank(p: Product, mode: Mode) -> int:
    """Lower is better. Humid days prefer gels; dry/cold days prefer creams."""
    name = p.name.lower()
    if mode == "humid":
        return 0 if "gel" in name else 1
    if mode == "dry_cold":
        return 0 if ("cream" in name or "creme" in name) else 1
    return 0


def best_in_category(products, category, profile, mode) -> Product | None:
    """Best match for one category: most concern overlap, right texture, then cheapest."""
    options = [p for p in products if p.category == category]
    options.sort(key=lambda p: (-concern_overlap(p, profile), texture_rank(p, mode), p.price_inr))
    return options[0] if options else None


def prefilter(profile: SkinProfile, mode: Mode = "default") -> list[Product]:
    """Candidates for the routine builder.

    1. Skin type must match (or the user didn't say).
    2. Concerns must overlap (if the user picked any).
    3. High sensitivity drops retinol and AHA/BHA products.
    4. A budget drops any single product that costs more than the whole budget.
    5. Always keep at least one cleanser, moisturiser and sunscreen.
    """
    allowed = [p for p in load_products() if fits_skin_type(p, profile)]
    if profile.budget_inr is not None:
        allowed = [p for p in allowed if p.price_inr <= profile.budget_inr]
    if profile.sensitivity == "high":
        allowed = [p for p in allowed if not (is_retinoid(p) or is_acid(p))]

    if profile.concerns:
        candidates = [p for p in allowed if concern_overlap(p, profile) > 0]
    else:
        candidates = list(allowed)

    for category in BASE_CATEGORIES:
        if not any(p.category == category for p in candidates):
            best = best_in_category(allowed, category, profile, mode)
            if best:
                candidates.append(best)

    candidates.sort(key=lambda p: (-concern_overlap(p, profile), texture_rank(p, mode), p.price_inr))
    return candidates
