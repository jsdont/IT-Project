from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='user',
            name='avatar',
            field=models.CharField(choices=[('pine', 'Pine'), ('ocean', 'Ocean'), ('plum', 'Plum'), ('clay', 'Clay'), ('honey', 'Honey'), ('slate', 'Slate')], default='pine', max_length=8),
        ),
        migrations.AddField(
            model_name='user',
            name='preferred_language',
            field=models.CharField(blank=True, choices=[('', 'Original'), ('en', 'English'), ('ru', 'Русский'), ('kk', 'Қазақша')], default='', max_length=2),
        ),
    ]
