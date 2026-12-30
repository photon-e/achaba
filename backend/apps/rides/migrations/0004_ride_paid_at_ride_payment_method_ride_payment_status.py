from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("rides", "0003_ride_cancellation_reason_ride_cancelled_by")]

    operations = [
        migrations.AddField(model_name="ride", name="paid_at", field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name="ride", name="payment_method", field=models.CharField(choices=[("cash", "Cash")], default="cash", max_length=20)),
        migrations.AddField(model_name="ride", name="payment_status", field=models.CharField(choices=[("due", "Due"), ("paid", "Paid")], default="due", max_length=20)),
    ]
