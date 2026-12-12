from app.catalog import get_by_id, load_products
from app.fallback import fallback_routine, gentle_routine, is_harsh, mildness
from app.models import SkinProfile

PROFILES = [
    SkinProfile(skin_type="combination", concerns=["dullness", "pigmentation"]),
    SkinProfile(skin_type="oily", concerns=["acne", "oiliness"]),
    SkinProfile(skin_type="dry", concerns=["fine_lines"], sensitivity="high"),
    SkinProfile(),
]
HARSH_WORDS = ["vitamin c", "acid", "aha", "bha", "retinol", "tea tree", "kojic", "arbutin"]


def categories(steps):
    return [get_by_id(s.product_id).category for s in steps]


def test_lazy_fallback_am_and_pm_shape():
    for profile in PROFILES:
        r = fallback_routine(profile, "lazy")
        assert categories(r.am) == ["cleanser", "moisturiser", "sunscreen"]
        assert len(r.pm) <= 3 and categories(r.pm)[0] == "cleanser" and categories(r.pm)[-1] == "moisturiser"


def test_gentle_routine_uses_only_mild_products():
    for profile in PROFILES:
        r = gentle_routine(profile)
        assert categories(r.am) == ["cleanser", "moisturiser", "sunscreen"]
        assert categories(r.pm) == ["cleanser", "moisturiser"]
        for s in r.am + r.pm:
            p = get_by_id(s.product_id)
            assert not is_harsh(p)
            text = (p.name + " " + " ".join(p.key_ingredients)).lower().replace("hyaluronic acid", "")
            assert not any(word in text for word in HARSH_WORDS), p.name


def test_gentle_routine_picks_the_mildest_option():
    r = gentle_routine(SkinProfile(concerns=["sensitivity", "dryness"]))
    for s in r.am:
        p = get_by_id(s.product_id)
        same_category = [q for q in load_products() if q.category == p.category and not is_harsh(q)]
        assert mildness(p) == max(mildness(q) for q in same_category)
    names = " ".join(get_by_id(s.product_id).name.lower() for s in r.am)
    assert "ceramide" in names or "aloe" in names
