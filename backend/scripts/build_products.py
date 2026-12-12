"""Turn the raw Shopify snapshot into the small, clean catalog Compass uses.

    data/raw_catalog.json  (from fetch_catalog.py)  ->  data/products.json

Run from backend/:  .venv/bin/python scripts/build_products.py

Every field comes from the snapshot (title, tags, description). When the snapshot
has nothing to go on, we use a clearly counted default and print it in the report.
"""

import json
import re
from collections import Counter
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
RAW_PATH = DATA_DIR / "raw_catalog.json"
OUT_PATH = DATA_DIR / "products.json"

ALL_SKIN_TYPES = ["oily", "dry", "combination", "normal", "sensitive"]

# Category rules, checked in order (first match wins). Each rule looks at
# subcategory + product_type + title, lowercased. Order matters: an
# "Under Eye Serum" is eye care, a "Serum Sunscreen" is a sunscreen.
CATEGORY_RULES = [
    ("sunscreen", ["sunscreen", "spf"]),
    ("eye", ["under eye"]),
    ("mask", ["mask", "peeling solution"]),
    ("toner", ["toner", "mist"]),
    ("cleanser", ["face wash", "cleanser"]),
    ("serum", ["serum"]),
    ("moisturiser", ["moisturiser", "moisturizer", "cream", "creme", "gel"]),
]

# Tags that mean "new launch" in the snapshot (there is no published_at/created_at field).
# Only Pilgrim's "New Launch" product badge and the "just-launched" collection count.
# NOT used: "new-launch" (on 52% of all products, a sale/collection tag) and "pilgrim-newbies"
# (it includes long-standing products like the peeling solution).
NEW_TAGS = {"tag__new_New Launch", "just-launched"}

# Pilgrim concern tag -> Compass concerns (the Concern enum in app/models.py).
CONCERN_TAGS = {
    "acne-acne-scar": ["acne"],
    "Acne": ["acne"],
    "Acne Scar": ["acne"],
    "pigmentation-dull-skin": ["pigmentation", "dullness"],
    "Pigmentation & Dull Skin": ["pigmentation", "dullness"],
    "brightening-illuminating": ["dullness"],
    "brightening-alpha-arbutin": ["pigmentation"],
    "glow-with-vitamin-c": ["dullness"],
    "skin-oiliness": ["oiliness"],
    "Oiliness & Clogged Pores": ["oiliness", "large_pores"],
    "pore-care": ["large_pores"],
    "dark-circles": ["dark_circles"],
    "anti-ageing": ["fine_lines"],
    "Ageing": ["fine_lines"],
    "skin-dryness": ["dryness"],
    "Dry Skin": ["dryness"],
    "Dehydrated Skin": ["dryness"],
    "hydrating-hyaluronic-acid": ["dryness"],
    "exfoliation-tan-removal": ["uneven_texture", "pigmentation"],
}

# Clear words in the title/description -> Compass concerns.
CONCERN_KEYWORDS = {
    "acne": ["acne", "pimple", "breakout", "salicylic"],
    "oiliness": ["oil control", "oil-free", "oil balance", "oil-balance", "excess oil", "sebum"],
    "dryness": ["hydrat", "dry skin", "moisturis", "moisturiz", "ceramide"],
    "dullness": ["dull", "glow", "radian", "bright"],
    "pigmentation": ["dark spot", "pigment", "uneven skin tone", "tan", "kojic", "arbutin"],
    "sensitivity": ["sensitive", "soothing", "soothe", "calm", "redness", "barrier"],
    "fine_lines": ["fine line", "wrinkle", "retinol", "anti-ageing", "anti-aging", "firm"],
    "dark_circles": ["dark circle", "under eye", "puffiness"],
    "large_pores": ["pore"],
    "uneven_texture": ["texture", "exfoliat", "aha", "smoother skin"],
}

# Ingredient names we look for in the title/description (display name -> words).
INGREDIENTS = {
    "niacinamide": ["niacinamide"],
    "vitamin c": ["vitamin c", "kakadu", "ascorbic"],
    "hyaluronic acid": ["hyaluronic"],
    "retinol": ["retinol"],
    "salicylic acid": ["salicylic", "bha"],
    "glycolic acid": ["glycolic"],
    "AHA": ["aha"],
    "BHA": ["bha"],
    "squalane": ["squalane"],
    "ceramides": ["ceramide"],
    "korean rice water": ["rice water"],
    "red vine": ["red vine"],
    "caffeine": ["caffeine"],
    "kojic acid": ["kojic"],
    "alpha arbutin": ["arbutin"],
    "centella": ["centella", "cica"],
    "tea tree": ["tea tree"],
    "aloe vera": ["aloe"],
    "white lotus": ["white lotus"],
    "24k gold": ["24k gold"],
    "spf": ["spf"],
}

# Night-only rules. Retinol and leave-on acids make skin more sun-sensitive, so
# they go in the PM routine. Rinse-off cleansers with acids are fine any time.
RETINOID = {"retinol"}
ACIDS = {"AHA", "BHA", "salicylic acid", "glycolic acid"}
PM_TITLE_WORDS = ["night", "peeling"]

# Used only when the description has no "how to use" part (counted in the report).
GENERIC_USAGE = {
    "cleanser": "Massage onto damp face for 30–60 seconds, then rinse with water.",
    "toner": "Spray or pat onto clean skin before serum.",
    "serum": "Apply 2–3 drops to clean skin and gently pat in.",
    "moisturiser": "Apply a small amount evenly over face and neck after serum.",
    "sunscreen": "Apply generously as the last morning step; reapply every 2–3 hours outdoors.",
    "eye": "Gently roll or dab around the under-eye area.",
    "mask": "Apply to clean skin, leave on as directed on the pack, then rinse. Use 1–2 times a week.",
}

SIZE_PATTERN = re.compile(r"\b\d+(\.\d+)?\s*(ml|gm|g|kg|l)\b|\bpack of \d+\b", re.I)


def has_word(text, word):
    """Whole-word match ("aha" matches "AHA +" but not "ahead")."""
    return re.search(r"\b" + re.escape(word), text) is not None


def base_key(title):
    """Title without size words, so sizes of one product share a key."""
    title = SIZE_PATTERN.sub(" ", title.replace("&", " and ")).lower()
    return " ".join(re.findall(r"[a-z0-9]+", title))


def keep_cheapest_size(products):
    """One product per base title: the cheapest (all products in the snapshot are in stock)."""
    cheapest = {}
    for p in products:
        key = base_key(p["title"])
        if key not in cheapest or p["price"] < cheapest[key]["price"]:
            cheapest[key] = p
    return list(cheapest.values())


def pick_category(p):
    text = " ".join([*p["sub_categories"], p["product_type"], p["title"]]).lower()
    for category, words in CATEGORY_RULES:
        if any(word in text for word in words):
            return category
    return None


def pick_concerns(p):
    concerns = set()
    for tag in p["tags"]:
        concerns.update(CONCERN_TAGS.get(tag, []))
    text = (p["title"] + " " + p["short_description"]).lower()
    for concern, words in CONCERN_KEYWORDS.items():
        if any(has_word(text, w) for w in words):
            concerns.add(concern)
    return sorted(concerns)


def pick_skin_types(p):
    """Read the "Suitable for: ..." line. Returns (skin_types, used_default)."""
    match = re.search(r"suitable for:?\s*(?:for\s+)?(.{0,60}?\b(?:skin|types?)\b)", p["short_description"], re.I)
    if not match:
        return ALL_SKIN_TYPES, True
    phrase = match.group(1).lower()
    if "all skin" in phrase:
        return ALL_SKIN_TYPES, False
    found = [t for t in ALL_SKIN_TYPES if t in phrase]
    return (found, False) if found else (ALL_SKIN_TYPES, True)


def pick_time_of_day(p, category, ingredients):
    if category == "sunscreen":
        return ["am"]
    if RETINOID & set(ingredients) or any(w in p["title"].lower() for w in PM_TITLE_WORDS):
        return ["pm"]
    if ACIDS & set(ingredients) and category != "cleanser":
        return ["pm"]
    return ["am", "pm"]


def pick_ingredients(p):
    text = (p["title"] + " " + p["short_description"]).lower()
    return [name for name, words in INGREDIENTS.items() if any(has_word(text, w) for w in words)]


def pick_usage(p, category):
    """Returns (usage, used_default)."""
    match = re.search(r"how to use:?\s*(.{20,200}?[.!])", p["short_description"], re.I)
    if match:
        return match.group(1).strip(), False
    return GENERIC_USAGE[category], True


def main():
    raw = json.loads(RAW_PATH.read_text())["products"]
    skincare = [p for p in raw if p["main_category"] == "Skincare"]
    dropped_body = [p["title"] for p in skincare if "body" in p["title"].lower()]
    face = [p for p in skincare if "body" not in p["title"].lower()]
    unique = keep_cheapest_size(face)

    products, skipped = [], []
    default_skin, default_usage, no_concerns = [], [], []
    for p in unique:
        category = pick_category(p)
        if category is None:
            skipped.append(p["title"])
            continue
        skin_types, skin_default = pick_skin_types(p)
        usage, usage_default = pick_usage(p, category)
        concerns = pick_concerns(p)
        ingredients = pick_ingredients(p)
        products.append({
            "id": p["handle"],
            "name": p["title"],
            "category": category,
            "price_inr": round(p["price"]),
            "key_ingredients": ingredients,
            "concerns": concerns,
            "skin_types": skin_types,
            "time_of_day": pick_time_of_day(p, category, ingredients),
            "usage": usage,
            "url": p["url"],
            "image": p["image_url"],
            "is_new": bool(NEW_TAGS & set(p["tags"])),
        })
        if skin_default:
            default_skin.append(p["title"])
        if usage_default:
            default_usage.append(p["title"])
        if not concerns:
            no_concerns.append(p["title"])

    products.sort(key=lambda x: (x["category"], x["price_inr"]))
    OUT_PATH.write_text(json.dumps(products, indent=2, ensure_ascii=False) + "\n")

    print(f"raw: {len(raw)}  skincare: {len(skincare)}  body dropped: {len(dropped_body)}  "
          f"after size dedupe: {len(unique)}  written: {len(products)} -> {OUT_PATH.name}")
    print("\nPer category:")
    for name, count in Counter(p["category"] for p in products).most_common():
        print(f"  {name}: {count}")
    print("\nPer concern:")
    for name, count in Counter(c for p in products for c in p["concerns"]).most_common():
        print(f"  {name}: {count}")
    new = [p["name"] for p in products if p["is_new"]]
    print(f"\nNew launches (tags {sorted(NEW_TAGS)}): {len(new)}")
    for t in new:
        print("  -", t)
    print(f"\nSkipped (no category fits): {len(skipped)}")
    for t in skipped:
        print("  -", t)
    print(f"\nDEFAULT skin_types = all five (no 'Suitable for' line): {len(default_skin)}")
    for t in default_skin:
        print("  -", t)
    print(f"\nDEFAULT usage = generic line for the category (no 'how to use' in snapshot): "
          f"{len(default_usage)} of {len(products)}")
    print(f"\nTODO no concerns found: {len(no_concerns)}")
    for t in no_concerns:
        print("  -", t)


if __name__ == "__main__":
    main()
