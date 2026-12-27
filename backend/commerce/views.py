from django.db.models import Count, OuterRef, Prefetch, Subquery
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Book, BookEdition, Segment
from catalog.representations import book_list_item
from core.exceptions import ApiError
from core.permissions import IsAuthenticatedApi

from . import services
from .models import Order, WishlistItem


def iso(dt):
    return dt.isoformat().replace("+00:00", "Z") if dt else None


def order_json(order):
    return {
        "id": order.id,
        "book_id": order.book_id,
        "amount": f"{order.amount:.2f}",
        "currency": order.currency,
        "status": order.status,
        "payment_ref": str(order.payment_ref),
        "created_at": iso(order.created_at),
    }


class OrderCreateSerializer(serializers.Serializer):
    book_id = serializers.IntegerField(min_value=1)


class SimulateSerializer(serializers.Serializer):
    result = serializers.ChoiceField(choices=list(services.RESULT_TO_STATUS))


class OrderCreateView(APIView):
    schema_serializer = OrderCreateSerializer
    permission_classes = [IsAuthenticatedApi]

    def post(self, request):
        s = OrderCreateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        book = Book.objects.filter(pk=s.validated_data["book_id"], status=Book.Status.PUBLISHED).first()
        if book is None:
            raise ApiError(404, "NOT_FOUND", "Not found.")
        order, created = services.create_order(request.user, book)
        return Response(order_json(order), status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class OrderSimulateView(APIView):
    schema_serializer = SimulateSerializer
    permission_classes = [IsAuthenticatedApi]

    def post(self, request, order_id):
        s = SimulateSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        order = services.simulate(order_id, request.user, s.validated_data["result"])
        entitlement = None
        if order.status == Order.Status.SUCCESS:
            ent = order.entitlement
            entitlement = {"book_id": ent.book_id, "granted_at": iso(ent.granted_at)}
        return Response({"id": order.id, "status": order.status, "entitlement": entitlement})


class WishlistView(APIView):
    permission_classes = [IsAuthenticatedApi]

    def get(self, request):
        items = (
            WishlistItem.objects.filter(user=request.user, book__status=Book.Status.PUBLISHED)
            .select_related("book__author__author_profile", "book__genre")
            .prefetch_related("book__editions")
            .order_by("-id")
        )
        return Response([book_list_item(item.book, request) for item in items])


class WishlistItemView(APIView):
    permission_classes = [IsAuthenticatedApi]

    def put(self, request, book_id):
        if not Book.objects.filter(pk=book_id, status=Book.Status.PUBLISHED).exists():
            raise ApiError(404, "NOT_FOUND", "Book not found.")
        WishlistItem.objects.get_or_create(user=request.user, book_id=book_id)
        return Response(status=status.HTTP_204_NO_CONTENT)

    def delete(self, request, book_id):
        WishlistItem.objects.filter(user=request.user, book_id=book_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def progress_for(user, book_ids):
    """{book_id: progress dict}; "_ts" is a sort key stripped before the response."""
    from reading.models import ReadingProgress

    # Segment IDs can be arbitrary strings. Look up their order in the saved edition.
    segment = Segment.objects.filter(
        edition__book_id=OuterRef("book_id"),
        edition__language_id=OuterRef("language_id"),
        key=OuterRef("segment_key"),
    )
    rows = ReadingProgress.objects.filter(user=user, book_id__in=book_ids).annotate(
        segment_order=Subquery(segment.values("order")[:1])
    )
    return {
        p.book_id: {
            "language": p.language_id,
            "segment_key": p.segment_key,
            "segment_order": p.segment_order,
            "updated_at": iso(p.updated_at),
            "_ts": p.updated_at.timestamp(),
        }
        for p in rows
    }


class LibraryView(APIView):
    """US-07: every owned book exactly once, recently read first."""

    permission_classes = [IsAuthenticatedApi]

    def get(self, request):
        from catalog.representations import author_name, cover_url, lang_sort

        from .models import Entitlement

        ents = list(
            Entitlement.objects.filter(user=request.user)
            .select_related("book__author__author_profile")
            .prefetch_related(Prefetch(
                "book__editions", queryset=BookEdition.objects.annotate(segment_count=Count("segments"))
            ))
        )
        progress = progress_for(request.user, [e.book_id for e in ents])
        items = []
        for ent in ents:
            book = ent.book
            saved = progress.get(book.id)
            language = saved["language"] if saved else book.original_language_id
            counts = {edition.language_id: edition.segment_count for edition in book.editions.all()}
            items.append(
                {
                    "book_id": book.id,
                    "title": book.title,
                    "author_name": author_name(book.author),
                    "cover_url": cover_url(book, request),
                    "languages": sorted(counts, key=lang_sort),
                    "segment_count": counts.get(language, 0),
                    "progress": saved,
                    "granted_at": iso(ent.granted_at),
                    "_granted": (ent.granted_at, ent.id),  # id breaks ties (coarse clocks, e.g. Windows)
                }
            )
        items.sort(key=lambda i: i["_granted"], reverse=True)
        items.sort(key=lambda i: (i["progress"] is None, _neg_ts(i["progress"])))
        for i in items:
            del i["_granted"]
            if i["progress"]:
                i["progress"].pop("_ts", None)
        return Response(items)


def _neg_ts(progress):
    return -progress["_ts"] if progress else 0
