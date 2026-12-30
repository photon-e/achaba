from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import RiderProfile, RiderVerificationDocument


User = get_user_model()


class RiderProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = RiderProfile
        fields = ("is_online", "is_verified", "bike_number", "phone", "current_lat", "current_lng", "rating")


class UserSerializer(serializers.ModelSerializer):
    rider_profile = RiderProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ("id", "phone_number", "first_name", "last_name", "email", "role", "rider_profile")


class RegisterSerializer(serializers.ModelSerializer):
    bike_number = serializers.CharField(required=False, allow_blank=True, max_length=30)

    class Meta:
        model = User
        fields = ("phone_number", "first_name", "last_name", "email", "role", "password", "bike_number")
        extra_kwargs = {"password": {"write_only": True}}

    def validate_phone_number(self, value):
        value = value.strip()
        if not value.startswith("+") or not value[1:].isdigit() or not 10 <= len(value[1:]) <= 15:
            raise serializers.ValidationError("Enter a valid phone number with country code, such as +2348012345678.")
        if User.objects.filter(phone_number=value).exists():
            raise serializers.ValidationError("An account with this phone number already exists.")
        return value

    def validate(self, attrs):
        if attrs.get("role") == User.Role.RIDER and not attrs.get("bike_number", "").strip():
            raise serializers.ValidationError({"bike_number": "Bike registration number is required for rider accounts."})
        return attrs

    def create(self, validated_data):
        bike_number = validated_data.pop("bike_number", "")
        password = validated_data.pop("password")
        user = User.objects.create_user(**validated_data, password=password, otp_verified=True)
        if user.role == User.Role.RIDER:
            RiderProfile.objects.create(
                user=user,
                bike_number=bike_number.strip(),
                phone=user.phone_number,
            )
        return user


class OTPRequestSerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=20)


class OTPVerifySerializer(serializers.Serializer):
    phone_number = serializers.CharField(max_length=20)
    otp_code = serializers.CharField(max_length=6)


class RiderStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = RiderProfile
        fields = ("is_online", "current_lat", "current_lng")


class RiderVerificationDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = RiderVerificationDocument
        fields = ("id", "kind", "file", "status", "review_notes", "uploaded_at", "reviewed_at")
        read_only_fields = ("id", "status", "review_notes", "uploaded_at", "reviewed_at")
