from io import StringIO

from django.core.management import call_command
from rest_framework.test import APITestCase

from catalog.models import Book


class SeedDemoTests(APITestCase):
    def test_seed_is_idempotent_with_reset(self):
        call_command("seed_demo", stdout=StringIO())
        call_command("seed_demo", "--reset", stdout=StringIO())
        call_command("seed_demo", stdout=StringIO())
        books = Book.objects.filter(status="published")
        self.assertEqual(books.count(), 2)
        for book in books:
            eds = list(book.editions.all())
            self.assertEqual(len(eds), 2)
            keys = [set(e.segments.values_list("key", flat=True)) for e in eds]
            self.assertEqual(keys[0], keys[1])
            self.assertGreaterEqual(len(keys[0]), 3)
            self.assertTrue(book.rights_note)

    def test_seed_with_broken_adds_mismatched_book(self):
        call_command("seed_demo", "--reset", "--with-broken", stdout=StringIO())
        book = Book.objects.get(title="Broken Mapping Test")
        ru = book.editions.get(language_id="ru")
        self.assertFalse(ru.segments.filter(key="B3-S3").exists())
