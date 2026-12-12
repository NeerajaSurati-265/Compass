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
  - Each reason must reference the user's own concern, in one friendly sentence.
  - No medical claims or guaranteed results.

### Guardrails (do in code, not just in the prompt)
- Validate every returned `product_id` against the catalog and drop unknown ids.
- If the LLM call fails or validation empties a routine, fall back to a **rule-based routine** (`backend/app/fallback.py`) so the demo never breaks.
- If the chat mentions severe symptoms (bleeding, infection, sudden severe rash, etc.), show the dermatologist notice prominently and still give only a gentle basic routine.
- Request timeouts (about 20s) and simple in-memory rate limiting per IP.
- Allow CORS for the frontend origin only.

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
  "image": "optional image URL from the product page"
}
```
Until the real catalog is filled in, use clearly fake placeholder entries named `PLACEHOLDER – ...`, and never present them as real products.

## API
| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | – | `{status: "ok"}` (used to warm Render before the demo) |
| GET | `/products` | – | catalog |
| POST | `/profile/extract` | `{text, quiz_profile?}` | `SkinProfile` |
| POST | `/routine` | `{profile, mode}` | `Routine` (with product details joined in) |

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
(Updated Dec 13: replaces the earlier light "beauty counter" direction.)
- **Dark editorial theme only.** No theme toggle. Style inspired by (not copied from) ashishtewari.in.
  - Background near-black `#0A0A0B`; surfaces `#131315` / `#1C1C1F` with hairline borders
  - Text off-white `#F4EFE9`, muted `#A39E98`
  - One warm accent: peach/orange `#FF9F6E` (dark text on it); sage `#9CC4A4` only as a quiet secondary
  - All pairs checked for WCAG AA. Tokens live in `frontend/src/index.css` under `@theme` (Tailwind v4 has no `tailwind.config`)
- **Type:** a refined serif for headings (Fraunces) with one italic accent word ("Find your skin's *compass* in 60 seconds"), a clean sans for body (Inter Tight). Self-hosted, 16px+ body.
- **Landing is a scrolling page:** hero with the two path buttons → numbered "How it works" (01 Swipe or chat · 02 Your skin profile · 03 Picks from Pilgrim's catalog · 04 Your routine) → feature highlights → short FAQ → footer disclaimer. Sticky header with a menu.
- **Numbered labels** like "01 / 08" on quiz cards, routine steps and tour steps.
- **Motion:** subtle scroll-reveal and smooth transitions; hover/tap lift on interactive elements; friendly empty states ("Your shelf is waiting ✨"); the "?" help button floats in a corner.
- Micro-delight: a jar progress fill, products dropping onto the shelf, a sparkle when the routine is ready, and playful loading lines ("Asking your pores nicely…", "Consulting the serum council…").
- Respect `prefers-reduced-motion`.
- Large tap targets (44px+), readable text and good contrast.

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
