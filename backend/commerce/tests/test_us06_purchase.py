from rest_framework.test import APITestCase

from commerce.models import Entitlement, Order
from core.testutils import auth, buy, make_book, make_user


class US06PurchaseTests(APITestCase):
    def setUp(self):
        self.reader = make_user("reader")
        self.book = make_book(editions=("en", "ru"), price="2.99")
        auth(self.client, self.reader)

    def order(self):
        r = self.client.post("/api/v1/orders/", {"book_id": self.book.id}, format="json")
        self.assertIn(r.status_code, (200, 201))
        return r.data

    def sim(self, order_id, result):
        return self.client.post(f"/api/v1/orders/{order_id}/simulate/", {"result": result}, format="json")

    def test_us06_sc1_success_grants_both_editions(self):
        o = self.order()
        self.assertEqual(o["status"], "pending")
        self.assertEqual(o["amount"], "2.99")
        r = self.sim(o["id"], "success")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["status"], "success")
        self.assertEqual(r.data["entitlement"]["book_id"], self.book.id)
        self.assertEqual(Order.objects.filter(user=self.reader, book=self.book, status="success").count(), 1)
        self.assertEqual(Entitlement.objects.filter(user=self.reader, book=self.book).count(), 1)
        detail = self.client.get(f"/api/v1/books/{self.book.id}/")
        self.assertTrue(detail.data["owned"])
        self.assertEqual(len(detail.data["editions"]), 2)

    def test_us06_sc2_failure_and_cancel_grant_nothing(self):
        for result, status in (("failure", "failed"), ("cancelled", "cancelled")):
            o = self.order()
            r = self.sim(o["id"], result)
            self.assertEqual(r.data["status"], status)
            self.assertIsNone(r.data["entitlement"])
        self.assertFalse(Entitlement.objects.exists())
        self.assertFalse(self.client.get(f"/api/v1/books/{self.book.id}/").data["owned"])
        content = self.client.get(f"/api/v1/reader/{self.book.id}/content/?lang=en")
        self.assertEqual(content.status_code, 403)
        self.assertEqual(content.data["error"]["code"], "NOT_OWNED")

    def test_us06_sc3_repeat_success_is_idempotent(self):
        o = self.order()
        first = self.sim(o["id"], "success")
        second = self.sim(o["id"], "success")
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.data, first.data)
        self.assertEqual(Entitlement.objects.count(), 1)
        self.assertEqual(Order.objects.filter(status="success").count(), 1)

    def test_us06_pending_order_reused(self):
        r1 = self.client.post("/api/v1/orders/", {"book_id": self.book.id}, format="json")
        r2 = self.client.post("/api/v1/orders/", {"book_id": self.book.id}, format="json")
        self.assertEqual(r1.status_code, 201)
        self.assertEqual(r2.status_code, 200)
        self.assertEqual(r1.data["id"], r2.data["id"])

    def test_us06_already_owned_409(self):
        buy(self.reader, self.book)
        r = self.client.post("/api/v1/orders/", {"book_id": self.book.id}, format="json")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["error"]["code"], "ALREADY_OWNED")

    def test_us06_success_after_failure_is_order_final(self):
        o = self.order()
        self.sim(o["id"], "failure")
        r = self.sim(o["id"], "success")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["error"]["code"], "ORDER_FINAL")
        self.assertFalse(Entitlement.objects.exists())

    def test_us06_foreign_order_404(self):
        o = self.order()
        auth(self.client, make_user("reader"))
        r = self.sim(o["id"], "success")
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.data["error"]["code"], "NOT_FOUND")

    def test_us06_draft_book_404(self):
        draft = make_book(published=False)
        r = self.client.post("/api/v1/orders/", {"book_id": draft.id}, format="json")
        self.assertEqual(r.status_code, 404)

    def test_us06_invalid_result_400(self):
        o = self.order()
        r = self.sim(o["id"], "maybe")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["error"]["code"], "VALIDATION_ERROR")

    def test_us06_requires_auth(self):
        self.client.credentials()
        r = self.client.post("/api/v1/orders/", {"book_id": self.book.id}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.data["error"]["code"], "AUTH_REQUIRED")

    def test_us06_author_cannot_buy_own_book(self):
        auth(self.client, self.book.author)
        r = self.client.post("/api/v1/orders/", {"book_id": self.book.id}, format="json")
        self.assertEqual(r.status_code, 409)
