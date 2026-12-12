"""Checks applied in code after every LLM call. We never trust the model blindly."""

import re

from app.catalog import get_by_id, is_acid, is_retinoid
from app.fallback import FALLBACK_TIMELINE
from app.models import Mode, Routine, RoutineStep, TimelineStop

LAZY_MAX_STEPS = 3
LAZY_AM_ORDER = ["cleanser", "moisturiser", "sunscreen"]

# Whole words only. "treat" is NOT here: it would also catch "treatment" and the
# normal "treat" step. The prompt asks the model not to say "treat" instead.
BANNED_WORDS = re.compile(
    r"\b(cure|cures|cured|heal|heals|healing|guaranteed|permanent|permanently|miracle)\b|100\s?%",
    re.IGNORECASE,
)
SAFE_REASON = "Chosen to support your skin goals as part of a simple routine."
SAFE_HOW_TO = "Use as directed on the pack."
SAFE_SUMMARY = "My simple Compass skincare routine."

# Symptoms that need a doctor: the routine becomes a gentle basic one.
SEVERE_WORDS = [
    "bleeding", "bleed", "khoon", "infection", "infected", "pus", "peep",
    "swelling", "swollen", "sujan", "soojan", "eczema", "psoriasis",
    "severe rash", "sudden rash", "burning", "jalan", "jal raha", "jal rahi",
    "pregnant", "pregnancy",
]
# Words that only ask for a doctor's nudge; the normal routine stays.
SOFT_WORDS = ["cure", "cures", "ilaaj", "ilaj"]


def _has_any(text: str, words: list[str]) -> bool:
    text = text.lower()
    return any(re.search(r"\b" + re.escape(w) + r"\b", text) for w in words)


def check_symptoms(text: str | None) -> str:
    """Returns "severe", "soft" or "none" for the user's chat text."""
    if not text:
        return "none"
    if _has_any(text, SEVERE_WORDS):
        return "severe"
    if _has_any(text, SOFT_WORDS):
        return "soft"
    return "none"


def has_banned_words(text: str) -> bool:
    return BANNED_WORDS.search(text) is not None


def _clean_text(text: str, safe: str) -> str:
    return safe if has_banned_words(text) else text


def _known_steps(steps: list[RoutineStep]) -> list[RoutineStep]:
    """Drop unknown product ids and duplicates."""
    seen, kept = set(), []
    for s in steps:
        if get_by_id(s.product_id) and s.product_id not in seen:
            seen.add(s.product_id)
            kept.append(s)
    return kept


def _category(step: RoutineStep) -> str:
    return get_by_id(step.product_id).category


def _is_sunscreen(step: RoutineStep) -> bool:
    return _category(step) == "sunscreen"


def _first_in_category(steps: list[RoutineStep], category: str) -> RoutineStep | None:
    return next((s for s in steps if _category(s) == category), None)


def _remove_clash(steps: list[RoutineStep]) -> list[RoutineStep]:
    """Retinol and AHA/BHA in the same routine is too harsh: keep the retinol, drop the acids."""
    products = [get_by_id(s.product_id) for s in steps]
    if any(is_retinoid(p) for p in products) and any(is_acid(p) and not is_retinoid(p) for p in products):
        return [s for s, p in zip(steps, products) if is_retinoid(p) or not is_acid(p)]
    return steps


def _one_acid_only(steps: list[RoutineStep]) -> list[RoutineStep]:
    """At most one acid product (salicylic/glycolic/AHA/BHA/lactic, leave-on or rinse-off) per routine.
    Keep the first one, drop the rest."""
    kept, seen_acid = [], False
    for s in steps:
        if is_acid(get_by_id(s.product_id)):
            if seen_acid:
                continue
            seen_acid = True
        kept.append(s)
    return kept


def _renumber(steps: list[RoutineStep]) -> list[RoutineStep]:
    return [s.model_copy(update={"step": i}) for i, s in enumerate(steps, start=1)]


def _fill_timeline(timeline: list[TimelineStop]) -> list[TimelineStop]:
    """Exactly weeks 1, 2, 4, 8, in order; missing or unsafe weeks come from the fallback."""
    by_week = {}
    for stop in timeline:
        if not (has_banned_words(stop.expectation) or has_banned_words(stop.tip)):
            by_week.setdefault(stop.week, stop)
    return [by_week.get(f.week, f) for f in FALLBACK_TIMELINE]


def clean_routine(routine: Routine, mode: Mode) -> Routine:
    am = _known_steps(routine.am)
    pm = _known_steps(routine.pm)

    # SPF is morning only: move it from PM to AM (if AM has none), else drop it.
    pm_spf = [s for s in pm if _is_sunscreen(s)]
    pm = [s for s in pm if not _is_sunscreen(s)]
    if pm_spf and not any(_is_sunscreen(s) for s in am) and pm_spf[0].product_id not in {s.product_id for s in am}:
        am.append(pm_spf[0])

    am, pm = _remove_clash(am), _remove_clash(pm)
    am, pm = _one_acid_only(am), _one_acid_only(pm)

    if mode == "lazy":
        # Lazy AM is exactly cleanser -> moisturiser -> sunscreen (no serum, toner or eye).
        # A missing cleanser/moisturiser is borrowed from the PM routine (usually the same product).
        # Lazy PM keeps its order (e.g. cleanser -> serum -> moisturiser), at most 3 steps.
        lazy_am = [_first_in_category(am, c) or _first_in_category(pm, c) for c in LAZY_AM_ORDER]
        am = [s for s in lazy_am if s]
        pm = pm[:LAZY_MAX_STEPS]

    def clean_step(s: RoutineStep) -> RoutineStep:
        return s.model_copy(update={"reason": _clean_text(s.reason, SAFE_REASON),
                                    "how_to_use": _clean_text(s.how_to_use, SAFE_HOW_TO)})

    return Routine(
        am=_renumber([clean_step(s) for s in am]),
        pm=_renumber([clean_step(s) for s in pm]),
        timeline=_fill_timeline(routine.timeline),
        summary=_clean_text(routine.summary, SAFE_SUMMARY),
    )


def is_empty(routine: Routine) -> bool:
    return not routine.am and not routine.pm
