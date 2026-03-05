"""
Webhooks pour recevoir les messages Messenger et WhatsApp.
Vérification (GET) et réception des événements (POST), puis envoi au moteur de bot
et renvoi de la réponse au client.
"""
import hashlib
import hmac
import json
import logging
from django.conf import settings
from django.http import HttpResponse
from django.utils.decorators import method_decorator
from django.views import View
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from api.models import Conversation, FacebookPage, WhatsAppNumber
from api.services.bot_engine import BotEngine
from api.services.messaging import send_facebook_message, send_whatsapp_message

logger = logging.getLogger(__name__)

# Clés de configuration (à définir dans settings.py)
FACEBOOK_VERIFY_TOKEN = getattr(settings, "FACEBOOK_WEBHOOK_VERIFY_TOKEN", "alloboot_verify_token")
WHATSAPP_VERIFY_TOKEN = getattr(settings, "WHATSAPP_WEBHOOK_VERIFY_TOKEN", "alloboot_wa_verify_token")
WHATSAPP_APP_SECRET = getattr(settings, "WHATSAPP_APP_SECRET", "")


# ---------------------------------------------------------------------------
# Facebook Messenger
# ---------------------------------------------------------------------------


@method_decorator(csrf_exempt, name="dispatch")
class FacebookWebhookView(View):
    """
    GET : vérification du webhook (hub.mode, hub.verify_token, hub.challenge).
    POST : réception des événements (messages, etc.).
    """

    def get(self, request):
        mode = request.GET.get("hub.mode")
        token = request.GET.get("hub.verify_token")
        challenge = request.GET.get("hub.challenge")
        if mode == "subscribe" and token == FACEBOOK_VERIFY_TOKEN and challenge:
            return HttpResponse(challenge, content_type="text/plain")
        return HttpResponse("Forbidden", status=403)

    def post(self, request):
        try:
            body = json.loads(request.body)
        except json.JSONDecodeError:
            return HttpResponse("Bad Request", status=400)

        if body.get("object") != "page":
            return HttpResponse("OK", status=200)

        for entry in body.get("entries", []):
            for event in entry.get("messaging", []):
                if "message" in event and not event.get("message", {}).get("is_echo"):
                    self._handle_message(entry.get("id"), event)
        return HttpResponse("OK", status=200)

    def _handle_message(self, page_id: str, event: dict):
        sender_id = event.get("sender", {}).get("id")
        message = event.get("message", {})
        text = message.get("text", "").strip()
        if not text:
            # Message avec pièce jointe uniquement : réponse par défaut
            text = "[Message non texte]"

        try:
            page = FacebookPage.objects.get(page_id=page_id)
        except FacebookPage.DoesNotExist:
            logger.warning("Page Facebook inconnue: page_id=%s", page_id)
            return

        engine = BotEngine(
            company_id=page.company_id,
            channel=Conversation.CHANNEL_FACEBOOK,
            client_id=sender_id,
        )
        response_text = engine.process(text)
        send_facebook_message(page.page_access_token, sender_id, response_text)


# ---------------------------------------------------------------------------
# WhatsApp Cloud API
# ---------------------------------------------------------------------------


def _verify_whatsapp_signature(request) -> bool:
    """Vérifie la signature X-Hub-Signature-256 (HMAC SHA256)."""
    if not WHATSAPP_APP_SECRET:
        return True
    signature = request.headers.get("X-Hub-Signature-256", "")
    if not signature.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(
        WHATSAPP_APP_SECRET.encode(),
        request.body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(signature, expected)


@method_decorator(csrf_exempt, name="dispatch")
class WhatsAppWebhookView(View):
    """
    GET : vérification (hub.mode, hub.verify_token, hub.challenge).
    POST : réception des messages (entry[].changes[].value.messages).
    """

    def get(self, request):
        mode = request.GET.get("hub.mode")
        token = request.GET.get("hub.verify_token")
        challenge = request.GET.get("hub.challenge")
        if mode == "subscribe" and token == WHATSAPP_VERIFY_TOKEN and challenge:
            return HttpResponse(challenge, content_type="text/plain")
        return HttpResponse("Forbidden", status=403)

    def post(self, request):
        if not _verify_whatsapp_signature(request):
            return HttpResponse("Forbidden", status=403)
        try:
            body = json.loads(request.body)
        except json.JSONDecodeError:
            return HttpResponse("Bad Request", status=400)

        for entry in body.get("entry", []):
            for change in entry.get("changes", []):
                if change.get("field") != "messages":
                    continue
                value = change.get("value", {})
                metadata = value.get("metadata", {})
                phone_number_id = metadata.get("phone_number_id")
                for msg in value.get("messages", []):
                    self._handle_message(phone_number_id, value, msg)
        return HttpResponse("OK", status=200)

    def _handle_message(self, phone_number_id: str, value: dict, msg: dict):
        from_wa_id = msg.get("from")
        text_obj = msg.get("text", {})
        text = (text_obj.get("body") or "").strip()
        if not text:
            text = "[Message non texte]"

        try:
            wa = WhatsAppNumber.objects.get(phone_number_id=phone_number_id)
        except WhatsAppNumber.DoesNotExist:
            logger.warning("Numéro WhatsApp inconnu: phone_number_id=%s", phone_number_id)
            return

        engine = BotEngine(
            company_id=wa.company_id,
            channel=Conversation.CHANNEL_WHATSAPP,
            client_id=from_wa_id,
        )
        response_text = engine.process(text)
        send_whatsapp_message(
            wa.phone_number_id,
            wa.access_token,
            from_wa_id,
            response_text,
        )
