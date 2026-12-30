from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("accounts", "0003_riderprofile_is_verified")]

    operations = [
        migrations.CreateModel(
            name="RiderVerificationDocument",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("kind", models.CharField(choices=[("identity", "Identity document"), ("bike", "Bike registration")], max_length=20)),
                ("file", models.FileField(upload_to="rider-verification/%Y/%m/")),
                ("status", models.CharField(choices=[("pending", "Pending review"), ("approved", "Approved"), ("rejected", "Needs resubmission")], default="pending", max_length=20)),
                ("review_notes", models.CharField(blank=True, max_length=500)),
                ("reviewed_at", models.DateTimeField(blank=True, null=True)),
                ("uploaded_at", models.DateTimeField(auto_now_add=True)),
                ("rider", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="documents", to="accounts.riderprofile")),
            ],
        ),
    ]
