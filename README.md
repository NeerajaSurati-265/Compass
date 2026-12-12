# Compass · a routine finder concept for Pilgrim

**Live demo:** https://compass-routine-finder.vercel.app
(The API runs on Render's free tier, which sleeps when idle. The first request can take up to a minute while it wakes; the site shows "Waking up the server…" while it waits.)

Compass is a playful, AI-powered skincare routine finder, imagined as **an addition to Pilgrim's website**. A visitor swipes through a quick skin quiz, or just describes their skin in their own words (Hinglish welcome). Compass then builds a personalised morning and night routine using **only products from Pilgrim's real catalog**, and explains why each product was picked.

> Compass is an independent concept prototype, not an official Pilgrim product.
> Not medical advice. Patch-test new products. See a dermatologist for persistent or severe skin issues.

<!-- Screenshots: replace the placeholders below -->
| Hero | Bento | Routine AM | Routine PM | Budget card |
|---|---|---|---|---|
| ![Hero](docs/screenshots/hero.png) | ![Bento](docs/screenshots/bento.png) | ![AM](docs/screenshots/routine-am.png) | ![PM](docs/screenshots/routine-pm.png) | ![Budget](docs/screenshots/budget.png) |

## Feature tour

| # | Feature | What it does |
|---|---|---|
| 01 | **Swipe quiz** | Eight cards ("Oily by noon", "Gets red or stings easily"…). Swipe right for "that's me", left for "not me", or use the buttons or arrow keys. A glowing jar fills as you go. |
| 02 | **Ask your skin** | A free-text box. The AI extracts your skin type and concerns and shows them as chips you can remove. You can skip the quiz entirely. |
| 03 | **Routine shelf** | Products drop onto a shelf in step order (cleanse → treat → moisturise → SPF), with an AM/PM toggle. Tap a product for its price, "why this is for you", how to use it and a link to its page on Pilgrim's site. |
| 04 | **Glow-up timeline** | A slider for weeks 1 → 2 → 4 → 8, each with realistic expectations and a tip. No promises. |
| 05 | **Mood / weather mode** | Humid, dry/cold, travel or lazy day (3 steps max). "Use my weather" reads your local weather from Open-Meteo and picks a mode. |
| 06 | **Share card** | Download a PNG or share the link. It contains no personal data. |
| 07 | **Guided tour + About** | A little compass mascot offers a spotlight tour, which works before you take the quiz because it uses a demo routine. The "?" button replays it, and About explains how the AI works. |
| 08 | **Budget** | "How much do you want to spend on your routine?" A slider with presets (₹800 · ₹1,500 · ₹3,000 · No limit) on the last quiz card and under the chat. You can also write "budget 1000" in the chat. The budget shapes the routine: Essentials, Standard or Complete ("Complete routine · ₹2,640 of ₹3,000"). |
| 09 | **Try something new ✨** | One real Pilgrim new launch that suits your skin, as an optional extra next to the routine (not in the total), plus a little "NEW" bottle in the corner listing every new launch. |
| ✨ | **Easter eggs** | Tap the mascot 5 times. Try every feature to earn the Explorer badge. |

## Architecture

```
 Browser (phone or desktop)
   │  React + Vite + TypeScript, Tailwind v4, Motion
   │  Hosted on Vercel  ·  no API keys in the frontend
   ▼
 FastAPI on Render  ───────────────────────────────────────────────┐
   │  CORS: the Vercel origin only · per-IP rate limit · 20s LLM timeouts
   │
   ├─ POST /profile/extract ──► fast model ──► SkinProfile (tool use / JSON schema, Pydantic-validated)
   │
   ├─ POST /routine
   │     1. symptom check (severe → gentle basic routine + dermatologist notice, no LLM)
   │     2. pre-filter catalog in Python (concerns × skin type × mode)
   │     3. smart model picks ONLY from those candidates ──► Routine
   │     4. guardrails in code: unknown ids and duplicates dropped, SPF moved to AM only, steps renumbered,
   │        one acid per routine, no retinoid + acid clash, lazy = max 3 steps, banned claim words
   │     5. empty or failed? ──► rule-based fallback routine
   │
   └─ GET /routine/demo  (fixed fallback routine for the tour, no LLM)
                                                                    │
   LLM provider switch (LLM_PROVIDER):                              │
     • gemini: default; the live demo runs on Gemini's free tier ◄──┤
     • claude: by design, Claude Haiku extracts and Sonnet builds ◄─┘
     The prompts, tool schemas, guardrails and fallback are the same for both.
```

### Budget
- The budget is a **one-time cost for the products** in the routine. A product used in AM and PM counts once.
- `prefilter` drops any single product priced above the budget. The routine prompt asks the model to keep the unique-product total within it, reusing the same cleanser and moisturiser.
- `backend/app/budget.py` then checks the total **in code**. Until the routine fits, it:
  1. drops mask → eye → toner
  2. shares one cleanser and one moisturiser across AM and PM
  3. swaps serums, then core products, for cheaper same-category ones, never creating an acid/retinol clash
  4. drops serums
- Cleanser, moisturiser and SPF are never dropped. The cheapest clash-free core set is ₹773. Below that, the response says `within_budget: false` and the summary says so kindly.
- The rule-based fallback uses the same function, and the `/routine` cache key includes the budget.

### Budget tiers
- The budget also decides how full the routine is: **Essentials** (≤ ₹1,000: core + 1 serum if it fits), **Standard** (≤ ₹2,000: + an AM serum and a different PM serum) or **Complete** (+ toner, night cream, an eye step for dark circles/fine lines, an optional weekly mask).
- The prompt names the tier; `backend/app/tiers.py` enforces it in code, topping up with the best-matching products from the pre-filtered catalog. Only products that match your concerns are ever added: if nothing relevant is left, Compass says you don't need to spend more.
- Lazy days, high sensitivity and severe symptoms always win over the tier (fewer, gentler steps).

### New launches
- Which products are new comes only from the real catalog snapshot's tags (Pilgrim's "New Launch" badge and "just-launched"), set by `build_products.py`. There's no guessing.
- `backend/app/new_launch.py` picks one in code (no extra AI call), checked against the routine for duplicates and ingredient clashes.

### Two-model split
- **Extraction** (chat text → skin profile) is a small, structured task. It uses the fast model, which keeps cost and latency low.
- **Routine building** (choosing and ordering products, writing reasons and the timeline) needs more reasoning. It uses the smarter model.
- The system is designed around Claude Haiku and Claude Sonnet. The public demo runs on Gemini's free tier so it costs nothing to keep live. Switching providers is one environment variable.

### Grounding and guardrails
- **Catalog-only picks:** the model only sees pre-filtered candidates, and every returned `product_id` is validated against `backend/data/products.json`. Unknown ids are dropped.
- **Structured output:** the models answer through tool use / JSON schemas validated by Pydantic, so there is no fragile JSON parsing.
- **Rule-based fallback:** if the LLM fails, times out, hits its quota, or validation empties a routine, a deterministic routine is returned. The UI labels it "Backup routine", and AI routines are labelled "Picked by AI".
- **Responsible AI:**
  - No medical claims: words like "cure" or "guaranteed" are filtered out.
  - Realistic timelines.
  - Severe-symptom keywords (bleeding, infection, eczema, burning…, including some Hinglish) trigger a prominent dermatologist notice and a gentle basic routine.
- **Privacy:** no accounts and no database. The share card holds no personal data. Location for "Use my weather" is rounded and only sent to Open-Meteo, never stored.
- **Cold starts:** the frontend warms `/health` on page load (60s timeout), and a request that times out while the server is waking is retried once. It never retries on 429.

## The catalog
`backend/data/products.json` holds 39 real Pilgrim products (cleansers, serums, moisturisers, sunscreens, eye care and more). It was built once from **Pilgrim's public store product feed** for this **non-commercial prototype**:

1. `backend/scripts/fetch_catalog.py` downloads the public feed once and saves a trimmed snapshot (`data/raw_catalog.json`).
2. `backend/scripts/build_products.py` turns the snapshot into the clean schema Compass uses (category, key ingredients, concerns, skin types, AM/PM, usage, product URL and image).

The app never calls Pilgrim's site at request time. Product names, prices, links and images come from that snapshot, so prices may drift from the live store.

## Run it locally

**Backend** (Python 3.12):
```bash
cd backend
python -m venv .venv && .venv/bin/pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env        # add GEMINI_API_KEY (or set LLM_PROVIDER=claude + ANTHROPIC_API_KEY)
.venv/bin/uvicorn app.main:app --reload --port 8000
env -u PYTHONPATH .venv/bin/pytest -q    # tests
```

**Frontend** (Node 20.19+ or 22.12+):
```bash
cd frontend
npm install
cp .env.example .env.local  # VITE_API_URL=http://localhost:8000
npm run dev                 # http://localhost:5173
npm run build               # type-check + production build
```

**Deploy:**
- **Frontend:** Vercel with root directory `frontend`, and `VITE_API_URL` set in the project's environment variables. It is read at build time.
- **Backend:** Render via `render.yaml`. Set `FRONTEND_ORIGIN` to the Vercel URL. Before a demo, open `/health` to wake the server.

## Limits
- It is a prototype, not a dermatologist. The recommendations are general and come from a snapshot of the catalog.
- Concerns and skin types for each product were derived from product titles, tags and descriptions, so some mappings are approximate.
- The free tiers have limits: Render sleeps when idle, Gemini has a daily quota (the backup routine covers this), and the API is rate-limited per IP.
- The rate limit and routine cache live in memory, so they reset whenever the server restarts.

## Next steps
- An **ingredient-clash checker** for products people already own.
- **A/B testing** quiz versus chat, to see which converts better.
- A **Chrome extension** that answers questions about whatever product page is open.

## Credits
Built by **Neeraja Surati**: [GitHub](https://github.com/NeerajaSurati-265) · LinkedIn <!-- TODO: add LinkedIn URL -->

---
Compass is an independent concept prototype, not an official Pilgrim product. It does not use Pilgrim's logo and is not affiliated with Pilgrim. Not medical advice. Patch-test new products. See a dermatologist for persistent or severe skin issues.
