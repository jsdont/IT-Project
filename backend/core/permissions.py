from rest_framework.permissions import BasePermission

from .exceptions import ApiError


class IsAuthenticatedApi(BasePermission):
    """Like IsAuthenticated, but always yields the contract 401 AUTH_REQUIRED."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            raise ApiError(401, "AUTH_REQUIRED", "Authentication required.")
        return True


class IsAuthor(IsAuthenticatedApi):
    def has_permission(self, request, view):
        super().has_permission(request, view)
        if request.user.role != "author":
            raise ApiError(403, "ROLE_REQUIRED", "Author account required.")
        return True


def ensure_book_owner(user, book):
    """Raise 403 NOT_OWNER unless the user is the book's author."""
    if book.author_id != user.id:
        raise ApiError(403, "NOT_OWNER", "You are not the author of this book.")
