from rest_framework.test import APITestCase


class ReferenceDataTests(APITestCase):
    def test_languages_match_contract(self):
        r = self.client.get("/api/v1/languages/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(
            r.data,
            [{"code": "en", "name": "English"}, {"code": "ru", "name": "Русский"}, {"code": "kk", "name": "Қазақша"}],
        )

    def test_genres_match_contract(self):
        r = self.client.get("/api/v1/genres/")
        self.assertEqual([g["slug"] for g in r.data], ["essay", "fairy-tale", "fiction", "non-fiction", "poetry"])
