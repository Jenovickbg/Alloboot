from django.contrib.auth.models import User
from rest_framework import serializers

from .models import (
    Plan,
    Profile,
    Connection,
    ChatbotConfig,
    Company,
    Subscription,
    FacebookPage,
    WhatsAppNumber,
    Conversation,
    Message,
    BotRule,
    BotFlow,
    BotFlowStep,
)


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    company = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "password", "company"]

    def validate_email(self, value):
        if value and User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Un utilisateur avec cet email existe déjà.")
        return value

    def validate_username(self, value):
        if value and User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Ce pseudo est déjà utilisé.")
        return value

    def create(self, validated_data):
        from django.db import transaction

        company = validated_data.pop("company", "")
        password = validated_data.pop("password")

        with transaction.atomic():
            user = User(**validated_data)
            user.set_password(password)
            user.save()

            free_plan, _ = Plan.objects.get_or_create(
                name="Gratuit",
                defaults={
                    "price": 0,
                    "message_limit": 100,
                    "connection_limit": 1,
                },
            )
            Profile.objects.create(user=user, company=company, plan=free_plan)

            # Module 1 : entreprise + abonnement
            from django.utils import timezone
            company_name = (company or user.username).strip() or "Mon entreprise"
            company_obj = Company.objects.create(
                user=user,
                company_name=company_name,
            )
            Subscription.objects.create(
                company=company_obj,
                plan=free_plan,
                status=Subscription.STATUS_ACTIVE,
                start_date=timezone.now().date(),
                end_date=None,
            )

        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)


class AdminLoginSerializer(serializers.Serializer):
    """Pseudo (username ou email) + mot de passe pour l'accès backoffice."""
    username = serializers.CharField(write_only=True)
    password = serializers.CharField(write_only=True)


class PlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = Plan
        fields = ["id", "name", "price", "message_limit", "connection_limit"]


class ConnectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Connection
        fields = [
            "id",
            "type",
            "display_name",
            "external_id",
            "status",
            "messages_per_month",
            "last_activity",
            "created_at",
        ]
        read_only_fields = ["status", "messages_per_month", "last_activity", "created_at"]


class ProfileSerializer(serializers.ModelSerializer):
    plan = PlanSerializer()

    class Meta:
        model = Profile
        fields = ["company", "plan", "created_at"]


class MeSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer()
    company = serializers.SerializerMethodField()
    is_staff = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "profile", "company", "is_staff"]

    def get_company(self, obj):
        if hasattr(obj, "company") and obj.company:
            return CompanySerializer(obj.company).data
        return None


class ChatbotConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatbotConfig
        fields = [
            "welcome_message",
            "quick_replies",
            "auto_reply_enabled",
            "transfer_to_human",
        ]


# ---------------------------------------------------------------------------
# Multi-tenant : canaux, conversations, moteur de bot
# ---------------------------------------------------------------------------


class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = ["id", "company_name", "created_at"]


class FacebookPageSerializer(serializers.ModelSerializer):
    class Meta:
        model = FacebookPage
        fields = ["id", "page_id", "page_name", "created_at"]
        read_only_fields = ["page_id", "page_name", "created_at"]


class WhatsAppNumberSerializer(serializers.ModelSerializer):
    class Meta:
        model = WhatsAppNumber
        fields = [
            "id",
            "phone_number",
            "phone_number_id",
            "whatsapp_business_account_id",
            "created_at",
        ]
        read_only_fields = ["phone_number_id", "whatsapp_business_account_id", "created_at"]


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ["id", "sender", "message", "created_at"]
        read_only_fields = ["sender", "message", "created_at"]


class ConversationSerializer(serializers.ModelSerializer):
    messages = MessageSerializer(many=True, read_only=True)
    last_message = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ["id", "channel", "client_id", "created_at", "messages", "last_message"]

    def get_last_message(self, obj):
        last = obj.messages.order_by("-created_at").first()
        return MessageSerializer(last).data if last else None


class BotRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = BotRule
        fields = ["id", "keyword", "response", "is_active", "order", "created_at"]


class BotFlowStepSerializer(serializers.ModelSerializer):
    class Meta:
        model = BotFlowStep
        fields = ["id", "message", "next_step", "order", "created_at"]


class BotFlowStepWriteSerializer(serializers.ModelSerializer):
    """Pour créer/éditer une étape (sans next_step, lié automatiquement par ordre)."""

    class Meta:
        model = BotFlowStep
        fields = ["id", "message", "order"]


class BotFlowSerializer(serializers.ModelSerializer):
    steps = BotFlowStepSerializer(many=True, read_only=True)

    class Meta:
        model = BotFlow
        fields = ["id", "flow_name", "trigger_keyword", "is_active", "steps", "created_at"]


class BotFlowCreateUpdateSerializer(serializers.ModelSerializer):
    """Création / mise à jour d'un scénario avec ses étapes (steps = [{ message, order }])."""
    steps = BotFlowStepWriteSerializer(many=True, required=False)

    class Meta:
        model = BotFlow
        fields = ["id", "flow_name", "trigger_keyword", "is_active", "steps"]

    def create(self, validated_data):
        steps_data = validated_data.pop("steps", [])
        flow = BotFlow.objects.create(**validated_data)
        self._create_steps_with_links(flow, steps_data)
        return flow

    def update(self, instance, validated_data):
        steps_data = validated_data.pop("steps", None)
        instance.flow_name = validated_data.get("flow_name", instance.flow_name)
        instance.trigger_keyword = validated_data.get("trigger_keyword", instance.trigger_keyword)
        instance.is_active = validated_data.get("is_active", instance.is_active)
        instance.save()
        if steps_data is not None:
            instance.steps.all().delete()
            self._create_steps_with_links(instance, steps_data)
        return instance

    def _create_steps_with_links(self, flow, steps_data):
        if not steps_data:
            return
        sorted_steps = sorted(steps_data, key=lambda s: s.get("order", 0))
        created = []
        for s in sorted_steps:
            step = BotFlowStep.objects.create(
                flow=flow,
                message=s.get("message", ""),
                order=s.get("order", len(created)),
            )
            created.append(step)
        for i, step in enumerate(created):
            if i + 1 < len(created):
                step.next_step = created[i + 1]
                step.save(update_fields=["next_step"])
