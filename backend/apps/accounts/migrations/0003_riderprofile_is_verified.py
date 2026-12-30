from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("accounts", "0002_user_email")]

    operations = [
        migrations.AddField(
            model_name="riderprofile",
            name="is_verified",
            field=models.BooleanField(default=False),
        ),
    ]
