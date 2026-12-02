from django.http import JsonResponse
from rest_framework.response import Response
from rest_framework.views import APIView

from core.exceptions import ApiError
from core.permissions import IsAuthenticatedApi

from .models import ReaderSettings, ReadingProgress
from .serializers import ProgressSerializer, ReaderSettingsSerializer
from .services import load_reader_book, record_open


def iso(dt):
    return dt.isoformat().replace("+00:00", "Z") if dt else None


def progress_json(p):
    return {"language": p.language_id, "segment_key": p.segment_key, "updated_at": iso(p.updated_at)}


def available_languages(rb):
    from catalog.representations import lang_sort

    return sorted(rb.editions, key=lang_sort)


class ReaderContentView(APIView):
    """US-08: full text of one edition. At most 5 SQL queries including auth."""

    permission_classes = [IsAuthenticatedApi]

    def get(self, request, book_id):
        rb = load_reader_book(request.user, book_id)
        lang = (request.query_params.get("lang") or "").strip()
        if not lang:
            progress = ReadingProgress.objects.filter(user=request.user, book_id=book_id).only("language_id").first()
            lang = progress.language_id if progress and progress.language_id in rb.editions else rb.book.original_language_id
        edition = rb.edition(lang)
        segments = list(edition.segments.order_by("order").values("key", "order", "text"))
        if rb.book.author_id != request.user.id:
            record_open(request.user, rb.book, lang)
        return Response(
            {
                "book_id": rb.book.id,
                "language": lang,
                "edition_title": edition.edition_title,
                "available_languages": available_languages(rb),
                "segments": segments,
            }
        )


class ReaderSegmentView(APIView):
    """US-09: the same segment key in another edition — never a different segment."""

    permission_classes = [IsAuthenticatedApi]

    def get(self, request, book_id, key):
        rb = load_reader_book(request.user, book_id)
        lang = (request.query_params.get("lang") or rb.book.original_language_id).strip()
        edition = rb.edition(lang)
        seg = edition.segments.filter(key=key).values("key", "order", "text").first()
        if seg is None:
            raise ApiError(404, "SEGMENT_NOT_FOUND", f"Segment '{key}' is missing in this edition.")
        return Response({"book_id": rb.book.id, "language": lang, **seg})


class ReaderProgressView(APIView):
    schema_serializer = ProgressSerializer
    permission_classes = [IsAuthenticatedApi]

    def get(self, request, book_id):
        load_reader_book(request.user, book_id)
        p = ReadingProgress.objects.filter(user=request.user, book_id=book_id).first()
        if p is None:
            return JsonResponse(None, safe=False)  # literal JSON `null` (DRF renders None as an empty body)
        return Response(progress_json(p))

    def put(self, request, book_id):
        rb = load_reader_book(request.user, book_id)
        s = ProgressSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        lang, key = s.validated_data["language"], s.validated_data["segment_key"]
        if lang not in rb.editions:
            raise ApiError(400, "VALIDATION_ERROR", "Invalid input.", {"language": ["No edition in this language."]})
        if not rb.editions[lang].segments.filter(key=key).exists():
            raise ApiError(400, "VALIDATION_ERROR", "Invalid input.", {"segment_key": ["No such segment in this edition."]})
        p, _ = ReadingProgress.objects.update_or_create(
            user=request.user, book_id=book_id, defaults={"language_id": lang, "segment_key": key}
        )
        return Response(progress_json(p))


class ReaderSettingsView(APIView):
    schema_serializer = ReaderSettingsSerializer
    permission_classes = [IsAuthenticatedApi]

    def get(self, request):
        obj, _ = ReaderSettings.objects.get_or_create(user=request.user)
        return Response(ReaderSettingsSerializer(obj).data)

    def put(self, request):
        obj, _ = ReaderSettings.objects.get_or_create(user=request.user)
        s = ReaderSettingsSerializer(obj, data=request.data)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)
