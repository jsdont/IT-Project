from django.contrib import admin

from .models import BookOpenEvent, ReaderSettings, ReadingProgress

admin.site.register(ReadingProgress)
admin.site.register(ReaderSettings)
admin.site.register(BookOpenEvent)
