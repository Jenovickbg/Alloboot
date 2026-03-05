from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_exempt
from rest_framework import status, generics, permissions
from rest_framework.authentication import SessionAuthentication
from rest_framework.response import Response
from rest_framework.views import APIView


class SessionAuthenticationNoCSRF(SessionAuthentication):
    """Session auth sans vérification CSRF (pour appels fetch depuis le dashboard)."""

    def enforce_csrf(self, request):
        pass

from .models import (
    Plan,
    Connection,
    ChatbotConfig,
    Company,
    FacebookPage,
    WhatsAppNumber,
    Conversation,
    Message,
    BotRule,
    BotFlow,
    BotFlowStep,
    Profile,
)
from .serializers import (
    RegisterSerializer,
    LoginSerializer,
    MeSerializer,
    PlanSerializer,
    ConnectionSerializer,
    AdminLoginSerializer,
    ChatbotConfigSerializer,
    FacebookPageSerializer,
    WhatsAppNumberSerializer,
    ConversationSerializer,
    MessageSerializer,
    BotRuleSerializer,
    BotFlowSerializer,
    BotFlowCreateUpdateSerializer,
    BotFlowStepSerializer,
)


def get_company_for_user(user):
    """Retourne l'entreprise de l'utilisateur connecté (multi-tenant)."""
    if not user or not user.is_authenticated:
        return None
    try:
        return user.company
    except Company.DoesNotExist:
        return None


@method_decorator(csrf_exempt, name="dispatch")
class RegisterView(APIView):
    """
    Inscription simple d'utilisateur.
    """

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            login(request, user)
            return Response(
                {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                },
                status=status.HTTP_201_CREATED,
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@method_decorator(csrf_exempt, name="dispatch")
class LoginView(APIView):
    """
    Connexion simple par email + mot de passe.
    authentication_classes = [] évite la vérification CSRF de SessionAuthentication sur ce POST.
    """
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data["email"]
        password = serializer.validated_data["password"]

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response(
                {"detail": "Identifiants invalides."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(username=user.username, password=password)
        if not user:
            return Response(
                {"detail": "Identifiants invalides."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        login(request, user)
        return Response(
            {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "is_staff": user.is_staff or user.is_superuser,
            },
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_exempt, name="dispatch")
class AdminLoginView(APIView):
    """
    Connexion backoffice : vérifie identifiants en BDD et que l'utilisateur est staff/superuser.
    Aucune authentification DRF (évite la vérification CSRF de SessionAuthentication sur ce POST).
    """
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = AdminLoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        username_or_email = serializer.validated_data["username"].strip()
        password = serializer.validated_data["password"]

        user = None
        if "@" in username_or_email:
            try:
                user = User.objects.get(email=username_or_email)
            except User.DoesNotExist:
                pass
        if not user:
            try:
                user = User.objects.get(username=username_or_email)
            except User.DoesNotExist:
                pass

        if not user:
            return Response(
                {"detail": "Identifiants invalides ou accès non autorisé."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = authenticate(username=user.username, password=password)
        if not user:
            return Response(
                {"detail": "Identifiants invalides ou accès non autorisé."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not (user.is_staff or user.is_superuser):
            return Response(
                {"detail": "Accès réservé aux administrateurs."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Création de la session admin
        login(request, user)

        return Response(
            {
                "username": user.username,
                "email": user.email,
                "is_admin": True,
            },
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_exempt, name="dispatch")
class LogoutView(APIView):
    """Déconnexion (supprime la session)."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        logout(request)
        return Response({"detail": "Déconnecté."}, status=status.HTTP_200_OK)


class MeView(APIView):
    """
    Retourne les infos du compte courant + profil (session requise).
    """

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        if not request.user or not request.user.is_authenticated:
            return Response(
                {"detail": "Non authentifié."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        serializer = MeSerializer(request.user)
        return Response(serializer.data)


class PlanListView(generics.ListAPIView):
    """
    Liste des offres disponibles.
    """

    queryset = Plan.objects.filter(is_active=True).order_by("price")
    serializer_class = PlanSerializer
    permission_classes = [permissions.AllowAny]


class ConnectionListCreateView(generics.ListCreateAPIView):
    """
    Liste et création de connexions (Facebook/WhatsApp) pour l'utilisateur courant.
    """

    serializer_class = ConnectionSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        if not self.request.user.is_authenticated:
            return Connection.objects.none()
        return Connection.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class StatsView(APIView):
    """Statistiques réelles à partir des connexions de l'utilisateur."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        if not request.user.is_authenticated:
            return Response(
                {"detail": "Non authentifié."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        connections = Connection.objects.filter(user=request.user)
        total = 0
        whatsapp = 0
        facebook = 0
        for c in connections:
            m = c.messages_per_month or 0
            total += m
            if c.type == Connection.TYPE_WHATSAPP:
                whatsapp += m
            else:
                facebook += m
        return Response({
            "messages_total": total,
            "whatsapp": whatsapp,
            "facebook": facebook,
            "connections_count": connections.count(),
        })


@method_decorator(csrf_exempt, name="dispatch")
class ChatbotConfigView(APIView):
    """GET ou PUT la config chatbot de l'utilisateur connecté."""

    authentication_classes = [SessionAuthenticationNoCSRF]
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        if not request.user.is_authenticated:
            return Response(
                {"detail": "Non authentifié."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        config, _ = ChatbotConfig.objects.get_or_create(
            user=request.user,
            defaults={
                "welcome_message": "Bonjour ! Merci de nous contacter. Comment puis-je vous aider aujourd'hui ?",
                "quick_replies": ["Informations sur les prix", "Support technique"],
            },
        )
        serializer = ChatbotConfigSerializer(config)
        return Response(serializer.data)

    def put(self, request):
        if not request.user.is_authenticated:
            return Response(
                {"detail": "Non authentifié."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        config, _ = ChatbotConfig.objects.get_or_create(user=request.user)
        serializer = ChatbotConfigSerializer(config, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


@method_decorator(csrf_exempt, name="dispatch")
class ChatbotTestView(APIView):
    """Teste le moteur chatbot avec un message (réponse sans enregistrer en prod). Utilise canal 'test'."""
    authentication_classes = [SessionAuthenticationNoCSRF]
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        if not request.user.is_authenticated:
            return Response(
                {"detail": "Non authentifié."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        company = get_company_for_user(request.user)
        if not company:
            return Response(
                {"detail": "Aucune entreprise associée à ce compte."},
                status=status.HTTP_403_FORBIDDEN,
            )
        message = (request.data or {}).get("message") or (request.GET.get("message") or "")
        from api.services.bot_engine import BotEngine
        engine = BotEngine(company.id, channel="test", client_id="preview")
        response_text = engine.process(str(message).strip() or " ")
        return Response({"response": response_text})


# ---------------------------------------------------------------------------
# API multi-tenant : canaux, conversations, règles chatbot
# ---------------------------------------------------------------------------


class CompanyScopedMixin:
    """Mixin pour les vues scopées par entreprise."""

    def get_company(self):
        company = get_company_for_user(self.request.user)
        if not company:
            return None
        return company

    def check_company(self):
        if not self.request.user.is_authenticated:
            return Response(
                {"detail": "Non authentifié."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if not self.get_company():
            return Response(
                {"detail": "Aucune entreprise associée à ce compte."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return None


class FacebookPageListCreateView(CompanyScopedMixin, APIView):
    """Liste et enregistrement des pages Facebook (après OAuth)."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        err = self.check_company()
        if err:
            return err
        pages = FacebookPage.objects.filter(company=self.get_company())
        serializer = FacebookPageSerializer(pages, many=True)
        return Response(serializer.data)

    def post(self, request):
        err = self.check_company()
        if err:
            return err
        company = self.get_company()
        page_id = request.data.get("page_id")
        page_name = request.data.get("page_name") or ""
        page_access_token = request.data.get("page_access_token")
        if not page_id or not page_access_token:
            return Response(
                {"detail": "page_id et page_access_token requis."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        page, created = FacebookPage.objects.update_or_create(
            page_id=page_id,
            defaults={
                "company": company,
                "page_name": page_name,
                "page_access_token": page_access_token,
            },
        )
        serializer = FacebookPageSerializer(page)
        return Response(serializer.data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class WhatsAppNumberListCreateView(CompanyScopedMixin, APIView):
    """Liste et enregistrement des numéros WhatsApp (après connexion Cloud API)."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        err = self.check_company()
        if err:
            return err
        numbers = WhatsAppNumber.objects.filter(company=self.get_company())
        serializer = WhatsAppNumberSerializer(numbers, many=True)
        return Response(serializer.data)

    def post(self, request):
        err = self.check_company()
        if err:
            return err
        company = self.get_company()
        data = request.data
        required = ["phone_number", "phone_number_id", "whatsapp_business_account_id", "access_token"]
        if not all(data.get(k) for k in required):
            return Response(
                {"detail": f"Champs requis : {', '.join(required)}"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        obj, created = WhatsAppNumber.objects.update_or_create(
            company=company,
            phone_number_id=data["phone_number_id"],
            defaults={
                "phone_number": data["phone_number"],
                "whatsapp_business_account_id": data["whatsapp_business_account_id"],
                "access_token": data["access_token"],
            },
        )
        serializer = WhatsAppNumberSerializer(obj)
        return Response(serializer.data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class ConversationListView(CompanyScopedMixin, APIView):
    """Liste des conversations de l'entreprise (multi-tenant)."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        err = self.check_company()
        if err:
            return err
        conversations = Conversation.objects.filter(company=self.get_company())
        channel = request.query_params.get("channel")
        if channel:
            conversations = conversations.filter(channel=channel)
        serializer = ConversationSerializer(conversations[:100], many=True)
        return Response(serializer.data)


class ConversationDetailView(CompanyScopedMixin, APIView):
    """Détail d'une conversation avec ses messages."""

    permission_classes = [permissions.AllowAny]

    def get(self, request, pk):
        err = self.check_company()
        if err:
            return err
        try:
            conv = Conversation.objects.get(
                pk=pk,
                company=self.get_company(),
            )
        except Conversation.DoesNotExist:
            return Response(
                {"detail": "Conversation introuvable."},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = ConversationSerializer(conv)
        return Response(serializer.data)


class BotRuleListCreateView(CompanyScopedMixin, generics.ListCreateAPIView):
    """Liste et création de règles chatbot (mot-clé → réponse)."""

    authentication_classes = [SessionAuthenticationNoCSRF]
    serializer_class = BotRuleSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        company = self.get_company()
        if not company:
            return BotRule.objects.none()
        return BotRule.objects.filter(company=company)

    def create(self, request, *args, **kwargs):
        err = self.check_company()
        if err:
            return err
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(company=self.get_company())


class BotRuleDetailView(CompanyScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    """Détail / modification / suppression d'une règle chatbot."""

    authentication_classes = [SessionAuthenticationNoCSRF]
    serializer_class = BotRuleSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        company = self.get_company()
        if not company:
            return BotRule.objects.none()
        return BotRule.objects.filter(company=company)


class BotFlowListCreateView(CompanyScopedMixin, generics.ListCreateAPIView):
    """Liste et création de scénarios chatbot (avec étapes)."""

    authentication_classes = [SessionAuthenticationNoCSRF]
    permission_classes = [permissions.AllowAny]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return BotFlowCreateUpdateSerializer
        return BotFlowSerializer

    def get_queryset(self):
        company = self.get_company()
        if not company:
            return BotFlow.objects.none()
        return BotFlow.objects.filter(company=company)

    def create(self, request, *args, **kwargs):
        err = self.check_company()
        if err:
            return err
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(company=self.get_company())


class BotFlowDetailView(CompanyScopedMixin, generics.RetrieveUpdateDestroyAPIView):
    """Détail / modification / suppression d'un scénario (avec étapes)."""

    authentication_classes = [SessionAuthenticationNoCSRF]
    permission_classes = [permissions.AllowAny]

    def get_serializer_class(self):
        if self.request.method in ("PUT", "PATCH"):
            return BotFlowCreateUpdateSerializer
        return BotFlowSerializer

    def get_queryset(self):
        company = self.get_company()
        if not company:
            return BotFlow.objects.none()
        return BotFlow.objects.filter(company=company)


# ---------------------------------------------------------------------------
# API Admin (backoffice) - lecture seule
# ---------------------------------------------------------------------------


class AdminRequiredMixin:
    """Mixin commun aux vues admin (session requise, utilisateur staff)."""

    permission_classes = [permissions.IsAdminUser]


class AdminMeView(AdminRequiredMixin, APIView):
    """Vérification de la session admin (utilisé par le front pour savoir si la session est valide)."""

    def get(self, request):
        return Response({"ok": True, "username": request.user.username})


class AdminUserListView(AdminRequiredMixin, APIView):
    """Liste des utilisateurs clients (exclut les comptes staff/superuser)."""

    def get(self, request):
        users = (
            User.objects.select_related("profile", "company")
            .filter(is_staff=False, is_superuser=False)
            .order_by("-date_joined")
        )

        data = []
        for u in users:
            profile = getattr(u, "profile", None)
            company = getattr(u, "company", None)
            # Mapping du plan vers free/standard/premium pour les badges
            plan_code = "free"
            if profile and profile.plan:
                name = (profile.plan.name or "").lower()
                if "gratuit" in name:
                    plan_code = "free"
                elif "premium" in name:
                    plan_code = "premium"
                else:
                    plan_code = "standard"

            data.append(
                {
                    "name": u.get_full_name() or u.username or u.email,
                    "email": u.email,
                    "status": "active" if u.is_active else "inactive",
                    "plan": plan_code,
                    "registration": u.date_joined,
                    "last_login": u.last_login,
                    "company": company.company_name if company else "",
                }
            )
        return Response(data)


class AdminConnectionsView(AdminRequiredMixin, APIView):
    """Vue globale des connexions Facebook / WhatsApp."""

    def get(self, request):
        from django.utils import timezone

        now = timezone.now()
        start_of_month = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

        items = []

        # Pages Facebook
        fb_pages = FacebookPage.objects.select_related("company__user")
        for page in fb_pages:
            # Approximation : nombre de messages du mois sur le canal facebook pour la compagnie
            messages_count = Message.objects.filter(
                conversation__company=page.company,
                conversation__channel=Conversation.CHANNEL_FACEBOOK,
                created_at__gte=start_of_month,
            ).count()
            items.append(
                {
                    "user_email": page.company.user.email,
                    "company": page.company.company_name,
                    "type": "facebook",
                    "name": page.page_name,
                    "created_at": page.created_at,
                    "messages_per_month": messages_count,
                }
            )

        # Numéros WhatsApp
        wa_numbers = WhatsAppNumber.objects.select_related("company__user")
        for wa in wa_numbers:
            messages_count = Message.objects.filter(
                conversation__company=wa.company,
                conversation__channel=Conversation.CHANNEL_WHATSAPP,
                created_at__gte=start_of_month,
            ).count()
            items.append(
                {
                    "user_email": wa.company.user.email,
                    "company": wa.company.company_name,
                    "type": "whatsapp",
                    "name": wa.phone_number,
                    "created_at": wa.created_at,
                    "messages_per_month": messages_count,
                }
            )

        return Response(items)


class AdminConversationsView(AdminRequiredMixin, APIView):
    """Liste des conversations de toutes les entreprises (avec filtres optionnels)."""

    def get(self, request):
        qs = Conversation.objects.select_related("company").all().order_by(
            "-created_at"
        )
        company_id = request.query_params.get("company_id")
        channel = request.query_params.get("channel")
        if company_id:
            qs = qs.filter(company_id=company_id)
        if channel:
            qs = qs.filter(channel=channel)

        data = []
        for conv in qs[:200]:
            messages_count = conv.messages.count()
            last_msg = conv.messages.order_by("-created_at").first()
            data.append(
                {
                    "id": conv.id,
                    "company": conv.company.company_name,
                    "channel": conv.channel,
                    "client_id": conv.client_id,
                    "created_at": conv.created_at,
                    "messages_count": messages_count,
                    "last_message": (
                        {
                            "message": last_msg.message,
                            "created_at": last_msg.created_at,
                            "sender": last_msg.sender,
                        }
                        if last_msg
                        else None
                    ),
                }
            )
        return Response(data)


class AdminStatsView(AdminRequiredMixin, APIView):
    """Statistiques globales pour le dashboard admin."""

    def get(self, request):
        from django.utils import timezone

        now = timezone.now()
        today = now.date()

        total_users = User.objects.filter(is_staff=False, is_superuser=False).count()
        total_companies = Company.objects.count()
        total_fb = FacebookPage.objects.count()
        total_wa = WhatsAppNumber.objects.count()
        total_connections = total_fb + total_wa
        total_messages = Message.objects.count()
        messages_today = Message.objects.filter(created_at__date=today).count()

        # Répartition par offre (utilisateurs clients uniquement)
        clients = User.objects.filter(is_staff=False, is_superuser=False)
        free_count = Profile.objects.filter(user__in=clients, plan__name__icontains="gratuit").count()
        premium_count = Profile.objects.filter(user__in=clients, plan__name__icontains="premium").count()
        standard_count = (
            Profile.objects.filter(user__in=clients)
            .exclude(plan__name__icontains="gratuit")
            .exclude(plan__name__icontains="premium")
            .count()
        )

        # Messages par canal (pour graphiques)
        msg_fb = Message.objects.filter(conversation__channel=Conversation.CHANNEL_FACEBOOK).count()
        msg_wa = Message.objects.filter(conversation__channel=Conversation.CHANNEL_WHATSAPP).count()

        # Activité récente : derniers utilisateurs clients inscrits (hors admin)
        recent_users = [
            {
                "email": u.email,
                "username": u.username,
                "date_joined": u.date_joined,
            }
            for u in User.objects.filter(is_staff=False, is_superuser=False).order_by("-date_joined")[:5]
        ]

        # Abonnements actifs et liste récente (pour page Paiements)
        from api.models import Subscription
        subscriptions_active = Subscription.objects.filter(status=Subscription.STATUS_ACTIVE).count()
        recent_subscriptions = []
        for sub in Subscription.objects.select_related("company__user", "plan").order_by("-created_at")[:20]:
            recent_subscriptions.append({
                "user_email": sub.company.user.email,
                "plan_name": sub.plan.name,
                "status": sub.status,
                "start_date": sub.start_date,
                "end_date": sub.end_date,
            })

        data = {
            "total_users": total_users,
            "total_companies": total_companies,
            "total_connections": total_connections,
            "total_messages": total_messages,
            "messages_today": messages_today,
            "facebook_connections": total_fb,
            "whatsapp_connections": total_wa,
            "messages_facebook": msg_fb,
            "messages_whatsapp": msg_wa,
            "subscriptions_active": subscriptions_active,
            "plans": {
                "free": free_count,
                "standard": standard_count,
                "premium": premium_count,
            },
            "recent_users": recent_users,
            "recent_subscriptions": recent_subscriptions,
        }
        return Response(data)
