from django.conf import settings
from django.db import models


class TranslationRequest(models.Model):
    """A reader asks for a language edition the book does not have yet (US-10A)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="translation_requests")
    book = models.ForeignKey("catalog.Book", on_delete=models.CASCADE, related_name="translation_requests")
    language = models.ForeignKey("catalog.Language", on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "book", "language"], name="uniq_translation_request"),
        ]
        indexes = [models.Index(fields=["book", "language"])]

    def __str__(self):
        return f"{self.user_id} wants {self.language_id} for book {self.book_id}"
