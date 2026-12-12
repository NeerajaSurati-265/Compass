"""Provider switch: LLM_PROVIDER=gemini (default) or claude, set in .env.

The rest of the app only calls llm.extract_profile() and llm.build_routine(),
so prompts, guardrails and the fallback are the same whichever model answers.

Call 1  extract_profile  (fast model):  chat text + quiz answers  ->  SkinProfile
Call 2  build_routine    (smart model): profile + mode + candidates ->  Routine
"""

import os

from app import llm_claude, llm_gemini
from app.models import Mode, Product, Routine, SkinProfile
from app.prompts import PROMPT_VERSION, LLMError  # noqa: F401  (re-exported for main.py / scripts)

PROVIDERS = {"gemini": llm_gemini, "claude": llm_claude}


def provider_name() -> str:
    return os.getenv("LLM_PROVIDER", "gemini").strip().lower()


def provider():
    name = provider_name()
    if name not in PROVIDERS:
        raise LLMError(f"unknown LLM_PROVIDER {name!r}", reason="error")
    return PROVIDERS[name]


def extract_profile(text: str, quiz_profile: SkinProfile | None) -> SkinProfile:
    return provider().extract_profile(text, quiz_profile)


def build_routine(profile: SkinProfile, mode: Mode, candidates: list[Product], tier: str = "complete") -> Routine:
    return provider().build_routine(profile, mode, candidates, tier)
