# Compass — AI Skincare Routine Finder (concept for Pilgrim)

## What this is
Compass is a playful, AI-powered routine finder built as a concept add-on for Pilgrim's website. A visitor answers a swipe-style skin quiz (or just describes their skin in their own words), and Compass builds a personalised AM/PM routine using **only products from Pilgrim's real catalog**, explaining why each product was picked.

It is being built for Pilgrim's AI Intern application, which asks for an AI project with a **live link**. The goals are to:
- Show I can build and ship a working AI prototype fast (2-day build)
- Show solid prompt design, structured LLM output and grounding (no hallucinated products)
- Show I understand Pilgrim's products and customers
- Be fun enough that a reviewer *wants* to keep clicking

Pitch it as **an addition to their site**, not as something Pilgrim is missing.

## Hard rules for Claude Code
- **Do NOT `git commit` or `git push`.** Only change files locally. I review in VS Code and commit myself.
- Never put the Anthropic API key in frontend code. All LLM calls go through the backend.
- The AI may only recommend products whose `id` exists in `backend/data/products.json`. Validate this server-side and drop anything unknown.
- Don't invent product data. If the catalog is missing something, leave a `TODO` and tell me.
- Mobile-first: the reviewer may open the link on a phone.
- Keep the scope to the features below. Ask before adding new ones.

## Branding and honesty
- The footer must say: "Compass is an independent concept prototype, not an official Pilgrim product."
- Don't copy Pilgrim's logo or claim to be Pilgrim. Name the product, for example: "Compass · a routine finder concept for Pilgrim".
- Product names, prices and links come from the catalog file. Product links point to Pilgrim's real product pages.
- Show a small notice: "Not medical advice. Patch-test new products. See a dermatologist for persistent or severe skin issues."

## Tech stack
| Layer | Choice | Why |
|---|---|---|
| Frontend | React + Vite + TypeScript | Fast to build, easy to deploy |
| Styling | Tailwind CSS | Quick, consistent styling |
| Animation | Framer Motion | Swipe cards, shelf drops, transitions |
| Share card | `html-to-image` | Client-side PNG export |
| Backend | Python + FastAPI | My strongest backend stack |
| LLM | Anthropic Claude API (`anthropic` Python SDK) | Structured output via tool use |
| Validation | Pydantic v2 | Validates request bodies and LLM output |
| Weather (optional) | Open-Meteo API (free, no key) | Auto-detect humid/dry/cold days |
| Deploy | Frontend → Vercel, Backend → Render (free tier) | Live link in minutes |

Models (set in `.env`):
- `MODEL_FAST=claude-haiku-5-5` for chat profile extraction
- `MODEL_SMART=claude-sonnet-5-5` for routine building

## Features (all in scope)

### 1. Swipe skin quiz
- 6–8 cards. Swipe right = "that's me", left = "not me" (with tap buttons for accessibility).
- Example cards: "Oily by noon", "Feels tight after washing", "Gets red or stings easily", "Dark spots or uneven tone", "Breakouts often", "Fine lines bother me", "Dull, tired-looking skin", "Under-eye puffiness".
- A progress bar shaped like a glowing jar fills as they go.
- Output: a `SkinProfile` (see Data models).

### 2. "Ask your skin" chat
- A free-text box: "Tell me how your skin feels lately…" (e.g. "my skin looks dull after exams and my T-zone gets oily").
- The backend extracts concerns and skin type into a `SkinProfile` and merges it with the quiz answers (chat wins on conflicts).
- Show the extracted tags back as chips ("dullness", "oily T-zone") so the AI feels visible and editable. Users can remove a chip.
- This is the core AI feature, so make it prominent. Users can skip the quiz and only chat.

### 3. Build-your-routine shelf
- Products animate down onto a virtual bathroom shelf in order: AM (cleanse → treat → moisturise → SPF) and PM.
- There is an AM/PM toggle.
- Tapping a product opens a card with its name, price, a one-line "why this is for you" reason tied to their concerns, how to use it and a link to the product page.
- This is the explainable-recommendation part.

### 4. Glow-up timeline
- A slider: Week 1 → Week 2 → Week 4 → Week 8.
- Each stop shows what to expect ("Week 2: skin feels more hydrated") and one tip.
- Generated in the same LLM call as the routine. Keep the expectations realistic and never promise results.

### 5. Mood / weather mode
- Chips: "Humid day", "Dry/cold day", "Travel day", "Lazy day (3 steps max)".
- Optional "Use my weather" button: browser geolocation → Open-Meteo → maps humidity/temperature to a mode.
- Changing the mode re-runs the routine builder with a `mode` field; the shelf re-animates.

### 6. Shareable routine card
- A pretty card: "My Compass routine ✨", the user's top concerns, AM/PM product names and a footer with the Compass URL.
- "Download" (PNG via `html-to-image`) and "Share" (Web Share API where supported, otherwise copy link).
- Store no personal data in it.

### 7. Guided tour + About
- **Guided tour (coach marks):** on the first visit, a small friendly mascot (an original character, such as a little compass with a face) offers "Want a quick tour?" with [Show me] and [I'll explore].
  - The tour spotlights one element at a time (dims the rest, highlights the button) with a short, playful tooltip and Next / Back / Skip.
  - Stops: quiz button → chat box → concern chips → AM/PM toggle → a product on the shelf → glow-up timeline → mood chips → share card → "?" help button.
  - Steps that need a routine use a **demo routine** (built from the fallback), so the tour works before the user takes the quiz.
  - Remember "tour done" in `localStorage` (wrapped in try/catch). The tour can be replayed any time from the "?" button.
  - Build it as a small custom component (`TourProvider` + `TourStep`) or use `react-joyride` if it's faster.
- **About page/modal** (opened from the header or the "?" button):
  - "What is Compass?" in 2 lines
  - "How to explore": an illustrated list of every feature with an icon and one line each, plus a "Try it" link that jumps to that feature
  - "How the AI works": a simple 4-step diagram (your words → skin profile → picks from Pilgrim's catalog only → explained routine). It's reviewer-friendly and shows the grounding.
  - "Built by Neeraja Surati" with GitHub and LinkedIn links
  - The disclaimer and the not-medical-advice note
- **Easter eggs** (small and optional, to reward exploring): e.g. tapping the mascot 5 times makes it spin and say "You found me! ✨". An "Explorer" badge appears after the user has tried every feature (tracked in state).

### 8. Budget ("How much do you want to spend on your routine?")
- The budget is a **one-time cost for the products** in the routine (not a monthly spend). A product used in AM and PM counts once.
- Quiz: a final card "How much do you want to spend on your routine?" with a slider (₹500–₹5,000, step 100) and presets ₹800 · ₹1,500 · ₹3,000 · "No limit". (₹800 because the cheapest clash-free core set, cleanser + moisturiser + SPF, is ₹773.)
- Chat: the same budget control under the chat box; "budget 1000" written in the chat is also picked up by extraction.
- The budget shows as a removable chip with the concern chips (removing it = no limit).
- Routine page: "Complete routine · ₹2,640 of ₹3,000" above a peach meter ("Total ₹X of ₹Y budget", sage tick if within budget, a gentle note if not). The share card shows the total.
- Core steps (cleanser, moisturiser, sunscreen) are never dropped for budget. If even the cheapest core set is over, Compass keeps it and says so kindly.
- **Tiers: the budget shapes the routine, not just caps it** (`backend/app/tiers.py`):
  - **Essentials** (≤ ₹1,000): cleanser, moisturiser, SPF, + 1 serum if a relevant one fits.
  - **Standard** (₹1,001–2,000): + an AM serum and a different PM treatment serum.
  - **Complete** (> ₹2,000 or no limit): + toner, AM/PM serums for different concerns, a night cream if one fits, an eye product only for dark_circles/fine_lines, and a weekly mask marked "optional".
  - Aim to use ~60–100% of the budget, but only with products that match the user's concerns and skin type; never pad. If nothing relevant is left: "you don't need to spend more".
  - Lazy/travel days and high sensitivity cap at Essentials; the severe-symptom routine is "gentle" and never shaped. Clash rules and budget fitting always hold.

### 9. Try something new ✨ (new launches)
- New launches come from REAL data only: `scripts/build_products.py` sets `is_new` from the snapshot tags `tag__new_New Launch` (Pilgrim's "New Launch" badge) and `just-launched`. Not used: `new-launch` (on 52% of products, a sale/collection tag) and `pilgrim-newbies` (includes long-standing products). There is no published/created date in the snapshot. 5 products are new.
- `backend/app/new_launch.py` picks one in code (no extra AI call): matches the concerns and skin type, isn't in the routine, keeps the clash rules with the routine, no acids/retinoids for high sensitivity, none on lazy days or for severe symptoms. `null` when nothing fits.
- It's an optional extra, NOT part of the routine or the budget total ("+₹X"). UI: a "Try something new ✨" card under the shelf (NEW sticker, image, name, reason, price, "View on Pilgrim ↗"), "Trying next: ..." on the share card, a tour stop and an About row.
- **NEW corner widget** (bottom-left, opposite "?"): a small wiggling bottle (52px on phones) that opens a mini card of all new launches, sorted by the user's concerns once known (the routine's pick first). It hides while scrolling down, during the tour, and whenever it would cover a button, link, tab or the footer; × hides it for the session; static for reduced motion; only shown if new launches exist.

### Explicitly out of scope
Ingredient detective, user accounts, login, payments, cart, a database, analytics.

## User flow
```
Landing (hook: "Find your skin's compass in 60 seconds")
  → Choose: [Swipe quiz]  or  [Just tell me about your skin]
  → (optional) chat refines the profile → concern chips
  → "Building your routine…" (fun loading lines)
  → Routine shelf (AM/PM) + product reason cards
  → Glow-up timeline
  → Mood/weather mode chips (re-generates)
  → Share card
```

## AI design

### Call 1: profile extraction (`MODEL_FAST`)
- Input: chat text + current quiz profile.
- Use **tool use** with a strict JSON schema (`extract_skin_profile`) so output is always parseable.
- Concerns must come from a fixed enum (below). Map anything else to the nearest one, or drop it.

### Call 2: routine builder (`MODEL_SMART`)
- Pre-filter the catalog in Python first: keep products whose `concerns` overlap with the profile and whose `skin_types` match. Send only those candidates (keeps prompts small and grounded).
- Input: `SkinProfile`, `mode`, candidate products (id, name, category, key ingredients, concerns, usage).
- Use tool use (`build_routine`) returning `Routine`.
- System prompt rules:
  - Recommend ONLY product ids from the provided list.
  - Order steps correctly. SPF goes in AM only.
  - Avoid known clashes in the same routine (e.g. retinol + AHA/BHA at the same time; suggest alternate nights instead).
  - If sensitivity is high, keep it to fewer, gentler products.
  - "Lazy day" mode means at most 3 steps per routine.
  - Budget: the combined price of all UNIQUE products across AM+PM must stay within `budget_inr` (how much the shopper wants to spend on the routine, one-time). Reuse the same cleanser/moisturiser AM and PM; if too tight, pick the cheapest sensible set and say so in the summary. Candidates include `price_inr`.
  - Tier: the user message names the tier and its target steps (`tiers.TARGETS`). Use ~60–100% of the budget, only with relevant products; never pad.
  - Each reason must reference the user's own concern, in one friendly sentence.
  - No medical claims or guaranteed results.

### Guardrails (do in code, not just in the prompt)
- Validate every returned `product_id` against the catalog and drop unknown ids.
- If the LLM call fails or validation empties a routine, fall back to a **rule-based routine** (`backend/app/fallback.py`) so the demo never breaks.
- If the chat mentions severe symptoms (bleeding, infection, sudden severe rash, etc.), show the dermatologist notice prominently and still give only a gentle basic routine.
- Request timeouts (about 20s) and simple in-memory rate limiting per IP.
- Allow CORS for the frontend origin only.
- Budget (`backend/app/budget.py`): `prefilter` drops any single product above the budget; after the routine is cleaned, `fit_budget` computes the unique-product total in code and, until it fits: drops mask → eye → toner, shares one cleanser/moisturiser across AM/PM, swaps serums then core products for cheaper same-category ones (no new acid/retinol clash, none for high sensitivity), then drops serums. The fallback routine uses the same function. The gentle (severe-symptom) routine is not swapped but reports `within_budget` honestly. The `/routine` cache key includes the budget. Non-core swaps must still match a concern and never turn two serums into the same one.
- Tiers (`backend/app/tiers.py`): every routine (AI or fallback) goes `clean_routine` → `shape_to_tier` (drop categories the tier doesn't use, top up empty slots with the best relevant, clash-free product, preferring ones that fit the budget) → `fit_budget` → `clean_routine`. If the model's own answer is empty after the guardrails, that's still a model failure (fallback), not something the top-up hides.

## Data models (Pydantic)
```python
Concern = Literal["acne", "oiliness", "dryness", "dullness", "pigmentation",
                  "sensitivity", "fine_lines", "dark_circles", "large_pores", "uneven_texture"]
SkinType = Literal["oily", "dry", "combination", "normal", "sensitive"]
Mode = Literal["default", "humid", "dry_cold", "travel", "lazy"]

class SkinProfile(BaseModel):
    skin_type: SkinType | None
    concerns: list[Concern]
    sensitivity: Literal["low", "medium", "high"] = "low"
    notes: str | None = None          # short summary from chat
    needs_dermatologist: bool = False # set by code (symptom check), never by the model
    budget_inr: int | None = None     # how much to spend on the routine (one-time), clamped 300–10,000; None = no limit

class RoutineStep(BaseModel):
    step: int
    product_id: str
    reason: str                       # why it fits this user
    how_to_use: str

class TimelineStop(BaseModel):
    week: Literal[1, 2, 4, 8]
    expectation: str
    tip: str

class Routine(BaseModel):
    am: list[RoutineStep]
    pm: list[RoutineStep]
    timeline: list[TimelineStop]
    summary: str                      # one line for the share card

class RoutineOut(BaseModel):          # API response: Routine + product details joined in
    am: list[StepOut]; pm: list[StepOut]; timeline: list[TimelineStop]; summary: str
    total_price_inr: int              # unique products, counted once
    budget_inr: int | None            # echoed back
    within_budget: bool | None        # None when there is no budget
    needs_dermatologist: bool
    source: Literal["ai", "fallback"]
    tier: Literal["essentials", "standard", "complete", "gentle"] | None
    tier_note: str | None             # e.g. "you don't need to spend more"
    new_launch: NewLaunchOut | None   # product details + reason; not in the routine or its total
# StepOut also has optional: bool (the weekly mask); Product has is_new: bool
```

## Running tests
- Run tests with: env -u PYTHONPATH .venv/bin/pytest -q (ROS on PYTHONPATH breaks pytest). Run from `backend/`.

## Product catalog: `backend/data/products.json`
I fill this in by hand from Pilgrim's website (about 20–30 products across cleansers, serums, moisturisers, sunscreens and eye care). Schema:
```json
{
  "id": "string-slug",
  "name": "Exact product name from Pilgrim's site",
  "category": "cleanser | toner | serum | moisturiser | sunscreen | eye | mask",
  "price_inr": 0,
  "key_ingredients": ["..."],
  "concerns": ["acne", "dullness"],
  "skin_types": ["oily", "combination"],
  "time_of_day": ["am", "pm"],
  "usage": "short how-to",
  "url": "https://... real product page",
  "image": "optional image URL from the product page",
  "is_new": false
}
```
Until the real catalog is filled in, use clearly fake placeholder entries named `PLACEHOLDER – ...`, and never present them as real products.

## API
| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | – | `{status: "ok"}` (used to warm Render before the demo) |
| GET | `/products` | – | catalog |
| POST | `/profile/extract` | `{text, quiz_profile?}` | `SkinProfile` |
| POST | `/routine` | `{profile, mode, text?}` | `RoutineOut` (product details joined in, `total_price_inr`, `budget_inr`, `within_budget`) |
| GET | `/routine/demo` | – | fixed fallback routine for the guided tour (no LLM) |

## Folder structure
```
compass/
├── CLAUDE.md
├── README.md                 # what it is, screenshots, architecture, live link
├── frontend/
│   ├── src/
│   │   ├── pages/            # Landing, Quiz, Chat, Routine
│   │   ├── components/       # SwipeCard, JarProgress, ConcernChips, Shelf,
│   │   │                     # ProductCard, GlowTimeline, ModeChips, ShareCard,
│   │   │                     # Tour (TourProvider, TourStep), AboutModal, Mascot, HelpButton
│   │   ├── lib/api.ts        # typed fetch wrappers
│   │   └── types.ts          # mirrors the Pydantic models
│   └── .env.example          # VITE_API_URL
└── backend/
    ├── app/
    │   ├── main.py           # FastAPI app, routes, CORS
    │   ├── llm.py            # Claude calls, tool schemas, prompts
    │   ├── catalog.py        # load, filter, validate products
    │   ├── fallback.py       # rule-based routine
    │   ├── weather.py        # (optional) Open-Meteo mapping, or do it client-side
    │   └── models.py         # Pydantic models
    ├── data/products.json
    ├── tests/                # pytest: catalog validation, fallback, id filtering
    ├── requirements.txt
    └── .env.example          # ANTHROPIC_API_KEY, MODEL_FAST, MODEL_SMART, FRONTEND_ORIGIN
```

## Design direction
(Updated Dec 13: light by day, dark only for the night routine. A fuller, playful pass inspired by sites like ashishtewari.in and jackiezhang.co.za; copy nothing.)
- **Light by default, dark at night.**
  - Landing, quiz, chat, About and the AM routine are light.
  - When the routine's AM/PM toggle switches to PM, the whole page cross-fades to the dark theme (night sky, stars) in about 500ms. It switches back on AM, and instantly with reduced motion.
  - How it works: one `data-theme="dark"` attribute on `<html>` (set in `App.tsx`, `useDayNightTheme`) overrides the colour variables in `frontend/src/index.css`. Tailwind v4 keeps its theme tokens in `@theme`; there is no `tailwind.config`.
- **Palette:** original, and in harmony with Pilgrim's clean white and aqua site. It uses no Pilgrim logo, fonts or assets.
  - Token names keep one meaning in both themes: `ink` = page background, `paper` = main text, `accent` = filled buttons, `accent-ink` = accent-coloured text, `on-accent` = text on any fill.
  - Day:
    - Backgrounds and text: cream `#FBF8F3`, white cards, raised `#F2EEE7`, lines `#E2DBD0`, text `#1B2224`, muted `#5C6366`.
    - Accents: aqua `#3CC2BC` fill, deep teal `#0B6B67` text, peach `#FF9F6E` as the warm secondary (stickers, ribbon, budget meter, confetti), warm text `#A8461B`, sage text `#3B7349`.
  - Night: the dark editorial palette. Backgrounds `#0A0A0B` / `#131315` / `#1C1C1F`, text `#F4EFE9`, muted `#A39E98`, peach accent `#FF9F6E`, sage `#9CC4A4`.
  - **Contrast (WCAG AA), checked in both themes with a token script plus axe on the rendered pages:**
    - Day: text 15.2:1, muted ≥ 5.3, teal ≥ 5.5, warm ≥ 5.1, sage ≥ 4.9.
    - On fills: `on-accent` `#10191A` is 8.2:1 on aqua, 8.9:1 on peach, 9.2:1 on sage.
    - Night: text 17.3:1, muted ≥ 6.4.
  - Text always sits on a solid surface or behind a scrim, never directly on photos or effects.
- Effects in both themes:
  - Grain, blobs, snowflakes, shadows and the hero scrim read theme variables (`--grain-opacity`, `--blob-a/b/c`, `--fx-snow`, `--shadow-photo`, `--scrim`).
  - Product photos sit on white tiles.
  - The mascot and the big compass are dark "objects" in both themes.
  - The share card follows the current theme.
- The Compass wordmark, mascot and the "independent concept prototype" footer (a bordered pill) stay prominent.
- **Type:** a refined serif for headings (Fraunces) with one italic accent word ("Find your skin's *compass* in 60 seconds"), a clean sans for body (Inter Tight). Self-hosted, 16px+ body. Prices use the sans (Fraunces' 1 looks like an l).
- **Landing** (full-bleed, fills 375px and 1440px):
  - Hero fills the first screen: real product photos from `GET /products` float around the headline (mixed sizes and tilts, slow drift, parallax on mouse and on device tilt where no permission prompt is needed, draggable, tap for the name; 12 on phones, 16 on desktop in the side columns). A big compass whose needle follows the cursor (scroll on touch) and swings to the Start button on hover/focus. Draggable die-cut stickers ("Sunscreen skipper", "Night owl skin", "Humid Mumbai", "Exam-week glow").
  - Two tilted marquee ribbons of ingredients and concerns from the catalog, scrolling in opposite directions (pause on hover).
  - Numbered "How it works" (01–04), a **bento grid** of features with tiny live previews (each opens its feature), giant outlined words (GLOW, ROUTINE, COMPASS) that fill with peach on scroll, and a short FAQ.
- **Routine page:** a light dawn sky (AM) or a starry night (PM, with the page in the dark theme) behind everything, crossfading on toggle. Mood effects: humid → droplets, dry/cold → snowflakes, travel → plane/suitcase stickers, lazy → a sleepy mascot with "zzz". Confetti when a routine lands. Two columns on desktop.
- **Juicy quiz:** ✨ (right) / 🙅 (left) bursts, `navigator.vibrate(15)` where supported, a budget card last.
- **Sticker chips:** concern chips look like tilted die-cut stickers you can drag a little (they snap back).
- **Texture:** a subtle film-grain overlay and soft drifting colour blobs so black never looks flat.
- **Numbered labels** like "01 / 09" on quiz cards, routine steps and tour steps.
- **Motion rules:** transform/opacity only, capped particle counts, offscreen loops paused, everything static for `prefers-reduced-motion`. Targets: Lighthouse mobile performance ≥ 80, accessibility ≥ 90.
- Micro-delight: a jar progress fill, products dropping onto the shelf, confetti when the routine is ready, and playful loading lines ("Asking your pores nicely…", "Consulting the serum council…").
- Large tap targets (44px+), readable text and good contrast; the "?" help button floats in a corner and slides away while scrolling down.

## Build plan (2 days)
**Day 1 (Dec 13): working core**
1. Scaffold the frontend and backend, plus `.env.example` files
2. Catalog loader, placeholder data, and `/products`
3. `/profile/extract` and `/routine` with tool use, validation and fallback
4. Swipe quiz → chat → concern chips → routine shelf with product cards
5. Deploy both ends once and confirm the live link works end to end

**Day 2 (Dec 14): delight and polish**
6. Glow-up timeline
7. Mood/weather mode chips (+ optional geolocation)
8. Share card download/share
9. Animations, loading lines, mobile polish, footer disclaimer
9b. Guided tour (with demo routine), About modal, mascot easter egg, Explorer badge
10. Fill in the real catalog, pytest tests, README with architecture and screenshots
11. Final deploy; hit `/health` before the interview to wake Render

## Interview talking points
- Grounding: the AI can only pick from Pilgrim's catalog, product ids are validated in code, and there's a rule-based fallback.
- Structured output via tool use and Pydantic, so there's no fragile JSON parsing.
- Two-model split: a fast model for extraction and a smarter model for reasoning, which keeps cost and latency down.
- Explainability: every product shows why it was chosen for this user.
- Responsible AI: no medical claims, a dermatologist nudge for severe cases, no personal data stored.
- Next steps: an ingredient-clash checker, A/B testing quiz vs chat conversion, and turning it into a Chrome extension that answers questions about whatever site is open.
