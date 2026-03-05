"""
Client API Labyrinthe (paiement mobile RDC).
POST init → pending + reference ; callback final avec status code 2=SUCCESS, 3=FAILED.
"""
import logging
import requests

from django.conf import settings

logger = logging.getLogger(__name__)


def init_payment(phone: str, amount: float, currency: str, country: str, callback_url: str) -> dict:
    """
    Initie un paiement Labyrinthe.
    Retourne {"ok": True, "reference": "...", "raw": {...}} ou {"ok": False, "error": "..."}.
    """
    url = getattr(settings, "LABYRINTHE_API_URL", "")
    token = getattr(settings, "LABYRINTHE_API_TOKEN", "")
    if not url or not token:
        logger.warning("LABYRINTHE_API_URL or LABYRINTHE_API_TOKEN not set")
        return {"ok": False, "error": "Configuration paiement manquante"}

    phone_clean = "".join(c for c in str(phone) if c.isdigit())[-10:]
    if len(phone_clean) != 10:
        return {"ok": False, "error": "Numéro de téléphone invalide (10 chiffres)"}

    payload = {
        "token": token,
        "phone": phone_clean,
        "amount": float(amount),
        "currency": currency or getattr(settings, "DEFAULT_CURRENCY", "CDF"),
        "country": country or getattr(settings, "DEFAULT_COUNTRY", "CD"),
        "callback": callback_url,
    }
    try:
        r = requests.post(url, json=payload, timeout=15)
        data = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
        if r.status_code == 200 and data.get("reference") or data.get("pending"):
            return {
                "ok": True,
                "reference": data.get("reference") or data.get("ref") or "",
                "raw": data,
            }
        return {
            "ok": False,
            "error": data.get("message") or data.get("error") or f"HTTP {r.status_code}",
            "raw": data,
        }
    except requests.RequestException as e:
        logger.exception("Labyrinthe init_payment error")
        return {"ok": False, "error": str(e), "raw": None}
