"""OpenAPI for /api/docs/. Views are plain APIViews, so each one names its input serializer
via `schema_serializer`; response shapes are documented in docs/API-CONTRACT.md."""

from drf_spectacular.openapi import AutoSchema


class ApiSchema(AutoSchema):
    def _get_serializer(self):
        ser = getattr(self.view, "schema_serializer", None)
        return ser() if ser else None

    def get_tags(self):
        parts = [p for p in self.path.split("/") if p and not p.startswith("{")]
        return [parts[2] if len(parts) > 2 else "api"]
