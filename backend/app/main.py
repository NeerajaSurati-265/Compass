"""Compass API: routes, CORS, rate limit and logging.

Run locally (from backend/):  .venv/bin/uvicorn app.main:app --reload
"""

import logging
import os
import time
import uuid
from collections import OrderedDict, defaultdict, deque

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import llm
from app.budget import is_within_budget, unique_total
from app.catalog import get_by_id, load_products, prefilter
from app.fallback import DEMO_PROFILE, fallback_routine, gentle_routine
from app.guardrails import check_symptoms, clean_routine, is_empty
from app.new_launch import pick_new_launch
from app.tiers import finish_routine, pick_tier, tier_note
from app.models import (ExtractRequest, ExtractResponse, Mode, Product, Routine, RoutineOut,
                        RoutineRequest, SkinProfile, StepOut)

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("compass")

app = FastAPI(title="Compass API")

# ---- CORS: only our frontend may call the API from a browser.
origins = [o.strip() for o in os.getenv("FRONTEND_ORIGIN", "").split(",") if o.strip()]
if os.getenv("ENV") != "production":
    origins.append("http://localhost:5173")
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"],
                   allow_headers=["Content-Type"])

# ---- Rate limit: simple, in memory, per IP. Resets when the server restarts.
RATE_LIMIT = 20
RATE_WINDOW_SECONDS = 600
recent_requests: dict[str, deque] = defaultdict(deque)


def client_ip(request: Request) -> str:
    # Render sits behind a proxy, so the real IP is the first one in X-Forwarded-For.
    forwarded = request.headers.get("x-forwarded-for")
    return forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "?")


def over_limit(ip: str) -> bool:
    now = time.monotonic()
    times = recent_requests[ip]
    while times and now - times[0] > RATE_WINDOW_SECONDS:
        times.popleft()
    if len(times) >= RATE_LIMIT:
        return True
    times.append(now)
    return False


@app.middleware("http")
async def limit_and_log(request: Request, call_next):
    """Rate-limit POSTs, then log request id, route, status, time and source. Never the body."""
    request_id = uuid.uuid4().hex[:8]
    start = time.perf_counter()
    if request.method == "POST" and over_limit(client_ip(request)):
        response = JSONResponse(status_code=429, content={
            "detail": "Whoa, that's a lot of routines! Please take a short break and try again in a few minutes."})
    else:
        response = await call_next(request)
    ms = (time.perf_counter() - start) * 1000
    source = response.headers.get("x-compass-source", "-")
    reason = response.headers.get("x-compass-reason", "-")
    log.info("req=%s %s %s status=%s ms=%.0f source=%s reason=%s", request_id, request.method,
             request.url.path, response.status_code, ms, source, reason)
    return response


# ---- Routine cache: same (profile, mode) -> same AI routine, so switching modes back and
# forth doesn't spend model quota twice. Only AI routines are cached (a fallback after a
# quota error shouldn't stick). In memory, per server process; oldest entry goes first.
CACHE_SIZE = 200
routine_cache: OrderedDict[tuple[str, str], Routine] = OrderedDict()


def cache_get(key: tuple[str, str]) -> Routine | None:
    if key in routine_cache:
        routine_cache.move_to_end(key)       # recently used -> keep longer
        return routine_cache[key]
    return None


def cache_put(key: tuple[str, str], value: Routine) -> None:
    routine_cache[key] = value
    routine_cache.move_to_end(key)
    if len(routine_cache) > CACHE_SIZE:
        routine_cache.popitem(last=False)    # drop the least recently used


# ---- helpers

def merge_profiles(quiz: SkinProfile | None, chat: SkinProfile) -> SkinProfile:
    """Chat wins on conflicts (including the budget, if the chat mentions one); concerns from both are kept."""
    if quiz is None:
        return chat
    concerns = list(dict.fromkeys(chat.concerns + quiz.concerns))   # keep order, no duplicates
    return SkinProfile(
        skin_type=chat.skin_type or quiz.skin_type,
        concerns=concerns,
        sensitivity=chat.sensitivity if chat.sensitivity != "low" else quiz.sensitivity,
        notes=chat.notes or quiz.notes,
        needs_dermatologist=chat.needs_dermatologist or quiz.needs_dermatologist,
        budget_inr=chat.budget_inr if chat.budget_inr is not None else quiz.budget_inr,
    )


def to_output(routine: Routine, profile: SkinProfile, mode: Mode, needs_dermatologist: bool, source: str,
              severe: bool = False) -> RoutineOut:
    """Join product details (name, price, url, image) from products.json into every step,
    and add the tier, its note and the 'Try something new' pick (none of which cost an AI call)."""
    def join(steps):
        out = []
        for s in steps:
            p = get_by_id(s.product_id)
            out.append(StepOut(**s.model_dump(), name=p.name, price_inr=p.price_inr,
                               url=p.url, image=p.image, category=p.category, optional=p.category == "mask"))
        return out
    budget = profile.budget_inr
    return RoutineOut(am=join(routine.am), pm=join(routine.pm), timeline=routine.timeline,
                      summary=routine.summary, total_price_inr=unique_total(routine),
                      budget_inr=budget, within_budget=is_within_budget(routine, budget),
                      needs_dermatologist=needs_dermatologist, source=source,
                      tier="gentle" if severe else pick_tier(profile, mode),
                      tier_note=None if severe else tier_note(routine, profile, mode),
                      new_launch=pick_new_launch(routine, profile, mode, severe))


def json_with_source(model, source: str, reason: str = "-") -> JSONResponse:
    """The headers let the logging middleware record where the answer came from and why."""
    return JSONResponse(model.model_dump(mode="json"),
                        headers={"x-compass-source": source, "x-compass-reason": reason})


# ---- routes

@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/products", response_model=list[Product])
def products():
    return list(load_products())


@app.post("/profile/extract", response_model=ExtractResponse)
def extract(body: ExtractRequest):
    symptoms = check_symptoms(body.text)
    reason = "-"
    try:
        chat_profile = llm.extract_profile(body.text, body.quiz_profile)
        profile, source = merge_profiles(body.quiz_profile, chat_profile), "ai"
    except llm.LLMError as error:
        log.warning("extract failed (reason=%s), using quiz profile: %s", error.reason,
                    type(error.__cause__ or error).__name__)
        profile, source, reason = body.quiz_profile or SkinProfile(), "fallback", error.reason
    if symptoms != "none":
        profile = profile.model_copy(update={"needs_dermatologist": True})
    return json_with_source(ExtractResponse(profile=profile, source=source), source, reason)


@app.post("/routine", response_model=RoutineOut)
def routine(body: RoutineRequest):
    profile = body.profile
    symptoms = check_symptoms(body.text)
    needs_derm = profile.needs_dermatologist or symptoms != "none"

    # Severe symptoms: no AI, only a gentle basic routine and the dermatologist notice.
    if symptoms == "severe":
        result = to_output(gentle_routine(profile), profile, body.mode, True, "fallback", severe=True)
        return json_with_source(result, "fallback", "severe_symptoms")

    # The cached value is the checked routine, not the response, so needs_dermatologist
    # still comes from this request's own text. The key holds the whole profile, budget included.
    key = (profile.model_dump_json(exclude={"needs_dermatologist"}), body.mode)
    cached = cache_get(key)
    if cached:
        return json_with_source(to_output(cached, profile, body.mode, needs_derm, "ai"), "ai", "cache")

    try:
        built = llm.build_routine(profile, body.mode, prefilter(profile, body.mode), pick_tier(profile, body.mode))
        # Nothing usable from the model (e.g. only unknown ids) means the model failed: use the
        # fallback, don't let the tier top-up quietly build the whole routine and call it "ai".
        if is_empty(clean_routine(built, body.mode)):
            raise llm.LLMError("routine empty after guardrails", reason="invalid")
        cleaned = finish_routine(built, profile, body.mode)   # guardrails -> tier top-up -> budget
        cache_put(key, cleaned)
        result, reason = to_output(cleaned, profile, body.mode, needs_derm, "ai"), "-"
    except llm.LLMError as error:
        log.warning("routine failed (reason=%s), using fallback: %s", error.reason,
                    type(error.__cause__ or error).__name__)
        backup = fallback_routine(profile, body.mode)   # already through finish_routine
        result = to_output(backup, profile, body.mode, needs_derm, "fallback")
        reason = error.reason
    return json_with_source(result, result.source, reason)


@app.get("/routine/demo", response_model=RoutineOut)
def routine_demo():
    """Fixed demo routine for the guided tour. No LLM call, so it is instant and free."""
    result = to_output(fallback_routine(DEMO_PROFILE), DEMO_PROFILE, "default", False, "fallback")
    return json_with_source(result, "fallback", "demo")
