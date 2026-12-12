"""Gemini provider (LLM_PROVIDER=gemini, the default): the two calls with structured output.

We send Gemini a JSON schema made from our Pydantic models, so its answer is
JSON in our shape. We still validate it with Pydantic afterwards.

Uses Google's Interactions API (google-genai), which Google recommends for new code.
"""

import copy
import os
from functools import lru_cache

from google import genai
from google.genai import types
from google.genai._interactions import APIError, APIStatusError, APITimeoutError, RateLimitError
from pydantic import ValidationError

from app.models import Mode, Product, Routine, SkinProfile
from app.prompts import (EXTRACT_SYSTEM_PROMPT, LLMError, extract_user_message,
                         routine_system_prompt, routine_user_message)


@lru_cache(maxsize=1)
def get_client() -> genai.Client:
    # 20s timeout (milliseconds here). attempts=1 means NO retries: a quota error
    # (429) on the free tier goes straight to our fallback instead of waiting.
    return genai.Client(
        api_key=os.getenv("GEMINI_API_KEY"),
        http_options=types.HttpOptions(timeout=20_000, retry_options=types.HttpRetryOptions(attempts=1)),
    )


def model_fast() -> str:
    return os.getenv("GEMINI_MODEL_FAST", "gemini-3.5-flash-lite")


def model_smart() -> str:
    return os.getenv("GEMINI_MODEL_SMART", "gemini-3.5-flash-lite")


def profile_schema() -> dict:
    """SkinProfile's JSON schema, minus needs_dermatologist (that one is set by our code, not the model)."""
    schema = SkinProfile.model_json_schema()
    schema["properties"].pop("needs_dermatologist")
    return schema


def routine_schema(candidate_ids: list[str]) -> dict:
    """Routine's JSON schema, with product_id limited to the candidate ids (same grounding as Claude)."""
    schema = copy.deepcopy(Routine.model_json_schema())
    schema["$defs"]["RoutineStep"]["properties"]["product_id"]["enum"] = candidate_ids
    return schema


def _ask(model: str, system: str, user_message: str, schema: dict, thinking: str) -> str:
    """One Gemini call that must return JSON matching `schema`. Returns the JSON text."""
    try:
        client = get_client()
    except ValueError as error:          # e.g. GEMINI_API_KEY missing
        raise LLMError(str(error), reason="error") from error
    try:
        interaction = client.interactions.create(
            model=model,
            system_instruction=system,
            input=user_message,
            response_format={"type": "text", "mime_type": "application/json", "schema": schema},
            generation_config={"temperature": 0.2, "thinking_level": thinking},
            store=False,   # don't keep the shopper's text on Google's side
        )
    except RateLimitError as error:
        raise LLMError(str(error), reason="quota") from error
    except APITimeoutError as error:
        raise LLMError(str(error), reason="timeout") from error
    except APIStatusError as error:
        reason = "quota" if error.status_code == 429 else "error"
        raise LLMError(str(error), reason=reason) from error
    except APIError as error:
        raise LLMError(str(error), reason="error") from error
    if not interaction.output_text:
        raise LLMError("empty answer", reason="invalid")
    return interaction.output_text


def extract_profile(text: str, quiz_profile: SkinProfile | None) -> SkinProfile:
    """Call 1: chat text (+ quiz answers) -> SkinProfile from the chat."""
    answer = _ask(model_fast(), EXTRACT_SYSTEM_PROMPT, extract_user_message(text, quiz_profile),
                  profile_schema(), thinking="minimal")
    try:
        return SkinProfile.model_validate_json(answer)
    except ValidationError as error:
        raise LLMError(str(error), reason="invalid") from error


def build_routine(profile: SkinProfile, mode: Mode, candidates: list[Product], tier: str = "complete") -> Routine:
    """Call 2: profile + mode + candidate products -> Routine."""
    answer = _ask(model_smart(), routine_system_prompt(mode), routine_user_message(profile, mode, candidates, tier),
                  routine_schema([p.id for p in candidates]), thinking="low")
    try:
        return Routine.model_validate_json(answer)
    except ValidationError as error:
        raise LLMError(str(error), reason="invalid") from error
