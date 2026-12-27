from rest_framework.test import APITestCase

from core.testutils import auth, buy, make_book, make_user


class WishlistTests(APITestCase):
    url = "/api/v1/wishlist/"

    def setUp(self):
        self.reader = make_user()
        self.book = make_book()
        self.item = f"{self.url}{self.book.id}/"
        auth(self.client, self.reader)

    def test_login_required(self):
        self.client.credentials()
        self.assertEqual(self.client.get(self.url).status_code, 401)
        self.assertEqual(self.client.put(self.item, {}, format="json").status_code, 401)
        self.assertEqual(self.client.delete(self.item).status_code, 401)

    def test_idempotence_order_and_privacy(self):
        other = make_book()
        self.assertEqual(self.client.get(self.url).data, [])
        self.assertEqual(self.client.put(self.item, {}, format="json").status_code, 204)
        self.client.put(f"{self.url}{other.id}/", {}, format="json")
        self.assertEqual(self.client.put(self.item, {}, format="json").status_code, 204)
        with self.assertNumQueries(3):  # token, books and authors, editions
            cards = self.client.get(self.url).data
        self.assertEqual([b["id"] for b in cards], [other.id, self.book.id])
        catalog = self.client.get("/api/v1/books/").data["results"]
        self.assertEqual(cards[1], next(b for b in catalog if b["id"] == self.book.id))
        auth(self.client, make_user())
        self.assertEqual(self.client.get(self.url).data, [])
        self.assertEqual(self.client.delete(self.item).status_code, 204)
        auth(self.client, self.reader)
        self.assertEqual(self.client.get(self.url).data, cards)
        for _ in range(2):
            self.assertEqual(self.client.delete(self.item).status_code, 204)
        self.assertEqual(self.client.get(self.url).data, [cards[0]])

    def test_only_published_books(self):
        draft = make_book(published=False)
        self.assertEqual(self.client.put(f"{self.url}{draft.id}/", {}, format="json").status_code, 404)
        self.assertEqual(self.client.put(f"{self.url}99999999/", {}, format="json").status_code, 404)
        self.assertEqual(self.client.get(self.url).data, [])

    def test_favorite_does_not_unlock_text_and_survives_purchase(self):
        self.client.put(self.item, {}, format="json")
        content = f"/api/v1/reader/{self.book.id}/content/"
        self.assertEqual(self.client.get(content).status_code, 403)
        order = self.client.post("/api/v1/orders/", {"book_id": self.book.id}, format="json").data
        self.client.post(f"/api/v1/orders/{order['id']}/simulate/", {"result": "success"}, format="json")
        self.assertEqual(self.client.get(content).status_code, 200)
        self.assertEqual([b["id"] for b in self.client.get(self.url).data], [self.book.id])
        self.client.delete(self.item)
        self.assertEqual(self.client.get(content).status_code, 200)


class LibraryProgressTests(APITestCase):
    def test_correct_edition_and_position_for_arbitrary_keys(self):
        reader = make_user()
        auth(self.client, reader)
        book = make_book(keys=("intro", "middle", "end"))
        buy(reader, book)
        buy(reader, make_book(keys=("alpha", "omega")))
        # The test edition is intentionally shorter than the original.
        book.editions.get(language_id="ru").segments.filter(key="end").delete()
        response = self.client.put(
            f"/api/v1/reader/{book.id}/progress/",
            {"language": "ru", "segment_key": "middle"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        with self.assertNumQueries(4):  # token, owned books, edition counts, saved positions
            reading, unopened = self.client.get("/api/v1/library/").data
        self.assertEqual(reading["book_id"], book.id)
        self.assertEqual(reading["segment_count"], 2)
        self.assertEqual(reading["progress"]["segment_order"], 2)
        self.assertEqual(reading["progress"]["segment_key"], "middle")
        self.assertEqual(unopened["segment_count"], 2)
        self.assertIsNone(unopened["progress"])
