from django.contrib import admin

from .models import TranslationRequest


@admin.register(TranslationRequest)
class TranslationRequestAdmin(admin.ModelAdmin):
    list_display = ("book", "language", "user", "created_at")
    list_filter = ("language",)
