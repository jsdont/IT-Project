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
