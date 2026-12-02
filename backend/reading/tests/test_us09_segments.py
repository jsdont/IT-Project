from django.core.management import call_command
from rest_framework.test import APITestCase

from catalog.models import Book
from core.testutils import auth, buy, make_book, make_user


class US09SegmentTests(APITestCase):
    def setUp(self):
        self.reader = make_user("reader")
        self.book = make_book(editions=("en", "ru"))
        buy(self.reader, self.book)
        auth(self.client, self.reader)

    def test_us09_sc1_same_key_in_other_language(self):
        r = self.client.get(f"/api/v1/reader/{self.book.id}/segments/B1-S2/?lang=ru")
        self.assertEqual(r.status_code, 200)
        self.assertEqual((r.data["key"], r.data["language"], r.data["order"]), ("B1-S2", "ru", 2))
        self.assertEqual(r.data["text"], "[ru] text of B1-S2")

    def test_us09_sc3_missing_segment_never_returns_another(self):
        call_command("seed_demo", "--reset", "--with-broken", verbosity=0)
        broken = Book.objects.get(title="Broken Mapping Test")
        from accounts.models import User

        auth(self.client, User.objects.get(email="reader1@demo.local"))
        r = self.client.get(f"/api/v1/reader/{broken.id}/segments/B3-S3/?lang=ru")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.data["error"]["code"], "SEGMENT_NOT_FOUND")
        self.assertNotIn("text", r.data)
        ok = self.client.get(f"/api/v1/reader/{broken.id}/segments/B3-S3/?lang=en")
        self.assertEqual(ok.status_code, 200)

    def test_us09_missing_edition_and_not_owned(self):
        r = self.client.get(f"/api/v1/reader/{self.book.id}/segments/B1-S1/?lang=kk")
        self.assertEqual(r.data["error"]["code"], "EDITION_NOT_FOUND")
        other = make_book()
        r = self.client.get(f"/api/v1/reader/{other.id}/segments/B1-S1/?lang=en")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"]["code"], "NOT_OWNED")
