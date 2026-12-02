from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class ReadingProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reading_progress")
    book = models.ForeignKey("catalog.Book", on_delete=models.CASCADE, related_name="reading_progress")
    language = models.ForeignKey("catalog.Language", on_delete=models.PROTECT)
    segment_key = models.CharField(max_length=32)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "book"], name="uniq_progress")]


class ReaderSettings(models.Model):
    class Font(models.TextChoices):
        SERIF = "serif", "Serif"
        SANS = "sans", "Sans"
        MONO = "mono", "Mono"

    class Theme(models.TextChoices):
        LIGHT = "light", "Light"
        SEPIA = "sepia", "Sepia"
        DARK = "dark", "Dark"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reader_settings")
    font_family = models.CharField(max_length=10, choices=Font.choices, default=Font.SERIF)
    font_size = models.PositiveSmallIntegerField(default=18, validators=[MinValueValidator(14), MaxValueValidator(28)])
    theme = models.CharField(max_length=10, choices=Theme.choices, default=Theme.LIGHT)
    line_height = models.DecimalField(
        max_digits=3,
        decimal_places=2,
        default=Decimal("1.60"),
        validators=[MinValueValidator(Decimal("1.20")), MaxValueValidator(Decimal("2.00"))],
    )


class BookOpenEvent(models.Model):
    """One row per (user, book) opening, at most once per 30 minutes (data for US-11)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="book_opens")
    book = models.ForeignKey("catalog.Book", on_delete=models.CASCADE, related_name="open_events")
    language = models.ForeignKey("catalog.Language", on_delete=models.PROTECT)
    opened_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        indexes = [models.Index(fields=["user", "book", "opened_at"])]
