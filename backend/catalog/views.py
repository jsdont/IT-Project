from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Genre, Language
from .serializers import GenreSerializer, LanguageSerializer


class LanguageListView(APIView):
    def get(self, request):
        order = {"en": 0, "ru": 1, "kk": 2}
        langs = sorted(Language.objects.all(), key=lambda l: (order.get(l.code, 99), l.code))
        return Response(LanguageSerializer(langs, many=True).data)


class GenreListView(APIView):
    def get(self, request):
        return Response(GenreSerializer(Genre.objects.all(), many=True).data)
