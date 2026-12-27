import re

from django.conf import settings
from django.db import IntegrityError, connection, transaction
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from core.exceptions import ApiError
from core.permissions import IsAuthor, ensure_book_owner

from . import services
from .models import Book, BookEdition, Genre, Language, Segment
from .parsers import ParseError, parse_segmented_text, validate_segment_list
from core.pagination import StandardPagination

from .representations import author_book_detail, book_list_item, detail_queryset, lang_sort
from .serializers import BookWriteSerializer, GenreSerializer, LanguageSerializer


class LanguageListView(APIView):
    def get(self, request):
        langs = sorted(Language.objects.all(), key=lambda l: lang_sort(l.code))
        return Response(LanguageSerializer(langs, many=True).data)


class GenreListView(APIView):
    def get(self, request):
        return Response(GenreSerializer(Genre.objects.all(), many=True).data)


# ---------- Author cabinet (US-04, US-05A, US-05B) ----------

def _own_book(request, book_id):
    book = get_object_or_404(detail_queryset(), pk=book_id)
    ensure_book_owner(request.user, book)
    return book


def _fresh(book_id):
    return detail_queryset().get(pk=book_id)


class AuthorBookListView(APIView):
    schema_serializer = BookWriteSerializer
    permission_classes = [IsAuthor]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        books = Book.objects.filter(author=request.user).prefetch_related("editions").order_by("-updated_at")
        return Response(
            [
                {
                    "id": b.id,
                    "title": b.title,
                    "status": b.status,
                    "languages": sorted((e.language_id for e in b.editions.all()), key=lang_sort),
                    "updated_at": b.updated_at.isoformat().replace("+00:00", "Z"),
                }
                for b in books
            ]
        )

    def post(self, request):
        ser = BookWriteSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        book = ser.save(author=request.user, status=Book.Status.DRAFT)
        return Response(author_book_detail(_fresh(book.id), request), status=status.HTTP_201_CREATED)


class AuthorBookDetailView(APIView):
    schema_serializer = BookWriteSerializer
    permission_classes = [IsAuthor]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request, book_id):
        return Response(author_book_detail(_own_book(request, book_id), request))

    def patch(self, request, book_id):
        book = _own_book(request, book_id)
        ser = BookWriteSerializer(book, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save()
        return Response(author_book_detail(_fresh(book.id), request))


def _edition_payload(edition):
    keys = [s.key for s in edition.segments.all()]
    return {
        "language": edition.language_id,
        "language_name": edition.language.name,
        "edition_title": edition.edition_title,
        "is_original": edition.is_original,
        "segment_count": len(keys),
        "segment_keys": keys,
    }


class AuthorEditionCreateView(APIView):
    permission_classes = [IsAuthor]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def post(self, request, book_id):
        book = _own_book(request, book_id)
        if book.status != Book.Status.DRAFT:
            raise ApiError(409, "BOOK_PUBLISHED", "Editions of a published book cannot be changed.")

        code = str(request.data.get("language", "")).strip()
        language = Language.objects.filter(code=code).first()
        if language is None:
            raise ApiError(400, "VALIDATION_ERROR", "Invalid input.", {"language": ["Unknown language."]})
        if book.editions.filter(language=language).exists():
            raise ApiError(409, "DUPLICATE_LANGUAGE", "An edition in this language already exists.")

        segments = self._read_segments(request)
        edition_title = str(request.data.get("edition_title", "")).strip()[:200]
        try:
            with transaction.atomic():
                edition = BookEdition.objects.create(book=book, language=language, edition_title=edition_title)
                Segment.objects.bulk_create(
                    [Segment(edition=edition, key=s["key"], order=i, text=s["text"]) for i, s in enumerate(segments, 1)]
                )
        except IntegrityError:
            raise ApiError(409, "DUPLICATE_LANGUAGE", "An edition in this language already exists.")
        book.save(update_fields=["updated_at"])
        edition = BookEdition.objects.select_related("language").prefetch_related("segments").get(pk=edition.pk)
        return Response(_edition_payload(edition), status=status.HTTP_201_CREATED)

    def _read_segments(self, request):
        upload = request.FILES.get("file")
        try:
            if upload is not None:
                if upload.size > settings.MAX_TEXT_BYTES:
                    raise ParseError("Line 1: the file is larger than 1 MB.")
                try:
                    text = upload.read().decode("utf-8")
                except UnicodeDecodeError:
                    raise ParseError("Line 1: the file must be UTF-8 text.")
                return parse_segmented_text(text)
            if "segments" in request.data:
                return validate_segment_list(request.data.get("segments"))
        except ParseError as exc:
            field = "file" if upload is not None else "segments"
            raise ApiError(400, "VALIDATION_ERROR", "Invalid input.", {field: [str(exc)]})
        raise ApiError(400, "VALIDATION_ERROR", "Invalid input.", {"file": ["A .txt file is required."]})


class AuthorEditionDeleteView(APIView):
    permission_classes = [IsAuthor]

    def delete(self, request, book_id, lang):
        book = _own_book(request, book_id)
        if book.status != Book.Status.DRAFT:
            raise ApiError(409, "BOOK_PUBLISHED", "Editions of a published book cannot be changed.")
        edition = book.editions.filter(language_id=lang).first()
        if edition is None:
            raise ApiError(404, "EDITION_NOT_FOUND", "This book has no edition in that language.")
        edition.delete()
        book.save(update_fields=["updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class AuthorMappingCheckView(APIView):
    permission_classes = [IsAuthor]

    def get(self, request, book_id):
        return Response(services.check_mapping(_own_book(request, book_id)))


class AuthorPublishView(APIView):
    permission_classes = [IsAuthor]

    def post(self, request, book_id):
        book = _own_book(request, book_id)
        if book.status != Book.Status.PUBLISHED:
            services.publish(book)
        return Response(author_book_detail(_fresh(book.id), request))


# ---------- Public catalog (US-03A) ----------

def visible_book(request, book_id):
    """Published book, or the requester's own draft; otherwise 404."""
    book = get_object_or_404(detail_queryset(), pk=book_id)
    user = request.user
    if book.status != Book.Status.PUBLISHED and not (user.is_authenticated and book.author_id == user.id):
        raise ApiError(404, "NOT_FOUND", "Not found.")
    return book


class BookDetailView(APIView):
    def get(self, request, book_id):
        from .representations import book_detail

        return Response(book_detail(visible_book(request, book_id), request))


class BookSampleView(APIView):
    """US-03B: only the first `sample_segments` segments ever leave the server."""

    def get(self, request, book_id):
        book = visible_book(request, book_id)
        lang = (request.query_params.get("lang") or book.original_language_id).strip()
        edition = next((e for e in book.editions.all() if e.language_id == lang), None)
        if edition is None:
            raise ApiError(404, "EDITION_NOT_FOUND", f"No edition in language '{lang}'.")
        total = edition.segments.count()
        segments = edition.segments.order_by("order")[: book.sample_segments]
        return Response(
            {
                "book_id": book.id,
                "language": lang,
                "total_segments": total,
                "segments": [{"key": s.key, "order": s.order, "text": s.text} for s in segments],
                "locked": total > book.sample_segments,
            }
        )


class BookListView(APIView):
    """US-02: public catalog with search and AND-combined filters."""

    def get(self, request):
        params = request.query_params
        q = (params.get("q") or "").strip()
        if len(q) > 100:
            raise ApiError(400, "VALIDATION_ERROR", "Invalid input.", {"q": ["At most 100 characters."]})
        qs = Book.objects.filter(status=Book.Status.PUBLISHED)
        if q:
            # SQLite LIKE folds only ASCII. Django's SQLite REGEXP supports Unicode.
            lookup, term = "icontains", q
            if connection.vendor == "sqlite" and not q.isascii():
                lookup, term = "iregex", re.escape(q)
            matches = Q()
            for field in ("title", "author__author_profile__pen_name", "author__display_name"):
                matches |= Q(**{f"{field}__{lookup}": term})
            qs = qs.filter(matches)
        language = (params.get("language") or "").strip()
        if language:
            qs = qs.filter(editions__language_id=language)
        genre = (params.get("genre") or "").strip()
        if genre:
            qs = qs.filter(genre_id=genre)
        qs = (
            qs.distinct()
            .select_related("author__author_profile", "genre")
            .prefetch_related(Prefetch("editions", queryset=BookEdition.objects.only("id", "book_id", "language_id")))
            .order_by("-published_at", "-id")
        )
        paginator = StandardPagination()
        page = paginator.paginate_queryset(qs, request, view=self)
        return paginator.get_paginated_response([book_list_item(b, request) for b in page])
