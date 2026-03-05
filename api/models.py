import uuid
from django.conf import settings
from django.db import models


# ---------------------------------------------------------------------------
# Module 1 : Utilisateurs & Abonnements
# ---------------------------------------------------------------------------


class Company(models.Model):
    """Entreprise (un utilisateur = une entreprise pour le SaaS)."""
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="company",
    )
    company_name = models.CharField("Nom de l'entreprise", max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "entreprise"
        verbose_name_plural = "entreprises"

    def __str__(self):
        return self.company_name


class Plan(models.Model):
    """Offre / plan tarifaire (FREE, STANDARD, PREMIUM)."""
    CODE_FREE = "FREE"
    CODE_STANDARD = "STANDARD"
    CODE_PREMIUM = "PREMIUM"
    CODE_CHOICES = (
        (CODE_FREE, "Gratuit"),
        (CODE_STANDARD, "Standard"),
        (CODE_PREMIUM, "Premium"),
    )
    SUPPORT_EMAIL = "EMAIL"
    SUPPORT_PRIORITY = "PRIORITY"
    SUPPORT_24_7 = "24_7"
    SUPPORT_CHOICES = (
        (SUPPORT_EMAIL, "Email"),
        (SUPPORT_PRIORITY, "Prioritaire"),
        (SUPPORT_24_7, "24/7"),
    )

    code = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True,
        help_text="FREE | STANDARD | PREMIUM",
    )
    name = models.CharField(max_length=50)
    price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        help_text="Prix mensuel (0 pour FREE).",
    )
    currency = models.CharField(max_length=6, default="CDF")
    message_limit = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Nombre maximum de messages par mois (null = illimité).",
    )
    connection_limit = models.PositiveIntegerField(
        null=True,
        blank=True,
        help_text="Non appliqué en MVP (désactivé).",
    )
    support_level = models.CharField(
        max_length=20,
        choices=SUPPORT_CHOICES,
        default=SUPPORT_EMAIL,
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "offre"
        verbose_name_plural = "offres"

    def __str__(self) -> str:
        return self.name or self.code or str(self.pk)


class Subscription(models.Model):
    """Abonnement d'une entreprise à un plan (période courante + quota messages)."""
    STATUS_ACTIVE = "active"
    STATUS_INACTIVE = "inactive"
    STATUS_PAST_DUE = "past_due"
    STATUS_CANCELLED = "cancelled"
    STATUS_EXPIRED = "expired"
    STATUS_TRIAL = "trial"
    STATUS_CHOICES = (
        (STATUS_ACTIVE, "Actif"),
        (STATUS_INACTIVE, "Inactif"),
        (STATUS_PAST_DUE, "En retard"),
        (STATUS_CANCELLED, "Annulé"),
        (STATUS_EXPIRED, "Expiré"),
        (STATUS_TRIAL, "Essai"),
    )

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="subscriptions",
    )
    plan = models.ForeignKey(
        Plan,
        on_delete=models.PROTECT,
        related_name="subscriptions",
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_ACTIVE)
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    current_period_start = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True)
    messages_used_in_period = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "abonnement"
        verbose_name_plural = "abonnements"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.company.company_name} - {self.plan.name} ({self.status})"


class Payment(models.Model):
    """Paiement (Labyrinthe) : init → pending → callback SUCCESS/FAILED."""
    STATUS_INITIATED = "INITIATED"
    STATUS_PENDING = "PENDING"
    STATUS_SUCCESS = "SUCCESS"
    STATUS_FAILED = "FAILED"
    STATUS_CHOICES = (
        (STATUS_INITIATED, "Initiated"),
        (STATUS_PENDING, "En attente"),
        (STATUS_SUCCESS, "Réussi"),
        (STATUS_FAILED, "Échoué"),
    )

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="payments",
    )
    plan = models.ForeignKey(
        Plan,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    order_number = models.UUIDField(unique=True, default=uuid.uuid4, editable=False)
    reference = models.CharField(max_length=255, unique=True, null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_INITIATED)
    phone = models.CharField(max_length=20, blank=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=6, default="CDF")
    country = models.CharField(max_length=4, default="CD")
    raw_init_response = models.JSONField(null=True, blank=True)
    raw_callback_payload = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "paiement"
        verbose_name_plural = "paiements"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.company.company_name} - {self.get_status_display()} ({self.order_number})"


class Profile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile"
    )
    company = models.CharField("Entreprise", max_length=255, blank=True)
    plan = models.ForeignKey(
        Plan, null=True, blank=True, on_delete=models.SET_NULL, related_name="profiles"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "profil"
        verbose_name_plural = "profils"

    def __str__(self) -> str:
        return f"Profil de {self.user.get_username()}"


class Connection(models.Model):
    TYPE_FACEBOOK = "facebook"
    TYPE_WHATSAPP = "whatsapp"
    TYPE_CHOICES = (
        (TYPE_FACEBOOK, "Facebook"),
        (TYPE_WHATSAPP, "WhatsApp"),
    )

    STATUS_CONNECTED = "connected"
    STATUS_DISCONNECTED = "disconnected"
    STATUS_CHOICES = (
        (STATUS_CONNECTED, "Connecté"),
        (STATUS_DISCONNECTED, "Déconnecté"),
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="connections",
    )
    type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    display_name = models.CharField(
        max_length=255,
        help_text="Nom de la page Facebook ou numéro WhatsApp affiché.",
    )
    external_id = models.CharField(
        max_length=255,
        blank=True,
        help_text="ID externe (id de page Facebook, numéro, etc.).",
    )
    status = models.CharField(
        max_length=20, choices=STATUS_CHOICES, default=STATUS_CONNECTED
    )
    messages_per_month = models.PositiveIntegerField(default=0)
    last_activity = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "connexion"
        verbose_name_plural = "connexions"

    def __str__(self) -> str:
        return f"{self.get_type_display()} - {self.display_name}"


# ---------------------------------------------------------------------------
# Module 2 : Connexion Facebook Page (Messenger)
# ---------------------------------------------------------------------------


class FacebookPage(models.Model):
    """Page Facebook connectée (Messenger) pour une entreprise."""
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="facebook_pages",
    )
    page_id = models.CharField("ID de la page Facebook", max_length=255, unique=True)
    page_name = models.CharField("Nom de la page", max_length=255)
    page_access_token = models.TextField("Token d'accès page")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "page Facebook"
        verbose_name_plural = "pages Facebook"

    def __str__(self):
        return f"{self.page_name} ({self.company.company_name})"


# ---------------------------------------------------------------------------
# Module 3 : Connexion WhatsApp Business (Cloud API)
# ---------------------------------------------------------------------------


class WhatsAppNumber(models.Model):
    """Numéro WhatsApp Business connecté pour une entreprise."""
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="whatsapp_numbers",
    )
    phone_number = models.CharField("Numéro affiché", max_length=30)
    phone_number_id = models.CharField("ID du numéro (Meta)", max_length=255)
    whatsapp_business_account_id = models.CharField(
        "ID compte Business",
        max_length=255,
    )
    access_token = models.TextField("Token d'accès")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "numéro WhatsApp"
        verbose_name_plural = "numéros WhatsApp"
        unique_together = [["company", "phone_number_id"]]

    def __str__(self):
        return f"{self.phone_number} ({self.company.company_name})"


# ---------------------------------------------------------------------------
# Module 4 : Conversations & Messages
# ---------------------------------------------------------------------------


class Conversation(models.Model):
    """Conversation avec un client sur un canal (Facebook, WhatsApp ou test)."""
    CHANNEL_FACEBOOK = "facebook"
    CHANNEL_WHATSAPP = "whatsapp"
    CHANNEL_TEST = "test"
    CHANNEL_CHOICES = (
        (CHANNEL_FACEBOOK, "Facebook Messenger"),
        (CHANNEL_WHATSAPP, "WhatsApp"),
        (CHANNEL_TEST, "Test (aperçu)"),
    )

    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="conversations",
    )
    channel = models.CharField(max_length=20, choices=CHANNEL_CHOICES)
    client_id = models.CharField(
        "ID externe du client (PSID ou WhatsApp ID)",
        max_length=255,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    # État du scénario en cours (conversation à étapes)
    current_flow = models.ForeignKey(
        "BotFlow",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="active_conversations",
    )
    current_step = models.ForeignKey(
        "BotFlowStep",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="active_conversations",
    )

    class Meta:
        verbose_name = "conversation"
        verbose_name_plural = "conversations"
        ordering = ["-created_at"]
        unique_together = [["company", "channel", "client_id"]]

    def __str__(self):
        return f"{self.channel} - {self.client_id}"


class Message(models.Model):
    """Message dans une conversation (client ou bot)."""
    SENDER_CLIENT = "client"
    SENDER_BOT = "bot"
    SENDER_CHOICES = (
        (SENDER_CLIENT, "Client"),
        (SENDER_BOT, "Bot"),
    )

    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    sender = models.CharField(max_length=10, choices=SENDER_CHOICES)
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "message"
        verbose_name_plural = "messages"
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.get_sender_display()}: {self.message[:50]}"


# ---------------------------------------------------------------------------
# Module 5 : Moteur de chatbot (règles, scénarios)
# ---------------------------------------------------------------------------


class BotRule(models.Model):
    """Règle par mot-clé : si le message contient le mot-clé, renvoyer la réponse."""
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="bot_rules",
    )
    keyword = models.CharField("Mot-clé ou phrase", max_length=255)
    response = models.TextField("Réponse du bot")
    is_active = models.BooleanField(default=True)
    order = models.PositiveIntegerField(default=0, help_text="Ordre d'évaluation (plus petit = prioritaire)")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "règle chatbot"
        verbose_name_plural = "règles chatbot"
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.keyword} → {self.response[:30]}..."


class BotFlow(models.Model):
    """Scénario de conversation (enchaînement d'étapes)."""
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="bot_flows",
    )
    flow_name = models.CharField("Nom du scénario", max_length=255)
    trigger_keyword = models.CharField(
        "Mot-clé de déclenchement",
        max_length=255,
        blank=True,
        help_text="Si vide, le flow peut être déclenché par défaut ou par une règle.",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "scénario chatbot"
        verbose_name_plural = "scénarios chatbot"

    def __str__(self):
        return self.flow_name


class BotFlowStep(models.Model):
    """Étape d'un scénario : message envoyé et (optionnel) étape suivante."""
    flow = models.ForeignKey(
        BotFlow,
        on_delete=models.CASCADE,
        related_name="steps",
    )
    message = models.TextField("Message envoyé à cette étape")
    next_step = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="previous_steps",
    )
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "étape de scénario"
        verbose_name_plural = "étapes de scénario"
        ordering = ["flow", "order"]

    def __str__(self):
        return f"{self.flow.flow_name} - étape {self.order}"


class ChatbotConfig(models.Model):
    """Configuration du chatbot par utilisateur."""
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="chatbot_config",
    )
    welcome_message = models.TextField(
        default="Bonjour ! Merci de nous contacter. Comment puis-je vous aider aujourd'hui ?",
        blank=True,
    )
    quick_replies = models.JSONField(
        default=list,
        help_text="Liste de réponses rapides (chaînes).",
    )
    auto_reply_enabled = models.BooleanField(default=True)
    transfer_to_human = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "config chatbot"
        verbose_name_plural = "configs chatbot"

    def __str__(self) -> str:
        return f"Chatbot de {self.user.get_username()}"

