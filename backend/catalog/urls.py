from django.urls import path

from . import views

urlpatterns = [
    path("languages/", views.LanguageListView.as_view()),
    path("genres/", views.GenreListView.as_view()),
]
