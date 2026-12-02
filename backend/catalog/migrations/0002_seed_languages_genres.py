from django.db import migrations

LANGUAGES = [("en", "English"), ("ru", "Русский"), ("kk", "Қазақша")]
GENRES = [
    ("essay", "Essay"),
    ("fairy-tale", "Fairy tale"),
    ("fiction", "Fiction"),
    ("non-fiction", "Non-fiction"),
    ("poetry", "Poetry"),
]


def seed(apps, schema_editor):
    Language = apps.get_model("catalog", "Language")
    Genre = apps.get_model("catalog", "Genre")
    for code, name in LANGUAGES:
        Language.objects.update_or_create(code=code, defaults={"name": name})
    for slug, name in GENRES:
        Genre.objects.update_or_create(slug=slug, defaults={"name": name})


def unseed(apps, schema_editor):
    apps.get_model("catalog", "Language").objects.filter(code__in=[c for c, _ in LANGUAGES]).delete()
    apps.get_model("catalog", "Genre").objects.filter(slug__in=[s for s, _ in GENRES]).delete()


class Migration(migrations.Migration):
    dependencies = [("catalog", "0001_languages_genres")]
    operations = [migrations.RunPython(seed, unseed)]
