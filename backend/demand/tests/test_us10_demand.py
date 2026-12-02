from rest_framework.test import APITestCase

from core.testutils import auth, make_book, make_user
from demand.models import TranslationRequest


class US10ARequestTests(APITestCase):
    def setUp(self):
        self.book = make_book(editions=("en", "ru"))
        self.reader = make_user("reader")
        auth(self.client, self.reader)
        self.url = f"/api/v1/books/{self.book.id}/translation-requests/"

    def test_us10a_request_saved_once(self):
        r = self.client.post(self.url, {"language": "kk"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data, {"book_id": self.book.id, "language": "kk", "requested_by_me": True,
                                  "request_count": 1, "created": True})
        again = self.client.post(self.url, {"language": "kk"}, format="json")
        self.assertEqual(again.status_code, 200)
        self.assertFalse(again.data["created"])
        self.assertEqual(again.data["request_count"], 1)
        self.assertEqual(TranslationRequest.objects.filter(user=self.reader).count(), 1)
        detail = self.client.get(f"/api/v1/books/{self.book.id}/")
        self.assertTrue(detail.data["missing_languages"][0]["requested_by_me"])

    def test_us10a_existing_language_400(self):
        r = self.client.post(self.url, {"language": "ru"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["error"]["code"], "LANGUAGE_AVAILABLE")

    def test_us10a_unknown_language_400(self):
        r = self.client.post(self.url, {"language": "xx"}, format="json")
        self.assertEqual(r.data["error"]["code"], "VALIDATION_ERROR")

    def test_us10a_guest_401(self):
        self.client.credentials()
        r = self.client.post(self.url, {"language": "kk"}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.data["error"]["code"], "AUTH_REQUIRED")

    def test_us10a_draft_404(self):
        draft = make_book(published=False)
        r = self.client.post(f"/api/v1/books/{draft.id}/translation-requests/", {"language": "kk"}, format="json")
        self.assertEqual(r.status_code, 404)


class US10BDemandTests(APITestCase):
    def setUp(self):
        self.book = make_book(editions=("en", "ru"))
        for _ in range(3):
            TranslationRequest.objects.create(user=make_user("reader"), book=self.book, language_id="kk")

    def test_us10b_three_then_four(self):
        r = self.client.get(f"/api/v1/books/{self.book.id}/demand/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data, [{"language": "kk", "language_name": "Қазақша", "request_count": 3, "requested_by_me": False}])
        self.assertEqual(self.client.get(f"/api/v1/books/{self.book.id}/").data["missing_languages"][0]["request_count"], 3)
        me = make_user("reader")
        auth(self.client, me)
        post = self.client.post(f"/api/v1/books/{self.book.id}/translation-requests/", {"language": "kk"}, format="json")
        self.assertEqual(post.data["request_count"], 4)
        after = self.client.get(f"/api/v1/books/{self.book.id}/demand/").data[0]
        self.assertEqual((after["request_count"], after["requested_by_me"]), (4, True))

    def test_us10b_demand_endpoint_matches_detail(self):
        me = make_user("reader")
        auth(self.client, me)
        self.client.post(f"/api/v1/books/{self.book.id}/translation-requests/", {"language": "kk"}, format="json")
        demand = self.client.get(f"/api/v1/books/{self.book.id}/demand/").data
        missing = self.client.get(f"/api/v1/books/{self.book.id}/").data["missing_languages"]
        self.assertEqual(demand, missing)

    def test_us10b_counts_are_per_book(self):
        other = make_book(editions=("en", "ru"))
        r = self.client.get(f"/api/v1/books/{other.id}/demand/")
        self.assertEqual(r.data[0]["request_count"], 0)

    def test_us10b_seed_demo_shows_three(self):
        from django.core.management import call_command

        from catalog.models import Book

        call_command("seed_demo", "--reset", verbosity=0)
        steppe = Book.objects.get(title="Steppe Morning")
        r = self.client.get(f"/api/v1/books/{steppe.id}/demand/")
        self.assertEqual(r.data[0]["request_count"], 3)
