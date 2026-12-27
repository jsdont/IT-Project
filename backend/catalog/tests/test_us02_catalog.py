from django.db import connection
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APITestCase

from core.testutils import make_book, make_user


class US02CatalogTests(APITestCase):
    def setUp(self):
        self.nurlan = make_user("author", display_name="A. Nurlan")
        self.bekova = make_user("author", display_name="S. Bekova")
        self.steppe = make_book(self.nurlan, title="Steppe Morning", editions=("en", "ru"), genre="fiction")
        self.aul = make_book(self.bekova, title="Aul Under Stars", editions=("ru", "kk"), genre="fairy-tale")
        self.draft = make_book(self.nurlan, title="Steppe Draft", published=False)

    def ids(self, url):
        r = self.client.get(url)
        self.assertEqual(r.status_code, 200)
        return {b["id"] for b in r.data["results"]}

    def test_us02_lists_only_published(self):
        self.assertEqual(self.ids("/api/v1/books/"), {self.steppe.id, self.aul.id})

    def test_us02_search_by_title(self):
        self.assertEqual(self.ids("/api/v1/books/?q=steppe"), {self.steppe.id})

    def test_us02_search_by_author(self):
        self.assertEqual(self.ids("/api/v1/books/?q=bekova"), {self.aul.id})

    def test_us02_cyrillic_search_ignores_case_and_treats_punctuation_literally(self):
        story = make_book(self.nurlan, title="Пиковая дама")
        self.bekova.author_profile.pen_name = "Антон Чехов"
        self.bekova.author_profile.save()
        self.assertEqual(self.ids("/api/v1/books/?q=пиковая"), {story.id})
        self.assertEqual(self.ids("/api/v1/books/?q=чЕХОВ&language=kk"), {self.aul.id})
        self.assertEqual(self.ids("/api/v1/books/?q=пик.вая"), set())

    def test_us02_filter_language_and_genre_and(self):
        self.assertEqual(self.ids("/api/v1/books/?language=ru"), {self.steppe.id, self.aul.id})
        self.assertEqual(self.ids("/api/v1/books/?language=ru&genre=fiction"), {self.steppe.id})
        self.assertEqual(self.ids("/api/v1/books/?language=kk&genre=fiction"), set())

    def test_us02_no_match_returns_empty_results(self):
        r = self.client.get("/api/v1/books/?q=zzzz")
        self.assertEqual(r.data["results"], [])
        self.assertEqual(r.data["count"], 0)

    def test_us02_item_shape(self):
        r = self.client.get("/api/v1/books/?q=steppe")
        item = r.data["results"][0]
        self.assertEqual(item["languages"], ["en", "ru"])
        self.assertEqual(item["author_name"], "A. Nurlan")
        self.assertEqual(item["genre"]["slug"], "fiction")
        self.assertEqual(item["currency"], "USD")

    def test_us02_pagination_and_no_n_plus_one(self):
        for i in range(13):
            make_book(self.nurlan, title=f"Extra {i}")
        with CaptureQueriesContext(connection) as ctx:
            r = self.client.get("/api/v1/books/")
        self.assertEqual(r.data["count"], 15)
        self.assertEqual(len(r.data["results"]), 12)
        self.assertIsNotNone(r.data["next"])
        self.assertLessEqual(len(ctx.captured_queries), 4)

    def test_us02_q_too_long_is_400(self):
        r = self.client.get("/api/v1/books/?q=" + "x" * 101)
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["error"]["code"], "VALIDATION_ERROR")
