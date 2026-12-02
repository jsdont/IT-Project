from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APITestCase

from catalog.models import Book
from catalog.parsers import ParseError, parse_segmented_text
from core.testutils import auth, make_book, make_user

TXT = "##SEG B1-S1\nOne.\n\n##SEG B1-S2\nTwo.\n\n##SEG B1-S3\nThree.\n"


def txt(content, name="ed.txt"):
    return SimpleUploadedFile(name, content.encode("utf-8"), content_type="text/plain")


class ParserTests(APITestCase):
    def test_parser_reads_segments_in_order(self):
        segs = parse_segmented_text(TXT)
        self.assertEqual([s["key"] for s in segs], ["B1-S1", "B1-S2", "B1-S3"])
        self.assertEqual(segs[1]["text"], "Two.")

    def test_parser_rejects_duplicate_keys(self):
        with self.assertRaisesRegex(ParseError, "duplicate"):
            parse_segmented_text("##SEG A\nx\n##SEG A\ny\n")

    def test_parser_rejects_empty_segment(self):
        with self.assertRaisesRegex(ParseError, "empty"):
            parse_segmented_text("##SEG A\n\n##SEG B\ny\n")


class US05AEditionTests(APITestCase):
    def setUp(self):
        self.author = make_user("author")
        auth(self.client, self.author)
        self.book = make_book(author=self.author, editions=(), published=False, original_language="en")

    def add(self, lang, content=TXT):
        return self.client.post(
            f"/api/v1/author/books/{self.book.id}/editions/",
            {"language": lang, "edition_title": "T", "file": txt(content)},
            format="multipart",
        )

    def test_us05a_add_edition_ok(self):
        r = self.add("en")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(r.data["segment_keys"], ["B1-S1", "B1-S2", "B1-S3"])
        self.assertTrue(r.data["is_original"])

    def test_us05a_duplicate_language_409(self):
        self.add("en")
        r = self.add("en")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["error"]["code"], "DUPLICATE_LANGUAGE")

    def test_us05a_bad_file_marker_400_with_line(self):
        r = self.add("ru", "Hello\n##SEG A\nx")
        self.assertEqual(r.status_code, 400)
        self.assertTrue(r.data["error"]["details"]["file"][0].startswith("Line 1:"))

    def test_us05a_json_segments(self):
        r = self.client.post(
            f"/api/v1/author/books/{self.book.id}/editions/",
            {"language": "ru", "segments": [{"key": "B1-S1", "text": "Раз"}]},
            format="json",
        )
        self.assertEqual(r.status_code, 201)
        self.assertFalse(r.data["is_original"])

    def test_us05a_delete_edition_draft_only(self):
        self.add("en")
        self.assertEqual(self.client.delete(f"/api/v1/author/books/{self.book.id}/editions/en/").status_code, 204)
        published = make_book(author=self.author)
        r = self.client.delete(f"/api/v1/author/books/{published.id}/editions/en/")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["error"]["code"], "BOOK_PUBLISHED")

    def test_us05a_add_edition_to_published_409(self):
        published = make_book(author=self.author, editions=("en", "ru"))
        r = self.client.post(
            f"/api/v1/author/books/{published.id}/editions/", {"language": "kk", "file": txt(TXT)}, format="multipart"
        )
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["error"]["code"], "BOOK_PUBLISHED")


class US05BPublishTests(APITestCase):
    def setUp(self):
        self.author = make_user("author")
        auth(self.client, self.author)

    def publish(self, book):
        return self.client.post(f"/api/v1/author/books/{book.id}/publish/")

    def test_us05b_publish_ok_when_keys_match(self):
        book = make_book(author=self.author, published=False)
        self.assertTrue(self.client.get(f"/api/v1/author/books/{book.id}/").data["can_publish"])
        r = self.publish(book)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["status"], "published")
        self.assertIsNotNone(r.data["published_at"])

    def test_us05b_mismatch_422_lists_unmatched_stays_draft(self):
        book = make_book(author=self.author, published=False)
        book.editions.get(language_id="ru").segments.get(key="B1-S3").delete()
        check = self.client.get(f"/api/v1/author/books/{book.id}/mapping-check/").data
        self.assertEqual(check["unmatched"], {"en": [], "ru": ["B1-S3"]})
        r = self.publish(book)
        self.assertEqual(r.status_code, 422)
        self.assertEqual(r.data["error"]["code"], "PUBLISH_BLOCKED")
        self.assertIn("MAPPING_MISMATCH", r.data["error"]["details"]["reasons"])
        self.assertEqual(r.data["error"]["details"]["unmatched"]["ru"], ["B1-S3"])
        book.refresh_from_db()
        self.assertEqual(book.status, Book.Status.DRAFT)

    def test_us05b_one_edition_422_not_enough(self):
        book = make_book(author=self.author, editions=("en",), published=False)
        r = self.publish(book)
        self.assertEqual(r.status_code, 422)
        self.assertIn("NOT_ENOUGH_EDITIONS", r.data["error"]["details"]["reasons"])

    def test_us05b_no_rights_422(self):
        book = make_book(author=self.author, published=False, rights_declared=False)
        r = self.publish(book)
        self.assertEqual(r.status_code, 422)
        self.assertIn("RIGHTS_NOT_DECLARED", r.data["error"]["details"]["reasons"])
