from datetime import timedelta

from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase

from core.testutils import auth, buy, make_book, make_user
from reading.models import BookOpenEvent


class US08ReaderContentTests(APITestCase):
    def setUp(self):
        self.reader = make_user("reader")
        self.book = make_book(editions=("en", "ru"))
        auth(self.client, self.reader)

    def test_us08_owner_gets_all_segments_in_order(self):
        buy(self.reader, self.book)
        r = self.client.get(f"/api/v1/reader/{self.book.id}/content/?lang=ru")
        self.assertEqual(r.status_code, 200)
        self.assertEqual([s["key"] for s in r.data["segments"]], ["B1-S1", "B1-S2", "B1-S3"])
        self.assertEqual(r.data["segments"][2]["text"], "[ru] text of B1-S3")
        self.assertEqual(r.data["available_languages"], ["en", "ru"])
        self.assertEqual(r.data["language"], "ru")

    def test_us08_not_owner_403(self):
        r = self.client.get(f"/api/v1/reader/{self.book.id}/content/?lang=en")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"]["code"], "NOT_OWNED")

    def test_us08_missing_edition_404(self):
        buy(self.reader, self.book)
        r = self.client.get(f"/api/v1/reader/{self.book.id}/content/?lang=kk")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.data["error"]["code"], "EDITION_NOT_FOUND")

    def test_us08_author_reads_own_book_without_purchase(self):
        auth(self.client, self.book.author)
        r = self.client.get(f"/api/v1/reader/{self.book.id}/content/?lang=en")
        self.assertEqual(r.status_code, 200)

    def test_us08_unknown_book_404_and_auth_required(self):
        self.assertEqual(self.client.get("/api/v1/reader/99999/content/").status_code, 404)
        self.client.credentials()
        self.assertEqual(self.client.get(f"/api/v1/reader/{self.book.id}/content/").status_code, 401)

    def test_us08_default_language_from_progress_then_original(self):
        buy(self.reader, self.book)
        self.assertEqual(self.client.get(f"/api/v1/reader/{self.book.id}/content/").data["language"], "en")
        self.client.put(f"/api/v1/reader/{self.book.id}/progress/", {"language": "ru", "segment_key": "B1-S2"}, format="json")
        self.assertEqual(self.client.get(f"/api/v1/reader/{self.book.id}/content/").data["language"], "ru")

    def test_us08_at_most_five_queries(self):
        buy(self.reader, self.book)
        self.client.put(f"/api/v1/reader/{self.book.id}/progress/", {"language": "ru", "segment_key": "B1-S2"}, format="json")
        for url in (f"/api/v1/reader/{self.book.id}/content/", f"/api/v1/reader/{self.book.id}/content/?lang=en"):
            with CaptureQueriesContext(connection) as ctx:
                r = self.client.get(url)
            self.assertEqual(r.status_code, 200)
            self.assertLessEqual(len(ctx.captured_queries), 5, [q["sql"] for q in ctx.captured_queries])

    def test_us08_open_event_throttled(self):
        buy(self.reader, self.book)
        for _ in range(3):
            self.client.get(f"/api/v1/reader/{self.book.id}/content/?lang=en")
        self.assertEqual(BookOpenEvent.objects.filter(user=self.reader, book=self.book).count(), 1)
        BookOpenEvent.objects.update(opened_at=BookOpenEvent.objects.first().opened_at - timedelta(minutes=31))
        self.client.get(f"/api/v1/reader/{self.book.id}/content/?lang=ru")
        self.assertEqual(BookOpenEvent.objects.filter(user=self.reader, book=self.book).count(), 2)

    def test_us08_author_open_not_counted(self):
        auth(self.client, self.book.author)
        self.client.get(f"/api/v1/reader/{self.book.id}/content/")
        self.assertFalse(BookOpenEvent.objects.exists())


class US08ProgressSettingsTests(APITestCase):
    def setUp(self):
        self.reader = make_user("reader")
        self.book = make_book(editions=("en", "ru"))
        buy(self.reader, self.book)
        auth(self.client, self.reader)
        self.url = f"/api/v1/reader/{self.book.id}/progress/"

    def test_us08_progress_and_settings_restored(self):
        empty = self.client.get(self.url)
        self.assertEqual(empty.status_code, 200)
        self.assertEqual(empty.content, b"null")
        r = self.client.put(self.url, {"language": "en", "segment_key": "B1-S2"}, format="json")
        self.assertEqual(r.status_code, 200)
        s = self.client.put("/api/v1/reader/settings/",
                            {"font_family": "sans", "font_size": 22, "theme": "dark", "line_height": "1.80"}, format="json")
        self.assertEqual(s.status_code, 200)
        # "close and reopen": a fresh client with the same token
        p = self.client.get(self.url).data
        self.assertEqual((p["language"], p["segment_key"]), ("en", "B1-S2"))
        self.assertEqual(self.client.get("/api/v1/reader/settings/").data,
                         {"font_family": "sans", "font_size": 22, "theme": "dark", "line_height": "1.80"})

    def test_us08_settings_defaults_created(self):
        self.assertEqual(self.client.get("/api/v1/reader/settings/").data,
                         {"font_family": "serif", "font_size": 18, "theme": "light", "line_height": "1.60"})

    def test_us08_unknown_segment_key_400(self):
        r = self.client.put(self.url, {"language": "en", "segment_key": "NOPE"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["error"]["code"], "VALIDATION_ERROR")
        self.assertIn("segment_key", r.data["error"]["details"])

    def test_us08_font_size_out_of_range_400(self):
        for body in ({"font_size": 40}, {"font_size": 12}, {"line_height": "2.50"}, {"theme": "neon"}):
            data = {"font_family": "serif", "font_size": 18, "theme": "light", "line_height": "1.60", **body}
            r = self.client.put("/api/v1/reader/settings/", data, format="json")
            self.assertEqual(r.status_code, 400, body)

    def test_us08_progress_requires_ownership(self):
        other = make_book()
        r = self.client.put(f"/api/v1/reader/{other.id}/progress/", {"language": "en", "segment_key": "B1-S1"}, format="json")
        self.assertEqual(r.status_code, 403)

    def test_us08_library_shows_progress_and_sorts_recent_first(self):
        older = make_book()
        buy(self.reader, older)
        self.client.put(self.url, {"language": "ru", "segment_key": "B1-S2"}, format="json")
        lib = self.client.get("/api/v1/library/").data
        self.assertEqual(lib[0]["book_id"], self.book.id)
        self.assertEqual(lib[0]["progress"]["segment_key"], "B1-S2")
        self.assertEqual(lib[0]["progress"]["language"], "ru")
        self.assertIsNone(lib[1]["progress"])
