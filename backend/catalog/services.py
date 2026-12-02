"""Publication rules (plan §4.4)."""

from django.utils import timezone

from core.exceptions import ApiError


def check_mapping(book):
    editions = list(book.editions.select_related("language").prefetch_related("segments"))
    langs = [e.language_id for e in editions]
    keys_by_lang = {e.language_id: {s.key for s in e.segments.all()} for e in editions}
    all_keys = set().union(*keys_by_lang.values()) if keys_by_lang else set()

    reasons = []
    if not book.rights_declared:
        reasons.append("RIGHTS_NOT_DECLARED")
    missing = [f for f in ("title", "description") if not getattr(book, f)]
    if book.genre_id is None or book.price is None:
        missing.append("genre/price")
    if missing:
        reasons.append("MISSING_FIELDS")
    if len(editions) < 2 or book.original_language_id not in langs:
        reasons.append("NOT_ENOUGH_EDITIONS")

    order = {"en": 0, "ru": 1, "kk": 2}
    unmatched = {
        lang: sorted(all_keys - keys, key=_key_sort)
        for lang, keys in sorted(keys_by_lang.items(), key=lambda kv: order.get(kv[0], 99))
    }
    if any(unmatched.values()):
        reasons.append("MAPPING_MISMATCH")

    return {
        "ok": not reasons,
        "editions": sorted(langs, key=lambda c: order.get(c, 99)),
        "all_keys_count": len(all_keys),
        "unmatched": unmatched,
        "reasons": reasons,
    }


def _key_sort(key):
    import re

    return [int(p) if p.isdigit() else p for p in re.split(r"(\d+)", key)]


def publish(book):
    result = check_mapping(book)
    if not result["ok"]:
        raise ApiError(
            422,
            "PUBLISH_BLOCKED",
            "Book cannot be published.",
            {"reasons": result["reasons"], "unmatched": result["unmatched"]},
        )
    book.status = book.Status.PUBLISHED
    book.published_at = timezone.now()
    book.save(update_fields=["status", "published_at", "updated_at"])
    return book
