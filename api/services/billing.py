"""
Billing : abonnement, quotas messages, activation après paiement.
Multi-tenant : tout est scopé par Company.
"""
from datetime import timedelta

from django.utils import timezone

from api.models import Company, Plan, Subscription, Payment


def get_current_subscription(company) -> Subscription | None:
    """Retourne l'abonnement courant de la company (le plus récent actif ou inactif)."""
    if not company or not hasattr(company, "id"):
        return None
    sub = (
        Subscription.objects.filter(company=company)
        .select_related("plan")
        .order_by("-created_at")
        .first()
    )
    if not sub:
        return None
    # Marquer PAST_DUE / INACTIVE si période expirée
    now = timezone.now()
    if sub.current_period_end and now > sub.current_period_end:
        if sub.status == Subscription.STATUS_ACTIVE:
            sub.status = Subscription.STATUS_PAST_DUE
            sub.save(update_fields=["status"])
    return sub


def is_subscription_usable(sub: Subscription | None) -> bool:
    """True si l'abonnement permet d'utiliser le chatbot (actif et période valide)."""
    if not sub:
        return False
    if sub.status not in (Subscription.STATUS_ACTIVE, Subscription.STATUS_TRIAL):
        return False
    if sub.current_period_end and timezone.now() > sub.current_period_end:
        return False
    return True


def check_and_increment_message(company_id: int, n: int = 1) -> tuple[bool, str]:
    """
    Vérifie le quota messages et incrémente si OK.
    Retourne (allowed, error_message).
    - allowed=True : on incrémente messages_used_in_period.
    - allowed=False : ne pas répondre, error_message pour le client (402/403).
    """
    try:
        company = Company.objects.get(pk=company_id)
    except Company.DoesNotExist:
        return False, "Entreprise introuvable."

    sub = get_current_subscription(company)
    if not sub:
        return False, "Aucun abonnement actif."

    if not is_subscription_usable(sub):
        return False, "Abonnement expiré ou inactif. Veuillez renouveler."

    plan = sub.plan
    limit = plan.message_limit  # null = illimité (PREMIUM)
    if limit is None:
        # Illimité : on peut quand même incrémenter pour stats, ou ne pas toucher
        sub.messages_used_in_period += n
        sub.save(update_fields=["messages_used_in_period", "updated_at"])
        return True, ""

    if sub.messages_used_in_period + n > limit:
        return False, "Quota de messages atteint pour cette période. Passez à un plan supérieur ou renouvelez."

    sub.messages_used_in_period += n
    sub.save(update_fields=["messages_used_in_period", "updated_at"])
    return True, ""


def activate_subscription_after_payment(payment: Payment) -> None:
    """
    Après callback Labyrinthe SUCCESS : met à jour ou crée la Subscription,
    current_period_start/end + 1 mois, messages_used_in_period = 0.
    """
    if payment.status != Payment.STATUS_SUCCESS:
        return
    company = payment.company
    plan = payment.plan
    now = timezone.now()
    period_end = now + timedelta(days=31)

    sub = get_current_subscription(company)
    if sub and sub.status == Subscription.STATUS_ACTIVE and sub.current_period_end and now < sub.current_period_end:
        # Déjà une période active : on prolonge ou on crée une nouvelle ligne selon la logique métier.
        # MVP : on écrase / met à jour la subscription courante.
        sub.plan = plan
        sub.current_period_start = now
        sub.current_period_end = period_end
        sub.messages_used_in_period = 0
        sub.status = Subscription.STATUS_ACTIVE
        sub.save(
            update_fields=[
                "plan",
                "current_period_start",
                "current_period_end",
                "messages_used_in_period",
                "status",
                "updated_at",
            ]
        )
    else:
        Subscription.objects.create(
            company=company,
            plan=plan,
            status=Subscription.STATUS_ACTIVE,
            current_period_start=now,
            current_period_end=period_end,
            messages_used_in_period=0,
        )


def create_free_subscription(company: Company, plan: Plan) -> Subscription:
    """Active immédiatement un abonnement FREE (sans paiement)."""
    now = timezone.now()
    period_end = now + timedelta(days=31)
    return Subscription.objects.create(
        company=company,
        plan=plan,
        status=Subscription.STATUS_ACTIVE,
        current_period_start=now,
        current_period_end=period_end,
        messages_used_in_period=0,
    )
