from rest_framework.test import APITestCase

from core.testutils import auth, make_book, make_user


class US03ABookPageTests(APITestCase):
    def test_us03a_detail_has_metadata_and_languages(self):
        book = make_book(price="2.99")
        r = self.client.get(f"/api/v1/books/{book.id}/")
        self.assertEqual(r.status_code, 200)
        for field in ("title", "author_name", "genre", "price", "cover_url", "editions", "description"):
            self.assertIn(field, r.data)
        self.assertEqual(r.data["price"], "2.99")
        self.assertEqual([e["language"] for e in r.data["editions"]], ["en", "ru"])
        self.assertEqual(r.data["editions"][0]["segment_count"], 3)
        self.assertTrue(r.data["editions"][0]["is_original"])

    def test_us03a_missing_language_listed(self):
        book = make_book()
        r = self.client.get(f"/api/v1/books/{book.id}/")
        self.assertEqual([m["language"] for m in r.data["missing_languages"]], ["kk"])
        self.assertEqual(r.data["missing_languages"][0]["request_count"], 0)

    def test_us03a_foreign_draft_404(self):
        book = make_book(published=False)
        r = self.client.get(f"/api/v1/books/{book.id}/")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.data["error"]["code"], "NOT_FOUND")

    def test_us03a_owner_sees_own_draft(self):
        author = make_user("author")
        book = make_book(author=author, published=False)
        auth(self.client, author)
        r = self.client.get(f"/api/v1/books/{book.id}/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["status"], "draft")
        self.assertTrue(r.data["is_mine"])
