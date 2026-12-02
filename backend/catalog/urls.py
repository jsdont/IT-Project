from django.urls import path

from . import views

urlpatterns = [
    path("languages/", views.LanguageListView.as_view()),
    path("genres/", views.GenreListView.as_view()),
    path("books/", views.BookListView.as_view()),
    path("books/<int:book_id>/", views.BookDetailView.as_view()),
    path("books/<int:book_id>/sample/", views.BookSampleView.as_view()),
    path("author/books/", views.AuthorBookListView.as_view()),
    path("author/books/<int:book_id>/", views.AuthorBookDetailView.as_view()),
    path("author/books/<int:book_id>/editions/", views.AuthorEditionCreateView.as_view()),
    path("author/books/<int:book_id>/editions/<str:lang>/", views.AuthorEditionDeleteView.as_view()),
    path("author/books/<int:book_id>/mapping-check/", views.AuthorMappingCheckView.as_view()),
    path("author/books/<int:book_id>/publish/", views.AuthorPublishView.as_view()),
]
