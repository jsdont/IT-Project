"""JSON shapes for books (plan §5.4, §5.5). Shared by catalog, commerce, reading and demand."""

from .models import Book, Language

LANG_ORDER = {"en": 0, "ru": 1, "kk": 2}


def lang_sort(code):
    return (LANG_ORDER.get(code, 99), code)


def author_name(user):
    profile = getattr(user, "author_profile", None)
    return profile.pen_name if profile else user.display_name


def cover_url(book, request):
    if not book.cover:
        return None
    url = book.cover.url
    return request.build_absolute_uri(url) if request is not None else url


def owned_book_ids(user, book_ids):
    """Book ids the user has an entitlement for."""
    if user is None or not user.is_authenticated or not book_ids:
        return set()
    from commerce.models import Entitlement

    return set(Entitlement.objects.filter(user=user, book_id__in=book_ids).values_list("book_id", flat=True))


def demand_for(book_ids, user):
    """{(book_id, lang): (count, requested_by_me)}."""
    from demand.services import demand_map

    return demand_map(book_ids, user)


def book_list_item(book, request):
    langs = sorted((e.language_id for e in book.editions.all()), key=lang_sort)
    return {
        "id": book.id,
        "title": book.title,
        "author_name": author_name(book.author),
        "genre": {"slug": book.genre.slug, "name": book.genre.name},
        "price": f"{book.price:.2f}",
        "currency": "USD",
        "cover_url": cover_url(book, request),
        "languages": langs,
        "original_language": book.original_language_id,
    }


def book_detail(book, request):
    user = request.user if request is not None else None
    is_auth = bool(user and user.is_authenticated)
    editions = sorted(book.editions.all(), key=lambda e: lang_sort(e.language_id))
    present = {e.language_id for e in editions}
    all_langs = sorted(Language.objects.all(), key=lambda l: lang_sort(l.code))
    missing = [l for l in all_langs if l.code not in present]
    demand = demand_for([book.id], user if is_auth else None)
    owned = is_auth and book.id in owned_book_ids(user, [book.id])
    return {
        "id": book.id,
        "title": book.title,
        "description": book.description,
        "author_name": author_name(book.author),
        "author_id": book.author_id,
        "genre": {"slug": book.genre.slug, "name": book.genre.name},
        "price": f"{book.price:.2f}",
        "currency": "USD",
        "cover_url": cover_url(book, request),
        "original_language": book.original_language_id,
        "status": book.status,
        "editions": [
            {
                "language": e.language_id,
                "language_name": e.language.name,
                "edition_title": e.edition_title,
                "is_original": e.is_original,
                "segment_count": len(e.segments.all()),
            }
            for e in editions
        ],
        "missing_languages": [
            {
                "language": l.code,
                "language_name": l.name,
                "request_count": demand.get((book.id, l.code), (0, False))[0],
                "requested_by_me": demand.get((book.id, l.code), (0, False))[1],
            }
            for l in missing
        ],
        "sample_segments": book.sample_segments,
        "owned": bool(owned),
        "is_mine": bool(is_auth and book.author_id == user.id),
    }


def author_book_detail(book, request):
    from .services import check_mapping

    data = book_detail(book, request)
    result = check_mapping(book)
    data.update(
        {
            "rights_declared": book.rights_declared,
            "rights_note": book.rights_note,
            "can_publish": book.status == Book.Status.DRAFT and result["ok"],
            "publish_blockers": result["reasons"],
            "published_at": book.published_at.isoformat().replace("+00:00", "Z") if book.published_at else None,
        }
    )
    return data


def detail_queryset():
    return Book.objects.select_related("author__author_profile", "genre", "original_language").prefetch_related(
        "editions__language", "editions__segments"
    )
