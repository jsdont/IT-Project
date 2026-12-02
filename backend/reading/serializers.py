from rest_framework import serializers

from .models import ReaderSettings


class ReaderSettingsSerializer(serializers.ModelSerializer):
    font_size = serializers.IntegerField(min_value=14, max_value=28)
    line_height = serializers.DecimalField(max_digits=3, decimal_places=2, min_value=None, max_value=None)

    class Meta:
        model = ReaderSettings
        fields = ["font_family", "font_size", "theme", "line_height"]

    def validate_line_height(self, value):
        from decimal import Decimal

        if not (Decimal("1.20") <= value <= Decimal("2.00")):
            raise serializers.ValidationError("Must be between 1.20 and 2.00.")
        return value


class ProgressSerializer(serializers.Serializer):
    language = serializers.CharField(max_length=8)
    segment_key = serializers.CharField(max_length=32)
