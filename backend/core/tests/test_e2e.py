"""BE-17: the whole reader journey through the public API (plan §8.4, end-to-end path)."""

from django.core.management import call_command
from rest_framework.test import APITestCase

from catalog.models import Book


class EndToEndTests(APITestCase):
    def test_full_path_register_buy_read_switch_request(self):
        call_command("seed_demo", "--reset", verbosity=0)
        api = "/api/v1"

        # 1. a new reader signs up
        r = self.client.post(f"{api}/auth/register/", {"email": "new.reader@test.local", "password": "Steppe-Morning-42",
                                                       "display_name": "New Reader", "role": "reader"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.client.credentials(HTTP_AUTHORIZATION=f"Token {r.data['token']}")

        # 2. finds "Steppe Morning" by search + ru filter
        found = self.client.get(f"{api}/books/?q=steppe&language=ru").data["results"]
        self.assertEqual([b["title"] for b in found], ["Steppe Morning"])
        book_id = found[0]["id"]

        # 3. sample is locked
        sample = self.client.get(f"{api}/books/{book_id}/sample/").data
        self.assertTrue(sample["locked"])
        self.assertEqual(len(sample["segments"]), Book.objects.get(pk=book_id).sample_segments)

        # 4. failure gives nothing, success unlocks every edition
        order = self.client.post(f"{api}/orders/", {"book_id": book_id}, format="json").data
        self.assertEqual(self.client.post(f"{api}/orders/{order['id']}/simulate/", {"result": "failure"}, format="json").data["status"], "failed")
        self.assertEqual(self.client.get(f"{api}/reader/{book_id}/content/").status_code, 403)
        order = self.client.post(f"{api}/orders/", {"book_id": book_id}, format="json").data
        paid = self.client.post(f"{api}/orders/{order['id']}/simulate/", {"result": "success"}, format="json").data
        self.assertEqual(paid["status"], "success")

        # 5. library lists the book once
        lib = self.client.get(f"{api}/library/").data
        self.assertEqual([i["book_id"] for i in lib], [book_id])
        self.assertIsNone(lib[0]["progress"])

        # 6. settings + progress survive a "reopen"
        self.client.put(f"{api}/reader/settings/", {"font_family": "serif", "font_size": 22, "theme": "dark", "line_height": "1.60"}, format="json")
        en = self.client.get(f"{api}/reader/{book_id}/content/?lang=en").data
        key = en["segments"][1]["key"]
        self.client.put(f"{api}/reader/{book_id}/progress/", {"language": "en", "segment_key": key}, format="json")
        reopened = self.client.get(f"{api}/reader/{book_id}/content/").data
        self.assertEqual(reopened["language"], "en")
        self.assertEqual(self.client.get(f"{api}/reader/{book_id}/progress/").data["segment_key"], key)
        self.assertEqual(self.client.get(f"{api}/reader/settings/").data["theme"], "dark")
        self.assertEqual(self.client.get(f"{api}/library/").data[0]["progress"]["segment_key"], key)

        # 7. switch en -> ru on the same segment
        ru = self.client.get(f"{api}/reader/{book_id}/segments/{key}/?lang=ru").data
        self.assertEqual((ru["key"], ru["language"]), (key, "ru"))

        # 8. request the missing Kazakh translation: 3 -> 4
        before = self.client.get(f"{api}/books/{book_id}/").data["missing_languages"]
        self.assertEqual([(m["language"], m["request_count"]) for m in before], [("kk", 3)])
        req = self.client.post(f"{api}/books/{book_id}/translation-requests/", {"language": "kk"}, format="json").data
        self.assertEqual((req["request_count"], req["created"]), (4, True))


class ApiDocsTests(APITestCase):
    def test_openapi_schema_and_docs_render(self):
        schema = self.client.get("/api/schema/")
        self.assertEqual(schema.status_code, 200)
        self.assertIn(b"/api/v1/orders/{order_id}/simulate/", schema.content)
        self.assertEqual(self.client.get("/api/docs/").status_code, 200)
