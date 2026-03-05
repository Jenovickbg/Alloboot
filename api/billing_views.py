"""
Billing : plans, subscription, subscribe, renew, callback Labyrinthe.
"""
import logging
from django.conf import settings
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods
from django.utils.decorators import method_decorator
from rest_framework import status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from api.models import Plan, Company, Subscription, Payment
from api.views import get_company_for_user, SessionAuthenticationNoCSRF
from api.services.billing import (
    get_current_subscription,
    create_free_subscription,
    activate_subscription_after_payment,
)
from api.services.labyrinthe import init_payment

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Callback Labyrinthe (POST, secret dans l'URL)
# ---------------------------------------------------------------------------

@csrf_exempt
@require_http_methods(["POST"])
def labyrinthe_callback(request):
    """
    Callback Labyrinthe : vérifie secret, idempotence, puis code 2=SUCCESS / 3=FAILED.
    URL : POST /api/payments/labyrinthe/callback/?secret=...
    Body JSON : results.status.code (2=SUCCESS, 3=FAILED), reference ou order_number pour identifier le payment.
    """
    secret = request.GET.get("secret") or request.POST.get("secret")
    expected = getattr(settings, "LABYRINTHE_CALLBACK_SECRET", "")
    if not expected or secret != expected:
        return Response({"detail": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)

    try:
        import json
        body = json.loads(request.body) if request.body else {}
    except Exception:
        body = {}

    raw = body
    results = body.get("results") or body.get("result") or {}
    status_info = results.get("status") if isinstance(results, dict) else {}
    code = status_info.get("code") if isinstance(status_info, dict) else None
    reference = (
        body.get("reference")
        or results.get("reference")
        or body.get("ref")
        or (results.get("reference") if isinstance(results, dict) else None)
    )

    if reference is None:
        reference = body.get("order_number") or results.get("order_number")

    if not reference:
        return Response({"detail": "reference manquante"}, status=status.HTTP_400_BAD_REQUEST)

    payment = Payment.objects.filter(reference=str(reference)).first()
    if not payment:
        payment = Payment.objects.filter(order_number=reference).first()
    if not payment:
        logger.warning("Labyrinthe callback: payment not found for reference=%s", reference)
        return Response({"detail": "Paiement introuvable"}, status=status.HTTP_404_NOT_FOUND)

    # Idempotence
    if payment.status == Payment.STATUS_SUCCESS:
        return Response({"status": "ok", "message": "Déjà traité"})

    payment.raw_callback_payload = raw
    payment.save(update_fields=["raw_callback_payload", "updated_at"])

    if code == 2:  # SUCCESS
        payment.status = Payment.STATUS_SUCCESS
        payment.paid_at = timezone.now()
        payment.save(update_fields=["status", "paid_at", "updated_at"])
        activate_subscription_after_payment(payment)
        return Response({"status": "ok", "message": "Paiement réussi"})
    if code == 3:  # FAILED
        payment.status = Payment.STATUS_FAILED
        payment.save(update_fields=["status", "updated_at"])
        return Response({"status": "ok", "message": "Paiement échoué"})

    return Response({"detail": "Code statut inconnu"}, status=status.HTTP_400_BAD_REQUEST)


# ---------------------------------------------------------------------------
# DRF Billing views
# ---------------------------------------------------------------------------

class BillingPlansListView(APIView):
    """GET /api/billing/plans — Liste des plans (FREE, STANDARD, PREMIUM)."""
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        plans = Plan.objects.filter(is_active=True).order_by("price")
        data = [
            {
                "id": p.id,
                "code": p.code,
                "name": p.name,
                "price": float(p.price),
                "currency": p.currency,
                "message_limit_per_month": p.message_limit,
                "support_level": p.support_level,
            }
            for p in plans
        ]
        return Response(data)


class BillingSubscriptionView(APIView):
    """GET /api/billing/subscription — Abonnement courant de la company."""
    authentication_classes = [SessionAuthenticationNoCSRF]
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({"detail": "Non authentifié."}, status=status.HTTP_401_UNAUTHORIZED)
        company = get_company_for_user(request.user)
        if not company:
            return Response({"detail": "Aucune entreprise."}, status=status.HTTP_403_FORBIDDEN)
        sub = get_current_subscription(company)
        if not sub:
            return Response({"subscription": None})
        plan = sub.plan
        return Response({
            "subscription": {
                "id": sub.id,
                "status": sub.status,
                "current_period_start": sub.current_period_start.isoformat() if sub.current_period_start else None,
                "current_period_end": sub.current_period_end.isoformat() if sub.current_period_end else None,
                "messages_used_in_period": sub.messages_used_in_period,
            },
            "plan": {
                "id": plan.id,
                "code": plan.code,
                "name": plan.name,
                "price": float(plan.price),
                "currency": plan.currency,
                "message_limit_per_month": plan.message_limit,
                "support_level": plan.support_level,
            },
        })


class BillingSubscribeView(APIView):
    """POST /api/billing/subscribe — Souscrire à un plan (FREE = direct, STANDARD/PREMIUM = init Labyrinthe)."""
    authentication_classes = [SessionAuthenticationNoCSRF]
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        if not request.user.is_authenticated:
            return Response({"detail": "Non authentifié."}, status=status.HTTP_401_UNAUTHORIZED)
        company = get_company_for_user(request.user)
        if not company:
            return Response({"detail": "Aucune entreprise."}, status=status.HTTP_403_FORBIDDEN)

        plan_code = (request.data or {}).get("plan_code", "").strip().upper()
        phone = (request.data or {}).get("phone", "").strip()
        if not plan_code:
            return Response({"detail": "plan_code requis."}, status=status.HTTP_400_BAD_REQUEST)

        plan = Plan.objects.filter(code=plan_code, is_active=True).first()
        if not plan:
            return Response({"detail": "Plan introuvable."}, status=status.HTTP_404_NOT_FOUND)

        if plan.code == Plan.CODE_FREE:
            create_free_subscription(company, plan)
            return Response({
                "status": "active",
                "message": "Abonnement gratuit activé.",
                "payment": None,
            })

        if not phone:
            return Response({"detail": "phone requis pour ce plan."}, status=status.HTTP_400_BAD_REQUEST)

        callback_base = getattr(settings, "LABYRINTHE_CALLBACK_BASE_URL", "") or request.build_absolute_uri("/").rstrip("/")
        callback_url = f"{callback_base}/api/payments/labyrinthe/callback/?secret={getattr(settings, 'LABYRINTHE_CALLBACK_SECRET', '')}"

        amount = float(plan.price)
        currency = getattr(settings, "DEFAULT_CURRENCY", "CDF")
        country = getattr(settings, "DEFAULT_COUNTRY", "CD")

        payment = Payment.objects.create(
            company=company,
            plan=plan,
            status=Payment.STATUS_INITIATED,
            phone=phone,
            amount=plan.price,
            currency=currency,
            country=country,
        )

        result = init_payment(phone, amount, currency, country, callback_url)
        if not result.get("ok"):
            payment.status = Payment.STATUS_FAILED
            payment.save(update_fields=["status", "updated_at"])
            return Response(
                {"detail": result.get("error", "Erreur initiation paiement")},
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )

        ref = result.get("reference") or ""
        payment.reference = ref
        payment.raw_init_response = result.get("raw")
        payment.status = Payment.STATUS_PENDING
        payment.save(update_fields=["reference", "raw_init_response", "status", "updated_at"])

        return Response({
            "status": "pending",
            "message": "Paiement en attente. Complétez le paiement sur votre téléphone.",
            "payment": {
                "id": payment.id,
                "order_number": str(payment.order_number),
                "reference": payment.reference,
                "amount": float(payment.amount or 0),
                "currency": payment.currency,
            },
        })


class BillingRenewView(APIView):
    """POST /api/billing/renew — Renouveler (relancer un paiement pour le plan actuel)."""
    authentication_classes = [SessionAuthenticationNoCSRF]
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        if not request.user.is_authenticated:
            return Response({"detail": "Non authentifié."}, status=status.HTTP_401_UNAUTHORIZED)
        company = get_company_for_user(request.user)
        if not company:
            return Response({"detail": "Aucune entreprise."}, status=status.HTTP_403_FORBIDDEN)

        sub = get_current_subscription(company)
        if not sub or not sub.plan:
            return Response({"detail": "Aucun abonnement à renouveler."}, status=status.HTTP_400_BAD_REQUEST)
        plan = sub.plan
        if plan.code == Plan.CODE_FREE:
            create_free_subscription(company, plan)
            return Response({"status": "active", "message": "Abonnement gratuit renouvelé."})

        phone = (request.data or {}).get("phone", "").strip()
        if not phone:
            return Response({"detail": "phone requis."}, status=status.HTTP_400_BAD_REQUEST)

        callback_base = getattr(settings, "LABYRINTHE_CALLBACK_BASE_URL", "") or request.build_absolute_uri("/").rstrip("/")
        callback_url = f"{callback_base}/api/payments/labyrinthe/callback/?secret={getattr(settings, 'LABYRINTHE_CALLBACK_SECRET', '')}"

        payment = Payment.objects.create(
            company=company,
            plan=plan,
            status=Payment.STATUS_INITIATED,
            phone=phone,
            amount=plan.price,
            currency=getattr(settings, "DEFAULT_CURRENCY", "CDF"),
            country=getattr(settings, "DEFAULT_COUNTRY", "CD"),
        )
        result = init_payment(phone, float(plan.price), payment.currency, payment.country, callback_url)
        if not result.get("ok"):
            payment.status = Payment.STATUS_FAILED
            payment.save(update_fields=["status", "updated_at"])
            return Response(
                {"detail": result.get("error", "Erreur initiation paiement")},
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )
        payment.reference = result.get("reference") or ""
        payment.raw_init_response = result.get("raw")
        payment.status = Payment.STATUS_PENDING
        payment.save(update_fields=["reference", "raw_init_response", "status", "updated_at"])

        return Response({
            "status": "pending",
            "message": "Paiement en attente.",
            "payment": {
                "id": payment.id,
                "order_number": str(payment.order_number),
                "reference": payment.reference,
                "amount": float(payment.amount or 0),
                "currency": payment.currency,
            },
        })


class BillingPaymentDetailView(APIView):
    """GET /api/billing/payments/<id> — Détail d'un paiement (scopé company)."""
    authentication_classes = [SessionAuthenticationNoCSRF]
    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        if not request.user.is_authenticated:
            return Response({"detail": "Non authentifié."}, status=status.HTTP_401_UNAUTHORIZED)
        company = get_company_for_user(request.user)
        if not company:
            return Response({"detail": "Aucune entreprise."}, status=status.HTTP_403_FORBIDDEN)
        payment = Payment.objects.filter(company=company, pk=pk).select_related("plan").first()
        if not payment:
            return Response({"detail": "Paiement introuvable."}, status=status.HTTP_404_NOT_FOUND)
        return Response({
            "id": payment.id,
            "order_number": str(payment.order_number),
            "reference": payment.reference,
            "status": payment.status,
            "amount": float(payment.amount or 0),
            "currency": payment.currency,
            "plan": {"code": payment.plan.code, "name": payment.plan.name},
            "paid_at": payment.paid_at.isoformat() if payment.paid_at else None,
            "created_at": payment.created_at.isoformat(),
        })
