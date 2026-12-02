"""Reader access and open-event throttling (US-08, US-09)."""

from datetime import timedelta

from django.db import connection
from django.db.models import Exists, OuterRef
from django.utils import timezone

from catalog.models import Book, BookEdition
from commerce.models import Entitlement
from core.exceptions import ApiError

OPEN_THROTTLE = timedelta(minutes=30)


class ReaderBook:
    """A book the user may read, with its editions loaded in a single query."""

    def __init__(self, book, editions):
        self.book = book
        self.editions = {e.language_id: e for e in editions}

    def edition(self, lang):
        ed = self.editions.get(lang)
        if ed is None:
            raise ApiError(404, "EDITION_NOT_FOUND", f"No edition in language '{lang}'.")
        return ed


def load_reader_book(user, book_id):
    """One query: editions + book + entitlement flag. Raises NOT_FOUND / NOT_OWNED."""
    owned = Entitlement.objects.filter(user=user, book_id=OuterRef("book_id"))
    editions = list(
        BookEdition.objects.filter(book_id=book_id)
        .select_related("book", "language")
        .annotate(owned=Exists(owned))
        .order_by("language_id")
    )
    if editions:
        book, has_entitlement = editions[0].book, editions[0].owned
    else:
        book = Book.objects.filter(pk=book_id).first()
        has_entitlement = False
    is_author = book is not None and book.author_id == user.id
    if book is None or (book.status != Book.Status.PUBLISHED and not is_author):
        raise ApiError(404, "NOT_FOUND", "Not found.")
    if not (is_author or has_entitlement):
        raise ApiError(403, "NOT_OWNED", "You don't own this book.")
    return ReaderBook(book, editions)


def record_open(user, book, language_code):
    """Insert a BookOpenEvent unless one exists in the last 30 minutes — one SQL statement."""
    from .models import BookOpenEvent

    now = timezone.now()
    table = BookOpenEvent._meta.db_table
    adapt = connection.ops.adapt_datetimefield_value
    with connection.cursor() as cur:
        cur.execute(
            f"INSERT INTO {table} (user_id, book_id, language_id, opened_at) "
            f"SELECT %s, %s, %s, %s WHERE NOT EXISTS ("
            f"SELECT 1 FROM {table} WHERE user_id = %s AND book_id = %s AND opened_at >= %s)",
            [user.id, book.id, language_code, adapt(now), user.id, book.id, adapt(now - OPEN_THROTTLE)],
        )
