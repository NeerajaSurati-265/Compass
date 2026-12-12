"""Claude provider (LLM_PROVIDER=claude): the two calls with Anthropic tool use.

Claude must answer by "calling" our tool, so the output is JSON that matches
our schema. We still validate it with Pydantic afterwards.
"""

import os
from functools import lru_cache

import anthropic
from pydantic import ValidationError

from app.models import ALL_CONCERNS, ALL_SKIN_TYPES, Mode, Product, Routine, SkinProfile
from app.prompts import (EXTRACT_SYSTEM_PROMPT, LLMError, extract_user_message,
                         routine_system_prompt, routine_user_message)

# ---------------------------------------------------------------- tool schemas

EXTRACT_TOOL = {
    "name": "extract_skin_profile",
    "description": "Return the shopper's skin profile.",
    "strict": True,
    "input_schema": {
        "type": "object",
        "properties": {
            "skin_type": {"type": ["string", "null"], "enum": [*ALL_SKIN_TYPES, None]},
            "concerns": {"type": "array", "items": {"type": "string", "enum": list(ALL_CONCERNS)}},
            "sensitivity": {"type": "string", "enum": ["low", "medium", "high"]},
            "notes": {"type": "string"},
            "budget_inr": {"type": ["integer", "null"]},
        },
        "required": ["skin_type", "concerns", "sensitivity", "notes", "budget_inr"],
        "additionalProperties": False,
    },
}


def routine_tool(candidate_ids: list[str]) -> dict:
    """The build_routine tool. product_id is an enum of the candidate ids, so the schema itself
    only allows real products (we still check again in guardrails.py)."""
    step = {
        "type": "object",
        "properties": {
            "step": {"type": "integer"},
            "product_id": {"type": "string", "enum": candidate_ids},
            "reason": {"type": "string"},
            "how_to_use": {"type": "string"},
        },
        "required": ["step", "product_id", "reason", "how_to_use"],
        "additionalProperties": False,
    }
    stop = {
        "type": "object",
        "properties": {
            "week": {"type": "integer", "enum": [1, 2, 4, 8]},
            "expectation": {"type": "string"},
            "tip": {"type": "string"},
        },
        "required": ["week", "expectation", "tip"],
        "additionalProperties": False,
    }
    return {
        "name": "build_routine",
        "description": "Return the AM/PM routine, glow-up timeline and share-card summary.",
        "strict": True,
        "input_schema": {
            "type": "object",
            "properties": {
                "am": {"type": "array", "items": step},
                "pm": {"type": "array", "items": step},
                "timeline": {"type": "array", "items": stop},
                "summary": {"type": "string"},
            },
            "required": ["am", "pm", "timeline", "summary"],
            "additionalProperties": False,
        },
    }

# ---------------------------------------------------------------- client


@lru_cache(maxsize=1)
def get_client() -> anthropic.Anthropic:
    # ~20s per call and no automatic retry, so a slow call falls back quickly.
    return anthropic.Anthropic(timeout=20.0, max_retries=0)


def model_fast() -> str:
    return os.getenv("MODEL_FAST", "claude-haiku-5-5")


def model_smart() -> str:
    return os.getenv("MODEL_SMART", "claude-sonnet-5-5")


def _tool_input(response, tool_name: str) -> dict:
    """Pull our tool's JSON out of Claude's answer."""
    if response.stop_reason == "refusal":
        raise LLMError("model refused", reason="invalid")
    for block in response.content:
        if block.type == "tool_use" and block.name == tool_name:
            return block.input
    raise LLMError(f"no {tool_name} call in response (stop_reason={response.stop_reason})", reason="invalid")


def _to_llm_error(error: Exception) -> LLMError:
    if isinstance(error, anthropic.RateLimitError):
        return LLMError(str(error), reason="quota")
    if isinstance(error, anthropic.APITimeoutError):
        return LLMError(str(error), reason="timeout")
    if isinstance(error, ValidationError):
        return LLMError(str(error), reason="invalid")
    return LLMError(str(error), reason="error")

# ---------------------------------------------------------------- the two calls


def extract_profile(text: str, quiz_profile: SkinProfile | None) -> SkinProfile:
    """Call 1: chat text (+ quiz answers) -> SkinProfile from the chat."""
    try:
        response = get_client().messages.create(
            model=model_fast(),
            max_tokens=800,
            system=EXTRACT_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": extract_user_message(text, quiz_profile)}],
            tools=[EXTRACT_TOOL],
            # Haiku 5.5 supports forcing the tool. Forced tool use needs thinking off.
            tool_choice={"type": "tool", "name": "extract_skin_profile"},
            thinking={"type": "disabled"},
            output_config={"effort": "low"},
        )
        return SkinProfile(**_tool_input(response, "extract_skin_profile"))
    except (anthropic.AnthropicError, ValidationError) as error:
        raise _to_llm_error(error) from error


def build_routine(profile: SkinProfile, mode: Mode, candidates: list[Product], tier: str = "complete") -> Routine:
    """Call 2: profile + mode + candidate products -> Routine."""
    try:
        response = get_client().messages.create(
            model=model_smart(),
            max_tokens=4000,
            system=routine_system_prompt(mode),
            messages=[{"role": "user", "content": routine_user_message(profile, mode, candidates, tier)}],
            tools=[routine_tool([p.id for p in candidates])],
            # Sonnet 5.5 rejects a forced tool_choice (400), so we use "auto" + strict
            # schema + "always answer in the build_routine format" in the prompt.
            # No tool call -> LLMError.
            tool_choice={"type": "auto"},
            output_config={"effort": "low"},
        )
        return Routine(**_tool_input(response, "build_routine"))
    except (anthropic.AnthropicError, ValidationError) as error:
        raise _to_llm_error(error) from error
