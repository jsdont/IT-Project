from django.urls import path

from . import views

urlpatterns = [
    path("books/<int:book_id>/translation-requests/", views.TranslationRequestView.as_view()),
    path("books/<int:book_id>/demand/", views.DemandView.as_view()),
]
