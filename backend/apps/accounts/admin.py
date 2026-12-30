from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import RiderProfile, RiderVerificationDocument, User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    model = User
    ordering = ("id",)
    list_display = ("id", "phone_number", "role", "is_staff", "otp_verified")
    search_fields = ("phone_number",)
    fieldsets = (
        (None, {"fields": ("phone_number", "password", "role", "otp_code", "otp_verified")}),
        ("Permissions", {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        ("Important dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("phone_number", "role", "password1", "password2"),
            },
        ),
    )


@admin.register(RiderProfile)
class RiderProfileAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "is_verified", "is_online", "bike_number", "phone")
    list_filter = ("is_verified", "is_online")
    search_fields = ("user__phone_number", "user__first_name", "user__last_name", "bike_number")
    actions = ("verify_riders", "unverify_riders")

    @admin.action(description="Verify selected riders")
    def verify_riders(self, request, queryset):
        queryset.update(is_verified=True)

    @admin.action(description="Remove verification from selected riders")
    def unverify_riders(self, request, queryset):
        queryset.update(is_verified=False, is_online=False)


@admin.register(RiderVerificationDocument)
class RiderVerificationDocumentAdmin(admin.ModelAdmin):
    list_display = ("id", "rider", "kind", "status", "uploaded_at", "reviewed_at")
    list_filter = ("kind", "status", "uploaded_at")
    search_fields = ("rider__user__phone_number", "rider__bike_number", "review_notes")
    readonly_fields = ("uploaded_at",)
    actions = ("approve_documents", "request_resubmission")

    @admin.action(description="Approve selected verification documents")
    def approve_documents(self, request, queryset):
        from django.utils import timezone
        queryset.update(status=RiderVerificationDocument.Status.APPROVED, review_notes="", reviewed_at=timezone.now())

    @admin.action(description="Reject selected documents (add notes in document record)")
    def request_resubmission(self, request, queryset):
        from django.utils import timezone
        queryset.update(status=RiderVerificationDocument.Status.REJECTED, reviewed_at=timezone.now())
