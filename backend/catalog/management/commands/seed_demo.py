"""python manage.py seed_demo [--reset] [--with-broken]  (plan §7.2, BE-07)."""

from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import AuthorProfile, User
from catalog.models import Book, BookEdition, Genre, Language, Segment
from catalog.parsers import parse_segmented_text

TEXTS = Path(settings.BASE_DIR) / "fixtures" / "demo_texts"
PASSWORD = "demo12345"
RIGHTS = "Original text written by the project team"

USERS = [
    ("reader1@demo.local", "Aru", "reader", None),
    ("reader2@demo.local", "Dana", "reader", None),
    ("reader3@demo.local", "Timur", "reader", None),
    ("author1@demo.local", "A. Nurlan", "author", "A. Nurlan"),
    ("author2@demo.local", "S. Bekova", "author", "S. Bekova"),
]


class Command(BaseCommand):
    help = "Create demo users, books, editions and demand (idempotent with --reset)."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete @demo.local users and their data first.")
        parser.add_argument("--with-broken", action="store_true", help="Add a published book with a broken mapping.")

    @transaction.atomic
    def handle(self, *args, **opts):
        if opts["reset"]:
            self._reset()
        users = {email: self._user(email, name, role, pen) for email, name, role, pen in USERS}
        a1, a2 = users["author1@demo.local"], users["author2@demo.local"]

        book1 = self._book(
            a1, "Steppe Morning", "fiction", "en", "2.99", 2,
            "A short story about one morning in the steppe — read it in English and Russian.",
            [("en", "Steppe Morning", "book1_en.txt"), ("ru", "Утро в степи", "book1_ru.txt")],
        )
        self._book(
            a2, "Аул под звёздами", "fairy-tale", "ru", "1.50", 1,
            "Сказка о девочке, которая считала звёзды. На русском и казахском языках.",
            [("ru", "Аул под звёздами", "book2_ru.txt"), ("kk", "Жұлдыз астындағы ауыл", "book2_kk.txt")],
        )
        self._demand(book1, "kk", [users["reader2@demo.local"], users["reader3@demo.local"], a2])

        if opts["with_broken"]:
            book3 = self._book(
                a1, "Broken Mapping Test", "essay", "en", "0.00", 1,
                "Test book: the Russian edition misses segment B3-S3 (for US-09 scenario 3).",
                [("en", "Broken Mapping Test", "book3_en.txt"), ("ru", "Тест сопоставления", "book3_ru.txt")],
            )
            self._grant(users["reader1@demo.local"], book3)

        if opts.get("verbosity", 1) == 0:
            return
        self.stdout.write(self.style.SUCCESS(
            f"Demo data ready: {Book.objects.filter(author__email__endswith='@demo.local').count()} books, "
            f"{len(USERS)} users (password: {PASSWORD})."
        ))

    def _reset(self):
        demo = User.objects.filter(email__endswith="@demo.local")
        try:
            from commerce.models import Entitlement, Order

            Entitlement.objects.filter(book__author__in=demo).delete()
            Entitlement.objects.filter(user__in=demo).delete()
            Order.objects.filter(book__author__in=demo).delete()
            Order.objects.filter(user__in=demo).delete()
        except ImportError:
            pass
        for book in Book.objects.filter(author__in=demo):
            if book.cover:
                book.cover.delete(save=False)
        demo.delete()

    def _user(self, email, name, role, pen_name):
        user, created = User.objects.get_or_create(email=email, defaults={"display_name": name, "role": role})
        if created:
            user.set_password(PASSWORD)  # demo password; bypasses validators on purpose
            user.save()
        if role == "author":
            AuthorProfile.objects.get_or_create(user=user, defaults={"pen_name": pen_name or name})
        return user

    def _book(self, author, title, genre, original, price, sample, description, editions):
        book, created = Book.objects.get_or_create(
            author=author,
            title=title,
            defaults=dict(
                description=description,
                genre=Genre.objects.get(slug=genre),
                original_language=Language.objects.get(code=original),
                price=price,
                sample_segments=sample,
                rights_declared=True,
                rights_note=RIGHTS,
                status=Book.Status.PUBLISHED,
                published_at=timezone.now(),
            ),
        )
        if not created:
            return book
        for lang, ed_title, filename in editions:
            edition = BookEdition.objects.create(
                book=book, language=Language.objects.get(code=lang), edition_title=ed_title
            )
            segments = parse_segmented_text((TEXTS / filename).read_text(encoding="utf-8"))
            Segment.objects.bulk_create(
                [Segment(edition=edition, key=s["key"], order=i, text=s["text"]) for i, s in enumerate(segments, 1)]
            )
        return book

    def _demand(self, book, lang, users):
        try:
            from demand.models import TranslationRequest
        except ImportError:
            return
        for user in users:
            TranslationRequest.objects.get_or_create(user=user, book=book, language_id=lang)

    def _grant(self, user, book):
        try:
            from commerce.models import Entitlement, Order
        except ImportError:
            return
        if Entitlement.objects.filter(user=user, book=book).exists():
            return
        order = Order.objects.create(user=user, book=book, amount=book.price, status=Order.Status.SUCCESS)
        Entitlement.objects.create(user=user, book=book, order=order)
