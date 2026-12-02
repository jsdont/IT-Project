from rest_framework.test import APITestCase

from accounts.models import AuthorProfile, User
from core.testutils import STRONG_PASSWORD, make_user


class US01AuthTests(APITestCase):
    def register(self, **kw):
        body = {"email": "new@test.local", "password": STRONG_PASSWORD, "display_name": "Aru", "role": "reader"}
        body.update(kw)
        return self.client.post("/api/v1/auth/register/", body, format="json")

    def test_us01_register_ok(self):
        r = self.register()
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["user"]["email"], "new@test.local")
        self.assertTrue(r.data["token"])

    def test_us01_sc1_login_ok_me_returns_account(self):
        self.register()
        r = self.client.post("/api/v1/auth/login/", {"email": "NEW@test.local", "password": STRONG_PASSWORD}, format="json")
        self.assertEqual(r.status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION="Token " + r.data["token"])
        me = self.client.get("/api/v1/auth/me/")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["display_name"], "Aru")

    def test_us01_sc1_logout_then_private_401(self):
        token = self.register().data["token"]
        self.client.credentials(HTTP_AUTHORIZATION="Token " + token)
        self.assertEqual(self.client.post("/api/v1/auth/logout/").status_code, 204)
        r = self.client.get("/api/v1/auth/me/")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.data["error"]["code"], "AUTH_REQUIRED")

    def test_us01_sc2_wrong_password_401_no_token(self):
        user = make_user(email="exists@test.local")
        r = self.client.post("/api/v1/auth/login/", {"email": "exists@test.local", "password": "wrong-pass-1"}, format="json")
        self.assertEqual(r.status_code, 401)
        self.assertEqual(r.data["error"]["code"], "INVALID_CREDENTIALS")
        self.assertNotIn("token", r.data)
        from rest_framework.authtoken.models import Token

        self.assertFalse(Token.objects.filter(user=user).exists())

    def test_us01_sc3_duplicate_email_409_single_account(self):
        self.register()
        r = self.register(email="New@Test.local")
        self.assertEqual(r.status_code, 409)
        self.assertEqual(r.data["error"]["code"], "EMAIL_TAKEN")
        self.assertEqual(User.objects.filter(email="new@test.local").count(), 1)

    def test_us01_weak_password_400(self):
        r = self.register(password="12345678")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.data["error"]["code"], "VALIDATION_ERROR")
        self.assertIn("password", r.data["error"]["details"])

    def test_us01_author_registration_creates_profile(self):
        r = self.register(email="writer@test.local", role="author", display_name="A. Nurlan")
        self.assertEqual(r.status_code, 201)
        self.assertTrue(AuthorProfile.objects.filter(user__email="writer@test.local", pen_name="A. Nurlan").exists())

    def test_us01_me_without_token_401(self):
        r = self.client.get("/api/v1/auth/me/")
        self.assertEqual(r.status_code, 401)
