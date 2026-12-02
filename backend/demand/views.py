from django.db import IntegrityError, transaction
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Book, Language
from catalog.representations import lang_sort
from core.exceptions import ApiError
from core.permissions import IsAuthenticatedApi

from .models import TranslationRequest
from .services import demand_map


class RequestSerializer(serializers.Serializer):
    language = serializers.CharField(max_length=8)


def published_book(book_id):
    book = Book.objects.filter(pk=book_id, status=Book.Status.PUBLISHED).first()
    if book is None:
        raise ApiError(404, "NOT_FOUND", "Not found.")
    return book


class TranslationRequestView(APIView):
    schema_serializer = RequestSerializer
    """US-10A: one request per (user, book, language); repeats are no-ops."""

    permission_classes = [IsAuthenticatedApi]

    def post(self, request, book_id):
        book = published_book(book_id)
        s = RequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        code = s.validated_data["language"].strip()
        if not Language.objects.filter(code=code).exists():
            raise ApiError(400, "VALIDATION_ERROR", "Invalid input.", {"language": ["Unknown language."]})
        if book.editions.filter(language_id=code).exists():
            raise ApiError(400, "LANGUAGE_AVAILABLE", "This language edition already exists.")
        try:
            with transaction.atomic():
                _, created = TranslationRequest.objects.get_or_create(user=request.user, book=book, language_id=code)
        except IntegrityError:  # a concurrent duplicate lost the race
            created = False
        count = TranslationRequest.objects.filter(book=book, language_id=code).count()
        return Response(
            {"book_id": book.id, "language": code, "requested_by_me": True, "request_count": count, "created": created},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class DemandView(APIView):
    """US-10B: demand for every language the book is missing."""

    def get(self, request, book_id):
        book = published_book(book_id)
        present = set(book.editions.values_list("language_id", flat=True))
        demand = demand_map([book.id], request.user)
        langs = sorted((l for l in Language.objects.all() if l.code not in present), key=lambda l: lang_sort(l.code))
        return Response(
            [
                {
                    "language": l.code,
                    "language_name": l.name,
                    "request_count": demand.get((book.id, l.code), (0, False))[0],
                    "requested_by_me": demand.get((book.id, l.code), (0, False))[1],
                }
                for l in langs
            ]
        )
