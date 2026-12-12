"""Download Pilgrim's public Shopify product feed ONCE and save a trimmed snapshot.

Run:  .venv/bin/python scripts/fetch_catalog.py
  or: .venv/bin/python scripts/fetch_catalog.py --from-file feed.json
      (build the snapshot from a feed page you already saved, e.g. with curl,
       if the store answers 429 Too Many Requests; no request is made)

The app never calls Pilgrim's site at request time; it only reads data/catalog.json.
"""

import html
import json
import re
import sys
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import date
from pathlib import Path

STORE_URL = "https://discoverpilgrim.com"
PAGE_SIZE = 250
FEED_URL = STORE_URL + "/products.json?limit=" + str(PAGE_SIZE) + "&page={page}"
USER_AGENT = "Compass-prototype/0.1 (one-time catalog snapshot for a personal demo)"
DELAY_SECONDS = 1.5
OUT_PATH = Path(__file__).resolve().parent.parent / "data" / "raw_catalog.json"

EXCLUDE_TAGS = {"hidden-product", "SEARCHANISE_IGNORE", "upsell-product"}
MERCH_WORDS = ["gift", "tote", "merch", "pouch", "voucher"]
BUNDLE_WORDS = ["combo", "kit", "set of", "pack of", "regime"]


def fetch_page(page, tries=2):
    """Fetch one page. If the store says 429 (too many requests), wait and try again."""
    request = urllib.request.Request(FEED_URL.format(page=page), headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    for attempt in range(1, tries + 1):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                return json.load(response)["products"]
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == tries:
                raise
            wait = int(error.headers.get("Retry-After") or 30 * attempt)
            print(f"page {page}: 429 Too Many Requests, waiting {wait}s")
            time.sleep(wait)


def fetch_all_products():
    """Fetch pages until Shopify returns an empty list.

    A page with fewer than PAGE_SIZE products is the last one, so we stop there
    too and skip the extra request that would only return an empty list.
    """
    products = []
    page = 1
    while True:
        batch = fetch_page(page)
        print(f"page {page}: {len(batch)} products")
        if not batch:
            return products
        products.extend(batch)
        if len(batch) < PAGE_SIZE:
            return products
        page += 1
        time.sleep(DELAY_SECONDS)


def has_word(text, words):
    """True if any word/phrase appears in text as a whole word (so 'kit' does not match 'kitchen')."""
    return any(re.search(r"\b" + re.escape(word) + r"\b", text) for word in words)


def exclusion_reason(product):
    """Return why a product is dropped, or None if we keep it."""
    tags = set(product["tags"])
    text = " ".join([product["title"], product["product_type"], *product["tags"]]).lower()
    if tags & EXCLUDE_TAGS:
        return "hidden/upsell tag"
    if product["product_type"].lower() == "accessories" or has_word(text, MERCH_WORDS):
        return "gift/merch"
    if has_word(text, BUNDLE_WORDS):
        return "combo/kit/set"
    if not any(v["available"] for v in product["variants"]):
        return "out of stock"
    return None


def strip_html(raw, limit=400):
    """HTML -> plain text, drop shelf-life boilerplate, cut to about `limit` characters."""
    text = re.sub(r"<[^>]+>", " ", raw or "")
    text = html.unescape(text)
    text = re.sub(r"(Shelf life|Country of Origin)\s*:[^.]*?(?=(Shelf life|Country of Origin|$))", " ", text, flags=re.I)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > limit:
        text = text[:limit].rsplit(" ", 1)[0] + "…"
    return text


def trim(product):
    """Keep only the fields Compass needs. Price comes from the cheapest in-stock variant."""
    in_stock = [v for v in product["variants"] if v["available"]]
    cheapest = min(in_stock, key=lambda v: float(v["price"]))
    compare_at = cheapest.get("compare_at_price")
    tags = product["tags"]
    main = [t.removeprefix("MAINCATEGORY_") for t in tags if t.startswith("MAINCATEGORY_")]
    subs = [t.removeprefix("SUBCATEGORY_") for t in tags if t.startswith("SUBCATEGORY_")]
    return {
        "id": product["id"],
        "handle": product["handle"],
        "title": product["title"],
        "product_type": product["product_type"],
        "tags": tags,
        "main_category": main[0] if main else "",
        "sub_categories": subs,
        "short_description": strip_html(product["body_html"]),
        "price": float(cheapest["price"]),
        "compare_at_price": float(compare_at) if compare_at else None,
        "available": True,
        "image_url": product["images"][0]["src"] if product["images"] else "",
        "url": f"{STORE_URL}/products/{product['handle']}",
    }


def main():
    if len(sys.argv) == 3 and sys.argv[1] == "--from-file":
        raw = json.loads(Path(sys.argv[2]).read_text())["products"]
        print(f"read {len(raw)} products from {sys.argv[2]}")
    else:
        raw = fetch_all_products()
    kept, dropped = [], Counter()
    for product in raw:
        reason = exclusion_reason(product)
        if reason:
            dropped[reason] += 1
        else:
            kept.append(trim(product))

    snapshot = {
        "store": "Pilgrim",
        "fetched_at": date.today().isoformat(),
        "excluded_counts": dict(dropped.most_common()),
        "products": kept,
    }
    OUT_PATH.parent.mkdir(exist_ok=True)
    OUT_PATH.write_text(json.dumps(snapshot, indent=1, ensure_ascii=False))

    print(f"\nfetched {len(raw)}, kept {len(kept)}, excluded {sum(dropped.values())}")
    for reason, count in dropped.most_common():
        print(f"  excluded – {reason}: {count}")
    print(f"saved {OUT_PATH}")


if __name__ == "__main__":
    main()
