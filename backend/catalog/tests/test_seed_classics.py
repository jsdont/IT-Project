from django.core.management import call_command
from rest_framework.test import APITestCase

from accounts.models import User
from catalog.models import Book, Segment
from catalog.services import check_mapping
from commerce.models import Entitlement, Order
from reading.models import ReadingProgress


class SeedClassicsTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo", verbosity=0)
        cls.existing = set(Book.objects.values_list("id", flat=True))
        call_command("seed_classics", verbosity=0)
        cls.reader = User.objects.get(email="reader1@demo.local")
        cls.book = Book.objects.get(title="Пиковая дама")

    def test_repeat_preserves_book_ids_purchase_and_position(self):
        order = Order.objects.create(
            user=self.reader, book=self.book, amount=self.book.price, status=Order.Status.SUCCESS
        )
        access = Entitlement.objects.create(user=self.reader, book=self.book, order=order)
        position = ReadingProgress.objects.create(
            user=self.reader, book=self.book, language_id="en", segment_key="S3"
        )
        before = list(Book.objects.values_list("pk", "title", "author_id"))
        segment_count = Segment.objects.count()
        call_command("seed_classics", verbosity=0)
        self.assertEqual(before, list(Book.objects.values_list("pk", "title", "author_id")))
        self.assertEqual(Segment.objects.count(), segment_count)
        self.assertTrue(Entitlement.objects.filter(pk=access.pk, user=self.reader, book=self.book).exists())
        position.refresh_from_db()
        self.assertEqual((position.book_id, position.language_id, position.segment_key), (self.book.id, "en", "S3"))

    def test_collection_has_two_aligned_editions_and_disabled_authors(self):
        self.assertEqual(set(Book.objects.values_list("id", flat=True)[:2]), self.existing)
        classics = Book.objects.exclude(id__in=self.existing).select_related("author")
        self.assertEqual(classics.count(), 22)
        self.assertEqual(list(classics.values_list("title", flat=True)[:4]),
                         ["Пиковая дама", "The Little Match Girl", "Парус", "The Tiger"])
        for book in classics:
            with self.subTest(title=book.title):
                self.assertTrue(book.is_published)
                self.assertFalse(book.author.is_active)
                self.assertFalse(book.author.has_usable_password())
                self.assertIn("https://", book.rights_note)
                self.assertLessEqual(len(book.rights_note), 300)
                mapping = check_mapping(book)
                self.assertTrue(mapping["ok"])
                self.assertEqual(len(mapping["editions"]), 2)
                self.assertGreater(mapping["all_keys_count"], book.sample_segments)

    def test_public_sample_does_not_unlock_the_text(self):
        path = f"/api/v1/books/{self.book.pk}/"
        sample = self.client.get(path + "sample/?lang=en").json()
        self.assertTrue(sample["locked"])
        self.assertEqual([p["key"] for p in sample["segments"]], ["S1", "S2"])
        self.assertNotIn("segments", self.client.get(path).json()["editions"][0])
        self.client.force_authenticate(self.reader)
        response = self.client.get(f"/api/v1/reader/{self.book.pk}/content/?lang=en")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json()["error"]["code"], "NOT_OWNED")
