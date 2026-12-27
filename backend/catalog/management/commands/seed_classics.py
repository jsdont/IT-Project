"""Load the optional bilingual collection without replacing any existing book."""

import json
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from pathlib import Path

from django.conf import settings
from django.contrib.auth.hashers import make_password
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import AuthorProfile, User
from catalog.models import Book, BookEdition, Segment
from catalog.parsers import MAX_SEGMENT_CHARS

DIRECTORY = Path(settings.BASE_DIR).parent / "frontend" / "assets" / "classics"
# Keep new user publications and the original demo books ahead of the collection.
COLLECTION_DATE = datetime(2025, 10, 1, tzinfo=timezone.utc)


def load(name):
    return json.loads((DIRECTORY / f"{name}.json").read_text(encoding="utf-8"))


def author_for(name):
    # A stable, disabled author record for public-domain works, independent of book order.
    email = sha256(name.encode("utf-8")).hexdigest()[:20] + "@classics.invalid"
    user, _ = User.objects.get_or_create(
        email=email,
        defaults=dict(display_name=name, role=User.Role.AUTHOR, is_active=False, password=make_password(None)),
    )
    if user.is_active or user.role != User.Role.AUTHOR or user.display_name != name or user.has_usable_password():
        raise CommandError(f"Unexpected existing account for {name}.")
    AuthorProfile.objects.get_or_create(user=user, defaults={"pen_name": name})
    return user


class Command(BaseCommand):
    help = "Add missing books from the bilingual classics collection (safe to repeat)."

    @transaction.atomic
    def handle(self, *args, **options):
        catalog = load("catalog")
        texts = {b["slug"]: b for group in ("english", "russian", "stories") for b in load(group)}
        if len(texts) != len(catalog) or set(texts) != {b["slug"] for b in catalog}:
            raise CommandError("The classics index does not match its texts.")
        added = 0
        for position, item in enumerate(catalog):
            data = texts[item["slug"]]
            if any(item.get(key) != data.get(key) for key in ("title", "author", "source", "translation_source")):
                raise CommandError(f"Catalogue metadata does not match {item['slug']}.")
            author = author_for(data["author"])
            if Book.objects.filter(author=author, title=data["title"]).exists():
                continue
            self.import_book(author, data, item["price"], position)
            added += 1
        if options["verbosity"]:
            self.stdout.write(f"Classics: {added} added, {len(catalog) - added} already in the catalog.")

    def import_book(self, author, data, price, position):
        passages = data["passages"]
        languages = list(data["titles"])
        if len(languages) != 2 or languages[0] != data["original"] or len(passages) < 3:
            raise CommandError(f"Missing aligned editions for {data['slug']}.")
        for pair in passages:
            if len(pair) != 2 or any(not text.strip() or len(text) > MAX_SEGMENT_CHARS for text in pair):
                raise CommandError(f"Invalid passage in {data['slug']}.")
        translation = data.get("translation_source") or "New translation for this project"
        note = f"Public domain source: {data['source']} | Translation: {translation}"
        if len(note) > 300:
            raise CommandError(f"Source note exceeds 300 characters for {data['slug']}.")
        book = Book.objects.create(
            title=data["title"], author=author, description=data["description"], genre_id=data["genre"],
            original_language_id=data["original"], price=price, sample_segments=1 if len(passages) <= 6 else 2,
            rights_declared=True, rights_note=note, status=Book.Status.PUBLISHED,
            published_at=COLLECTION_DATE - timedelta(days=position),
        )
        for column, language in enumerate(languages):
            edition = BookEdition.objects.create(
                book=book, language_id=language, edition_title=data["titles"][language]
            )
            Segment.objects.bulk_create([
                Segment(edition=edition, key=f"S{n}", order=n, text=pair[column])
                for n, pair in enumerate(passages, start=1)
            ])
