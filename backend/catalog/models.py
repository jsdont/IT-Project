from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.db.models import Q


class Language(models.Model):
    code = models.CharField(max_length=5, primary_key=True)
    name = models.CharField(max_length=40)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return self.code


class Genre(models.Model):
    slug = models.SlugField(max_length=40, primary_key=True)
    name = models.CharField(max_length=60)

    class Meta:
        ordering = ["slug"]

    def __str__(self):
        return self.slug


SEGMENT_KEY_RE = r"^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$"
segment_key_validator = RegexValidator(SEGMENT_KEY_RE, "Segment key must match " + SEGMENT_KEY_RE)


class Book(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="books")
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True, max_length=3000)
    genre = models.ForeignKey(Genre, on_delete=models.PROTECT, related_name="books")
    original_language = models.ForeignKey(Language, on_delete=models.PROTECT, related_name="original_books")
    price = models.DecimalField(max_digits=8, decimal_places=2)
    cover = models.ImageField(upload_to="covers/", blank=True)
    rights_declared = models.BooleanField(default=False)
    rights_note = models.CharField(max_length=300, blank=True)
    sample_segments = models.PositiveSmallIntegerField(
        default=2, validators=[MinValueValidator(1), MaxValueValidator(10)]
    )
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-published_at", "-id"]
        indexes = [models.Index(fields=["status", "genre"]), models.Index(fields=["title"])]
        constraints = [models.CheckConstraint(condition=Q(price__gte=0), name="price_gte_0")]

    def __str__(self):
        return self.title

    @property
    def is_published(self):
        return self.status == self.Status.PUBLISHED


class BookEdition(models.Model):
    book = models.ForeignKey(Book, on_delete=models.CASCADE, related_name="editions")
    language = models.ForeignKey(Language, on_delete=models.PROTECT, related_name="editions")
    edition_title = models.CharField(max_length=200, blank=True)
    is_original = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_original", "language_id"]
        constraints = [models.UniqueConstraint(fields=["book", "language"], name="uniq_edition_language")]

    def save(self, *args, **kwargs):
        self.is_original = self.language_id == self.book.original_language_id
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.book_id}:{self.language_id}"


class Segment(models.Model):
    edition = models.ForeignKey(BookEdition, on_delete=models.CASCADE, related_name="segments")
    key = models.CharField(max_length=32, validators=[segment_key_validator])
    order = models.PositiveIntegerField()
    text = models.TextField(max_length=20000)

    class Meta:
        ordering = ["order"]
        constraints = [
            models.UniqueConstraint(fields=["edition", "key"], name="uniq_segment_key"),
            models.UniqueConstraint(fields=["edition", "order"], name="uniq_segment_order"),
        ]
        indexes = [models.Index(fields=["edition", "order"])]

    def __str__(self):
        return self.key
