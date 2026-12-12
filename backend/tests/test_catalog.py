import json

from app.catalog import PRODUCTS_PATH, is_acid, is_retinoid, load_products, prefilter
from app.models import Product, SkinProfile


def test_products_json_matches_schema():
    raw = json.loads(PRODUCTS_PATH.read_text())
    assert 30 <= len(raw) <= 60
    for item in raw:
        Product(**item)                                   # raises if any field is wrong
        assert set(item) == set(Product.model_fields)     # exactly the CLAUDE.md fields


def test_every_url_is_a_pilgrim_product_page():
    for p in load_products():
        assert p.url == f"https://discoverpilgrim.com/products/{p.id}"


def test_ids_are_unique():
    ids = [p.id for p in load_products()]
    assert len(ids) == len(set(ids))


def test_sunscreen_is_morning_only():
    for p in load_products():
        if p.category == "sunscreen":
            assert p.time_of_day == ["am"]


def test_prefilter_always_has_the_basics():
    for profile in [SkinProfile(skin_type="dry", concerns=["dark_circles"]),
                    SkinProfile(concerns=["acne"], sensitivity="high"),
                    SkinProfile()]:
        categories = {p.category for p in prefilter(profile)}
        assert {"cleanser", "moisturiser", "sunscreen"} <= categories


def test_prefilter_matches_skin_type_and_concerns():
    profile = SkinProfile(skin_type="dry", concerns=["acne"])
    for p in prefilter(profile):
        assert "dry" in p.skin_types
        assert "acne" in p.concerns or p.category in ("cleanser", "moisturiser", "sunscreen")


def test_high_sensitivity_drops_retinol_and_acids():
    for p in prefilter(SkinProfile(concerns=["acne", "fine_lines"], sensitivity="high")):
        assert not is_retinoid(p) and not is_acid(p)
