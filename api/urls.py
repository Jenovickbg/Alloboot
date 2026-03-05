from django.urls import path
from django.views.decorators.csrf import csrf_exempt

from .views import (
    RegisterView,
    LoginView,
    AdminLoginView,
    LogoutView,
    MeView,
    PlanListView,
    ConnectionListCreateView,
    StatsView,
    ChatbotConfigView,
    ChatbotTestView,
    FacebookPageListCreateView,
    WhatsAppNumberListCreateView,
    ConversationListView,
    ConversationDetailView,
    BotRuleListCreateView,
    BotRuleDetailView,
    BotFlowListCreateView,
    BotFlowDetailView,
    AdminMeView,
    AdminUserListView,
    AdminConnectionsView,
    AdminConversationsView,
    AdminStatsView,
)


urlpatterns = [
    path("auth/register/", csrf_exempt(RegisterView.as_view()), name="api-register"),
    path("auth/login/", csrf_exempt(LoginView.as_view()), name="api-login"),
    path("auth/admin-login/", csrf_exempt(AdminLoginView.as_view()), name="api-admin-login"),
    path("auth/logout/", LogoutView.as_view(), name="api-logout"),
    path("auth/me/", MeView.as_view(), name="api-me"),
    path("plans/", PlanListView.as_view(), name="api-plans"),
    path("connections/", ConnectionListCreateView.as_view(), name="api-connections"),
    path("stats/", StatsView.as_view(), name="api-stats"),
    path("chatbot-config/", csrf_exempt(ChatbotConfigView.as_view()), name="api-chatbot-config"),
    path("chatbot-test/", csrf_exempt(ChatbotTestView.as_view()), name="api-chatbot-test"),
    # Multi-tenant : canaux et chatbot (csrf_exempt pour POST/PUT/DELETE depuis le dashboard)
    path("facebook-pages/", FacebookPageListCreateView.as_view(), name="api-facebook-pages"),
    path("whatsapp-numbers/", WhatsAppNumberListCreateView.as_view(), name="api-whatsapp-numbers"),
    path("conversations/", ConversationListView.as_view(), name="api-conversations"),
    path("conversations/<int:pk>/", ConversationDetailView.as_view(), name="api-conversation-detail"),
    path("bot-rules/", csrf_exempt(BotRuleListCreateView.as_view()), name="api-bot-rules"),
    path("bot-rules/<int:pk>/", csrf_exempt(BotRuleDetailView.as_view()), name="api-bot-rule-detail"),
    path("bot-flows/", csrf_exempt(BotFlowListCreateView.as_view()), name="api-bot-flows"),
    path("bot-flows/<int:pk>/", csrf_exempt(BotFlowDetailView.as_view()), name="api-bot-flow-detail"),
    # Admin (backoffice)
    path("admin/me/", AdminMeView.as_view(), name="api-admin-me"),
    path("admin/users/", AdminUserListView.as_view(), name="api-admin-users"),
    path("admin/connections/", AdminConnectionsView.as_view(), name="api-admin-connections"),
    path("admin/conversations/", AdminConversationsView.as_view(), name="api-admin-conversations"),
    path("admin/stats/", AdminStatsView.as_view(), name="api-admin-stats"),
]

