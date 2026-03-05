"""
Envoi de messages vers Messenger et WhatsApp (Meta Graph API / Cloud API).
"""
import logging
from typing import Any

import requests

logger = logging.getLogger(__name__)


def send_facebook_message(page_access_token: str, recipient_psid: str, text: str) -> bool:
    """
    Envoie un message texte sur Messenger via l'API Send.
    https://developers.facebook.com/docs/messenger-platform/send-messages
    """
    url = "https://graph.facebook.com/v18.0/me/messages"
    params = {"access_token": page_access_token}
    payload = {
        "recipient": {"id": recipient_psid},
        "message": {"text": text},
    }
    try:
        resp = requests.post(url, params=params, json=payload, timeout=10)
        resp.raise_for_status()
        return True
    except requests.RequestException as e:
        logger.exception("Erreur envoi Messenger: %s", e)
        return False


def send_whatsapp_message(
    phone_number_id: str,
    access_token: str,
    to_wa_id: str,
    text: str,
) -> bool:
    """
    Envoie un message texte via WhatsApp Cloud API.
    https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages
    """
    url = f"https://graph.facebook.com/v18.0/{phone_number_id}/messages"
    headers = {"Authorization": f"Bearer {access_token}"}
    payload = {
        "messaging_product": "whatsapp",
        "recipient_type": "individual",
        "to": to_wa_id.replace("+", "").replace(" ", ""),
        "type": "text",
        "text": {"body": text},
    }
    try:
        resp = requests.post(url, headers=headers, json=payload, timeout=10)
        resp.raise_for_status()
        return True
    except requests.RequestException as e:
        logger.exception("Erreur envoi WhatsApp: %s", e)
        return False
