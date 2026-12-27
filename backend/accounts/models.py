from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, password, **extra):
        if not email:
            raise ValueError("Email is required")
        email = self.normalize_email(email).lower()
        extra.setdefault("display_name", email.split("@")[0])
        user = self.model(email=email, **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("is_staff", True)
        extra.setdefault("is_superuser", True)
        return self._create_user(email, password, **extra)


class User(AbstractUser):
    class Role(models.TextChoices):
        READER = "reader", "Reader"
        AUTHOR = "author", "Author"

    class Avatar(models.TextChoices):
        PINE = "pine", "Pine"
        OCEAN = "ocean", "Ocean"
        PLUM = "plum", "Plum"
        CLAY = "clay", "Clay"
        HONEY = "honey", "Honey"
        SLATE = "slate", "Slate"

    username = None
    first_name = None
    last_name = None
    email = models.EmailField("email address", max_length=254, unique=True)
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.READER)
    display_name = models.CharField(max_length=80)
    avatar = models.CharField(max_length=8, choices=Avatar.choices, default=Avatar.PINE)
    preferred_language = models.CharField(
        max_length=2, blank=True, default="",
        choices=[("", "Original"), ("en", "English"), ("ru", "Русский"), ("kk", "Қазақша")],
    )

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["display_name"]

    objects = UserManager()

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.email


class AuthorProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="author_profile")
    pen_name = models.CharField(max_length=120)
    bio = models.TextField(blank=True, max_length=2000)

    def __str__(self):
        return self.pen_name
