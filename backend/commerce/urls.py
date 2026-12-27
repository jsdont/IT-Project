from django.urls import path

from . import views

urlpatterns = [
    path("orders/", views.OrderCreateView.as_view()),
    path("orders/<int:order_id>/simulate/", views.OrderSimulateView.as_view()),
    path("library/", views.LibraryView.as_view()),
    path("wishlist/", views.WishlistView.as_view()),
    path("wishlist/<int:book_id>/", views.WishlistItemView.as_view()),
]
