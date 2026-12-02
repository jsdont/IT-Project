from django.urls import path

from . import views

urlpatterns = [
    path("reader/settings/", views.ReaderSettingsView.as_view()),
    path("reader/<int:book_id>/content/", views.ReaderContentView.as_view()),
    path("reader/<int:book_id>/segments/<str:key>/", views.ReaderSegmentView.as_view()),
    path("reader/<int:book_id>/progress/", views.ReaderProgressView.as_view()),
]
