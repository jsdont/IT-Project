from django.contrib import admin

from .models import Entitlement, Order


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "book", "amount", "status", "created_at")
    list_filter = ("status",)


@admin.register(Entitlement)
class EntitlementAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "book", "granted_at")
