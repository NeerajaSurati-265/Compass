"""Pydantic models: the shapes of products, profiles, routines and API requests/responses."""

from typing import Literal

from pydantic import BaseModel, Field, field_validator

Concern = Literal["acne", "oiliness", "dryness", "dullness", "pigmentation",
                  "sensitivity", "fine_lines", "dark_circles", "large_pores", "uneven_texture"]
SkinType = Literal["oily", "dry", "combination", "normal", "sensitive"]
Mode = Literal["default", "humid", "dry_cold", "travel", "lazy"]
Category = Literal["cleanser", "toner", "serum", "moisturiser", "sunscreen", "eye", "mask"]
Tier = Literal["essentials", "standard", "complete", "gentle"]

ALL_CONCERNS: tuple[str, ...] = Concern.__args__
ALL_SKIN_TYPES: tuple[str, ...] = SkinType.__args__

MAX_TEXT = 500

# Budget = how much the shopper wants to spend on the routine (one-time cost of the products).
BUDGET_MIN, BUDGET_MAX = 300, 10_000


class Product(BaseModel):
    id: str
    name: str
    category: Category
    price_inr: int
    key_ingredients: list[str]
    concerns: list[Concern]
    skin_types: list[SkinType]
    time_of_day: list[Literal["am", "pm"]]
    usage: str
    url: str
    image: str = ""
    is_new: bool = False        # a new launch, from the snapshot's tags (see scripts/build_products.py)


class SkinProfile(BaseModel):
    skin_type: SkinType | None = None
    concerns: list[Concern] = Field(default_factory=list, max_length=10)
    sensitivity: Literal["low", "medium", "high"] = "low"
    notes: str | None = Field(default=None, max_length=300)   # short summary from chat
    needs_dermatologist: bool = False
    # Optional spend for the whole routine in rupees (unique products, counted once). None = no limit.
    budget_inr: int | None = None

    @field_validator("budget_inr", mode="before")
    @classmethod
    def clamp_budget(cls, value):
        """Clamp to 300-10,000 instead of rejecting, so a stray "budget 200" never breaks a request."""
        if value is None:
            return None
        return max(BUDGET_MIN, min(BUDGET_MAX, round(float(value))))


class RoutineStep(BaseModel):
    step: int
    product_id: str
    reason: str          # why it fits this user
    how_to_use: str


class TimelineStop(BaseModel):
    week: Literal[1, 2, 4, 8]
    expectation: str
    tip: str


class Routine(BaseModel):
    am: list[RoutineStep]
    pm: list[RoutineStep]
    timeline: list[TimelineStop]
    summary: str         # one line for the share card


# ---- API requests ----

class ExtractRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT)
    quiz_profile: SkinProfile | None = None


class RoutineRequest(BaseModel):
    profile: SkinProfile
    mode: Mode = "default"
    text: str | None = Field(default=None, max_length=MAX_TEXT)   # chat text, only for the safety check


# ---- API responses ----

class ExtractResponse(BaseModel):
    profile: SkinProfile
    source: Literal["ai", "fallback"]


class StepOut(RoutineStep):
    """A routine step with the product details joined in from products.json."""
    name: str
    price_inr: int
    url: str
    image: str
    category: Category
    optional: bool = False        # a weekly extra (the mask): nice to have, not a daily step


class NewLaunchOut(BaseModel):
    """'Try something new': one new launch picked in code. Not part of the routine or its total."""
    id: str
    name: str
    category: Category
    price_inr: int
    url: str
    image: str
    key_ingredients: list[str]
    reason: str


class RoutineOut(BaseModel):
    am: list[StepOut]
    pm: list[StepOut]
    timeline: list[TimelineStop]
    summary: str
    total_price_inr: int          # each product counted once, even if in AM and PM
    budget_inr: int | None = None        # the shopper's budget, if they set one
    within_budget: bool | None = None    # None when there is no budget
    needs_dermatologist: bool
    source: Literal["ai", "fallback"]
    tier: Tier | None = None             # how full the routine is, from the budget (see app/tiers.py)
    tier_note: str | None = None         # why it's that size, e.g. "you don't need to spend more"
    new_launch: NewLaunchOut | None = None
