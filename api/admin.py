from django.contrib import admin

from .models import Plan, Profile, Connection, ChatbotConfig


@admin.register(Plan)
class PlanAdmin(admin.ModelAdmin):
    list_display = ("name", "price", "message_limit", "connection_limit", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name",)


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "company", "plan", "created_at")
    search_fields = ("user__username", "user__email", "company")
    list_filter = ("plan",)


@admin.register(Connection)
class ConnectionAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "type",
        "display_name",
        "status",
        "messages_per_month",
        "last_activity",
    )
    list_filter = ("type", "status")
    search_fields = ("display_name", "external_id", "user__email")


@admin.register(ChatbotConfig)
class ChatbotConfigAdmin(admin.ModelAdmin):
    list_display = ("user", "auto_reply_enabled", "transfer_to_human", "updated_at")
    search_fields = ("user__username", "user__email")
