from decimal import Decimal

from django.conf import settings
from rest_framework import serializers

from .models import Book, Genre, Language


class LanguageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Language
        fields = ["code", "name"]


class GenreSerializer(serializers.ModelSerializer):
    class Meta:
        model = Genre
        fields = ["slug", "name"]


ALLOWED_COVER_FORMATS = {"JPEG", "PNG", "WEBP"}


class BookWriteSerializer(serializers.ModelSerializer):
    genre = serializers.SlugRelatedField(slug_field="slug", queryset=Genre.objects.all())
    original_language = serializers.SlugRelatedField(slug_field="code", queryset=Language.objects.all())
    price = serializers.DecimalField(max_digits=8, decimal_places=2, min_value=Decimal("0"))
    cover = serializers.ImageField(required=False, allow_null=True)
    description = serializers.CharField(required=False, allow_blank=True, max_length=3000)
    sample_segments = serializers.IntegerField(required=False, min_value=1, max_value=10)

    class Meta:
        model = Book
        fields = [
            "title",
            "description",
            "genre",
            "original_language",
            "price",
            "cover",
            "rights_declared",
            "rights_note",
            "sample_segments",
        ]

    def validate_title(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("This field may not be blank.")
        return value

    def validate_cover(self, value):
        if not value:
            return value
        if value.size > settings.MAX_COVER_BYTES:
            raise serializers.ValidationError("Cover must be 2 MB or smaller.")
        fmt = getattr(getattr(value, "image", None), "format", None)
        if fmt and fmt.upper() not in ALLOWED_COVER_FORMATS:
            raise serializers.ValidationError("Cover must be JPG, PNG or WEBP.")
        return value

    def validate_original_language(self, value):
        book = self.instance
        if book is not None and book.status == Book.Status.PUBLISHED and value.code != book.original_language_id:
            raise serializers.ValidationError("The original language of a published book cannot change.")
        return value
