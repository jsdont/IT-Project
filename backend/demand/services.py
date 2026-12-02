from django.db.models import Count, Q

from .models import TranslationRequest


def demand_map(book_ids, user=None):
    """{(book_id, lang): (request_count, requested_by_me)} — one aggregated query."""
    if not book_ids:
        return {}
    mine = Count("id", filter=Q(user=user)) if user is not None and user.is_authenticated else None
    qs = TranslationRequest.objects.filter(book_id__in=book_ids).values("book_id", "language_id")
    qs = qs.annotate(n=Count("id"), **({"mine": mine} if mine is not None else {}))
    return {(r["book_id"], r["language_id"]): (r["n"], bool(r.get("mine"))) for r in qs}
