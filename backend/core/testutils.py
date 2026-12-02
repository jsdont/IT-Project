"""Test factories shared by all apps (plan §8.1)."""

import itertools

from rest_framework.authtoken.models import Token

_seq = itertools.count(1)
STRONG_PASSWORD = "Steppe-Morning-42"


def make_user(role="reader", email=None, display_name=None, password=STRONG_PASSWORD):
    from accounts.models import AuthorProfile, User

    n = next(_seq)
    user = User.objects.create_user(
        email=email or f"user{n}@test.local",
        password=password,
        display_name=display_name or f"User {n}",
        role=role,
    )
    if role == "author":
        AuthorProfile.objects.create(user=user, pen_name=user.display_name)
    return user


def auth(client, user):
    token, _ = Token.objects.get_or_create(user=user)
    client.credentials(HTTP_AUTHORIZATION=f"Token {token.key}")
    return token


def make_book(
    author=None,
    editions=("en", "ru"),
    keys=("B1-S1", "B1-S2", "B1-S3"),
    published=True,
    price="2.99",
    title=None,
    genre="fiction",
    original_language=None,
    sample_segments=2,
    rights_declared=True,
):
    from django.utils import timezone

    from catalog.models import Book, BookEdition, Genre, Language, Segment

    author = author or make_user("author")
    n = next(_seq)
    book = Book.objects.create(
        author=author,
        title=title or f"Book {n}",
        description="A test book.",
        genre=Genre.objects.get(slug=genre),
        original_language=Language.objects.get(code=original_language or editions[0]),
        price=price,
        rights_declared=rights_declared,
        rights_note="Test text",
        sample_segments=sample_segments,
        status=Book.Status.PUBLISHED if published else Book.Status.DRAFT,
        published_at=timezone.now() if published else None,
    )
    for lang in editions:
        ed = BookEdition.objects.create(book=book, language=Language.objects.get(code=lang), edition_title=f"{book.title} ({lang})")
        for i, key in enumerate(keys, start=1):
            Segment.objects.create(edition=ed, key=key, order=i, text=f"[{lang}] text of {key}")
    return book


def buy(user, book):
    from commerce.models import Entitlement, Order

    order = Order.objects.create(user=user, book=book, amount=book.price, status=Order.Status.SUCCESS)
    Entitlement.objects.create(user=user, book=book, order=order)
    return order
