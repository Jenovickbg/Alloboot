"""
URL configuration for backend project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.urls import path, include
from django.views.generic import TemplateView

from api.webhooks import FacebookWebhookView, WhatsAppWebhookView
from backend.views import ClientDashboardView

urlpatterns = [
    path("webhook/facebook/", FacebookWebhookView.as_view(), name="webhook-facebook"),
    path("webhook/whatsapp/", WhatsAppWebhookView.as_view(), name="webhook-whatsapp"),
    path('api/', include('api.urls')),
    path('', TemplateView.as_view(template_name='index.html'), name='home'),

    # Dashboard utilisateur : réservé aux clients (redirection auto vers backoffice si admin)
    path('dashboard/', ClientDashboardView.as_view(template_name='dashboard.html'), name='dashboard'),
    path('dashboard/connections/', ClientDashboardView.as_view(template_name='dashboard_connections.html'), name='dashboard-connections'),
    path('dashboard/messages/', ClientDashboardView.as_view(template_name='dashboard_messages.html'), name='dashboard-messages'),
    path('dashboard/chatbot/', ClientDashboardView.as_view(template_name='dashboard_chatbot.html'), name='dashboard-chatbot'),
    path('dashboard/analytics/', ClientDashboardView.as_view(template_name='dashboard_analytics.html'), name='dashboard-analytics'),
    path('dashboard/subscription/', ClientDashboardView.as_view(template_name='dashboard_subscription.html'), name='dashboard-subscription'),

    # Backoffice admin (templates dans le dossier admin/)
    path('backoffice/', TemplateView.as_view(template_name='admin/index.html'), name='admin-dashboard'),
    path('backoffice/users/', TemplateView.as_view(template_name='admin/users.html'), name='admin-users'),
    path('backoffice/connections/', TemplateView.as_view(template_name='admin/connections.html'), name='admin-connections'),
    path('backoffice/statistics/', TemplateView.as_view(template_name='admin/statistics.html'), name='admin-statistics'),
    path('backoffice/payments/', TemplateView.as_view(template_name='admin/payments.html'), name='admin-payments'),
    path('backoffice/messages/', TemplateView.as_view(template_name='admin/messages.html'), name='admin-messages'),
    path('backoffice/settings/', TemplateView.as_view(template_name='admin/settings.html'), name='admin-settings'),
]
