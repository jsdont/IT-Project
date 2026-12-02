"""Payment simulator (US-06). No real money is ever involved."""

from django.db import transaction

from core.exceptions import ApiError

from .models import Entitlement, Order

RESULT_TO_STATUS = {
    "success": Order.Status.SUCCESS,
    "failure": Order.Status.FAILED,
    "cancelled": Order.Status.CANCELLED,
}


def has_access(user, book):
    """Full-text access: an entitlement, or being the book's author."""
    if not user.is_authenticated:
        return False
    return book.author_id == user.id or Entitlement.objects.filter(user=user, book=book).exists()


def create_order(user, book):
    """Return (order, created). Re-uses an existing pending order."""
    if has_access(user, book):
        raise ApiError(409, "ALREADY_OWNED", "You already own this book.")
    with transaction.atomic():
        pending = Order.objects.select_for_update().filter(user=user, book=book, status=Order.Status.PENDING).first()
        if pending:
            return pending, False
        return Order.objects.create(user=user, book=book, amount=book.price, currency="USD"), True


def simulate(order_id, user, result):
    """Apply a simulator result exactly once; repeats of the same result are no-ops."""
    target = RESULT_TO_STATUS[result]
    with transaction.atomic():
        order = Order.objects.select_for_update().filter(pk=order_id, user=user).first()
        if order is None:
            raise ApiError(404, "NOT_FOUND", "Not found.")
        if order.status != Order.Status.PENDING:
            if order.status != target:
                raise ApiError(409, "ORDER_FINAL", f"Order is already {order.status}.")
            return order
        if target == Order.Status.SUCCESS:
            if Entitlement.objects.filter(user=user, book_id=order.book_id).exists():
                raise ApiError(409, "ALREADY_OWNED", "You already own this book.")
            order.status = target
            order.save(update_fields=["status", "updated_at"])
            Entitlement.objects.create(user=user, book_id=order.book_id, order=order)
        else:
            order.status = target
            order.save(update_fields=["status", "updated_at"])
        return order
