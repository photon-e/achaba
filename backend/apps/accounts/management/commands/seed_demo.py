from django.core.management.base import BaseCommand

from apps.accounts.models import RiderProfile, User

CUSTOMER_PHONE = "+2348011111111"
RIDER_PHONE = "+2348022222222"
DEMO_PASSWORD = "demo1234"
LAGOS_LAT = 6.5244
LAGOS_LNG = 3.3792


class Command(BaseCommand):
    help = "Seed demo customer and rider accounts for local SQLite development."

    def handle(self, *args, **options):
        customer, created = User.objects.get_or_create(
            phone_number=CUSTOMER_PHONE,
            defaults={"role": User.Role.CUSTOMER, "otp_verified": True},
        )
        if created or not customer.check_password(DEMO_PASSWORD):
            customer.set_password(DEMO_PASSWORD)
            customer.otp_verified = True
            customer.save()

        rider, created = User.objects.get_or_create(
            phone_number=RIDER_PHONE,
            defaults={"role": User.Role.RIDER, "otp_verified": True},
        )
        if created or not rider.check_password(DEMO_PASSWORD):
            rider.set_password(DEMO_PASSWORD)
            rider.otp_verified = True
            rider.save()

        profile, _ = RiderProfile.objects.get_or_create(
            user=rider,
            defaults={
                "bike_number": "ACH-001",
                "phone": RIDER_PHONE,
                "current_lat": LAGOS_LAT,
                "current_lng": LAGOS_LNG,
                "is_online": False,
            },
        )
        profile.bike_number = "ACH-001"
        profile.current_lat = LAGOS_LAT
        profile.current_lng = LAGOS_LNG
        profile.save()

        self.stdout.write(self.style.SUCCESS("Demo accounts ready:"))
        self.stdout.write(f"  Customer {CUSTOMER_PHONE} / OTP login or password {DEMO_PASSWORD}")
        self.stdout.write(f"  Rider    {RIDER_PHONE} / OTP login or password {DEMO_PASSWORD}")