from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ("rides", "0002_ridemessage_rideshare"),
    ]

    operations = [
        migrations.AddField(model_name="ride", name="cancellation_reason", field=models.CharField(blank=True, max_length=250)),
        migrations.AddField(
            model_name="ride", name="cancelled_by",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="cancelled_rides", to=settings.AUTH_USER_MODEL),
        ),
    ]
