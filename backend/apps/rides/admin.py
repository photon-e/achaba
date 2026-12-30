from django.contrib import admin

from .models import Ride, RideMessage


@admin.register(Ride)
class RideAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "rider", "status", "fare", "distance_km", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("user__phone_number", "rider__phone_number")
    readonly_fields = ("created_at", "updated_at", "accepted_at", "started_at", "completed_at")
    ordering = ("-created_at",)


@admin.register(RideMessage)
class RideMessageAdmin(admin.ModelAdmin):
    list_display = ("id", "ride", "sender", "created_at")
    search_fields = ("body", "sender__phone_number")
    readonly_fields = ("created_at",)
