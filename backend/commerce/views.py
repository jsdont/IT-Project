from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import Book
from core.exceptions import ApiError
from core.permissions import IsAuthenticatedApi

from . import services
from .models import Order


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


def progress_for(user, book_ids):
    """{book_id: progress dict}; "_ts" is a sort key stripped before the response."""
    from reading.models import ReadingProgress

    rows = ReadingProgress.objects.filter(user=user, book_id__in=book_ids)
    return {
        p.book_id: {"language": p.language_id, "segment_key": p.segment_key, "updated_at": iso(p.updated_at),
                    "_ts": p.updated_at.timestamp()}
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
            .prefetch_related("book__editions")
        )
        progress = progress_for(request.user, [e.book_id for e in ents])
        items = []
        for ent in ents:
            book = ent.book
            items.append(
                {
                    "book_id": book.id,
                    "title": book.title,
                    "author_name": author_name(book.author),
                    "cover_url": cover_url(book, request),
                    "languages": sorted((ed.language_id for ed in book.editions.all()), key=lang_sort),
                    "progress": progress.get(book.id),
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
