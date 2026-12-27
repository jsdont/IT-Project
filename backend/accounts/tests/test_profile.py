from rest_framework.test import APITestCase

from core.testutils import STRONG_PASSWORD, auth, make_user


class ProfileTests(APITestCase):
    me = "/api/v1/auth/me/"
    password = "/api/v1/auth/password/"

    def setUp(self):
        self.user = make_user()
        self.old_token = auth(self.client, self.user)

    def test_profile_changes_only_my_preferences(self):
        profile = self.client.get(self.me).data
        self.assertEqual(profile["avatar"], "pine")
        self.assertEqual(profile["preferred_language"], "")
        other = make_user()
        result = self.client.patch(self.me, {
            "display_name": "  Aru  ", "avatar": "ocean", "preferred_language": "kk",
            "email": other.email, "id": other.id, "role": "author", "is_staff": True,
        }, format="json")
        self.assertEqual(result.status_code, 200)
        self.assertEqual(self.client.get(self.me).data, {
            **profile, "display_name": "Aru", "avatar": "ocean", "preferred_language": "kk",
        })
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_staff)
        self.assertEqual(self.client.patch(self.me, {"preferred_language": ""}, format="json").status_code, 200)
        self.assertEqual(self.client.get(self.me).data["preferred_language"], "")

    def test_author_public_pen_name_is_independent(self):
        author = make_user("author")
        auth(self.client, author)
        self.client.patch(self.me, {"display_name": "Account name"}, format="json")
        self.assertEqual(self.client.get(self.me).data["display_name"], "Account name")
        self.assertEqual(self.client.get("/api/v1/author/profile/").data["pen_name"], author.display_name)

    def test_invalid_preferences_rejected_together(self):
        result = self.client.patch(self.me, {
            "display_name": " ", "preferred_language": "xx", "avatar": "#000",
        }, format="json")
        self.assertEqual(result.status_code, 400)
        self.assertEqual(set(result.data["error"]["details"]), {"display_name", "avatar", "preferred_language"})

    def test_password_requires_current_password_and_valid_replacement(self):
        for current, new, field in (
            ("wrong", "Another-Strong-Secret-83", "current_password"),
            (STRONG_PASSWORD, "123456789", "new_password"),
            (STRONG_PASSWORD, STRONG_PASSWORD, "new_password"),
            (STRONG_PASSWORD, " Surrounding spaces ", "new_password"),
        ):
            result = self.client.post(self.password, {
                "current_password": current, "new_password": new,
            }, format="json")
            self.assertEqual(result.status_code, 400)
            self.assertIn(field, result.data["error"]["details"])
        self.assertEqual(self.client.get(self.me).status_code, 200)

    def test_update_password_rotates_token(self):
        new = "New-Library-Secret-83"
        result = self.client.post(self.password, {
            "current_password": STRONG_PASSWORD, "new_password": new,
        }, format="json")
        self.assertEqual(result.status_code, 200)
        self.assertNotEqual(result.data["token"], self.old_token.key)
        self.assertEqual(self.client.get(self.me).status_code, 401)
        self.client.credentials(HTTP_AUTHORIZATION="Token " + result.data["token"])
        self.assertEqual(self.client.get(self.me).status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(new))
        self.assertFalse(self.user.check_password(STRONG_PASSWORD))

    def test_signed_out_access_is_rejected(self):
        self.client.credentials()
        self.assertEqual(self.client.patch(self.me, {}, format="json").status_code, 401)
        self.assertEqual(self.client.post(self.password, {}, format="json").status_code, 401)
