from django.contrib import admin

from .models import Book, BookEdition, Genre, Language, Segment

admin.site.register([Language, Genre, Book, BookEdition, Segment])
