from rest_framework.test import APITestCase

from core.testutils import auth, buy, make_book, make_user


class US07LibraryTests(APITestCase):
    def setUp(self):
        self.reader = make_user("reader")
        auth(self.client, self.reader)

    def test_us07_purchased_book_appears_once(self):
        book = make_book(title="Steppe Morning")
        o = self.client.post("/api/v1/orders/", {"book_id": book.id}, format="json").data
        self.client.post(f"/api/v1/orders/{o['id']}/simulate/", {"result": "success"}, format="json")
        self.client.post(f"/api/v1/orders/{o['id']}/simulate/", {"result": "success"}, format="json")
        r = self.client.get("/api/v1/library/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual([i["book_id"] for i in r.data], [book.id])
        item = r.data[0]
        self.assertEqual(item["title"], "Steppe Morning")
        self.assertEqual(item["languages"], ["en", "ru"])
        self.assertIsNone(item["progress"])
        self.assertIn("granted_at", item)

    def test_us07_new_user_library_empty(self):
        self.assertEqual(self.client.get("/api/v1/library/").data, [])

    def test_us07_failed_purchase_not_in_library(self):
        book = make_book()
        o = self.client.post("/api/v1/orders/", {"book_id": book.id}, format="json").data
        self.client.post(f"/api/v1/orders/{o['id']}/simulate/", {"result": "failure"}, format="json")
        self.assertEqual(self.client.get("/api/v1/library/").data, [])

    def test_us07_other_users_books_hidden(self):
        buy(make_user("reader"), make_book())
        self.assertEqual(self.client.get("/api/v1/library/").data, [])

    def test_us07_newest_grant_first_without_progress(self):
        a, b = make_book(), make_book()
        buy(self.reader, a)
        buy(self.reader, b)
        self.assertEqual([i["book_id"] for i in self.client.get("/api/v1/library/").data], [b.id, a.id])

    def test_us07_same_timestamp_newest_purchase_first(self):
        from commerce.models import Entitlement

        a, b = make_book(), make_book()
        buy(self.reader, a)
        buy(self.reader, b)
        Entitlement.objects.filter(user=self.reader).update(granted_at=Entitlement.objects.first().granted_at)
        self.assertEqual([i["book_id"] for i in self.client.get("/api/v1/library/").data], [b.id, a.id])

    def test_us07_requires_auth(self):
        self.client.credentials()
        self.assertEqual(self.client.get("/api/v1/library/").status_code, 401)
