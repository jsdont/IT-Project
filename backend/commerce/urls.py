from django.urls import path

from . import views

urlpatterns = [
    path("orders/", views.OrderCreateView.as_view()),
    path("orders/<int:order_id>/simulate/", views.OrderSimulateView.as_view()),
]
