from rest_framework.test import APITestCase

from core.testutils import make_book


class US03BSampleTests(APITestCase):
    def test_us03b_only_sample_segments_and_locked(self):
        book = make_book(sample_segments=2)
        r = self.client.get(f"/api/v1/books/{book.id}/sample/?lang=en")
        self.assertEqual(r.status_code, 200)
        self.assertEqual([s["key"] for s in r.data["segments"]], ["B1-S1", "B1-S2"])
        self.assertEqual(r.data["total_segments"], 3)
        self.assertTrue(r.data["locked"])
        self.assertNotIn("text of B1-S3", str(r.content))

    def test_us03b_default_language_is_original(self):
        book = make_book(editions=("ru", "en"))
        r = self.client.get(f"/api/v1/books/{book.id}/sample/")
        self.assertEqual(r.data["language"], "ru")

    def test_us03b_not_locked_when_sample_covers_all(self):
        book = make_book(keys=("A", "B"), sample_segments=2)
        r = self.client.get(f"/api/v1/books/{book.id}/sample/?lang=ru")
        self.assertFalse(r.data["locked"])

    def test_us03b_unknown_language_404(self):
        book = make_book()
        r = self.client.get(f"/api/v1/books/{book.id}/sample/?lang=kk")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.data["error"]["code"], "EDITION_NOT_FOUND")

    def test_us03b_foreign_draft_404(self):
        book = make_book(published=False)
        r = self.client.get(f"/api/v1/books/{book.id}/sample/")
        self.assertEqual(r.status_code, 404)
