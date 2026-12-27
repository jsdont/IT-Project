import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q


class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="orders")
    book = models.ForeignKey("catalog.Book", on_delete=models.PROTECT, related_name="orders")
    amount = models.DecimalField(max_digits=8, decimal_places=2)
    currency = models.CharField(max_length=3, default="USD")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    payment_ref = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "book"], condition=Q(status="success"), name="uniq_success_order"),
        ]
        indexes = [models.Index(fields=["user", "book", "status"])]

    def __str__(self):
        return f"Order {self.id} {self.status}"


class Entitlement(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="entitlements")
    book = models.ForeignKey("catalog.Book", on_delete=models.CASCADE, related_name="entitlements")
    order = models.OneToOneField(Order, on_delete=models.PROTECT, related_name="entitlement")
    granted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "book"], name="uniq_entitlement")]

    def __str__(self):
        return f"{self.user_id} -> {self.book_id}"


class WishlistItem(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wishlist_items")
    book = models.ForeignKey("catalog.Book", on_delete=models.CASCADE, related_name="wishlist_items")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "book"], name="uniq_wishlist_item")]
