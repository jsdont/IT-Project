from rest_framework.decorators import api_view
from rest_framework.response import Response

from .exceptions import error_body


@api_view(["GET"])
def health(request):
    return Response({"status": "ok"})


def api_not_found(request, *args, **kwargs):
    from django.http import JsonResponse

    return JsonResponse(error_body("NOT_FOUND", "Not found."), status=404)
