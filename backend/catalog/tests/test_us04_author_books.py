import io

from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from catalog.models import Book
from core.testutils import auth, make_book, make_user


def book_body(**kw):
    body = {
        "title": "My Book",
        "description": "About the steppe.",
        "genre": "fiction",
        "original_language": "en",
        "price": "2.99",
        "rights_declared": True,
        "rights_note": "Own text",
    }
    body.update(kw)
    return body


class US04AuthorBookTests(APITestCase):
    def setUp(self):
        self.author = make_user("author")
        auth(self.client, self.author)

    def test_us04_sc1_create_draft_under_profile(self):
        r = self.client.post("/api/v1/author/books/", book_body(), format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["status"], "draft")
        self.assertTrue(Book.objects.filter(pk=r.data["id"], author=self.author).exists())
        mine = self.client.get("/api/v1/author/books/").data
        self.assertEqual([b["id"] for b in mine], [r.data["id"]])

    def test_us04_sc2_missing_title_400(self):
        body = book_body()
        del body["title"]
        r = self.client.post("/api/v1/author/books/", body, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("title", r.data["error"]["details"])

    def test_us04_sc3_other_author_patch_403_unchanged(self):
        other_book = make_book(published=False, title="Not yours")
        r = self.client.patch(f"/api/v1/author/books/{other_book.id}/", {"title": "Hacked"}, format="json")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"]["code"], "NOT_OWNER")
        other_book.refresh_from_db()
        self.assertEqual(other_book.title, "Not yours")

    def test_us04_reader_gets_403_role_required(self):
        reader = make_user("reader")
        auth(self.client, reader)
        r = self.client.get("/api/v1/author/books/")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.data["error"]["code"], "ROLE_REQUIRED")

    def test_us04_negative_price_400(self):
        r = self.client.post("/api/v1/author/books/", book_body(price="-1"), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("price", r.data["error"]["details"])

    def test_us04_cover_too_big_400(self):
        img = Image.new("RGB", (2400, 2400))
        buf = io.BytesIO()
        img.save(buf, format="BMP")  # uncompressed: > 2 MB
        cover = SimpleUploadedFile("cover.bmp", buf.getvalue(), content_type="image/bmp")
        r = self.client.post("/api/v1/author/books/", book_body(cover=cover), format="multipart")
        self.assertEqual(r.status_code, 400)
        self.assertIn("cover", r.data["error"]["details"])

    def test_us04_cover_ok_multipart(self):
        img = Image.new("RGB", (60, 90), "teal")
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        cover = SimpleUploadedFile("cover.png", buf.getvalue(), content_type="image/png")
        r = self.client.post("/api/v1/author/books/", book_body(cover=cover, rights_declared="true"), format="multipart")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertTrue(r.data["cover_url"].startswith("http://testserver/media/covers/"))
        Book.objects.get(pk=r.data["id"]).cover.delete(save=False)

    def test_us04_profile_get_patch(self):
        r = self.client.patch("/api/v1/author/profile/", {"pen_name": "A. Nurlan", "bio": "Hi"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.client.get("/api/v1/author/profile/").data["pen_name"], "A. Nurlan")
