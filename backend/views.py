"""
Vues pour les pages du site (accueil, dashboard client, backoffice).
Le dashboard client est réservé aux utilisateurs non-staff : si un admin
est connecté, il est redirigé vers le backoffice pour éviter le mélange
des sessions (une seule session = le dernier login écrase l'autre).
"""
from django.shortcuts import redirect
from django.views.generic import TemplateView


class ClientDashboardView(TemplateView):
    """
    Affiche une page du dashboard client uniquement si l'utilisateur
    connecté n'est pas staff. Sinon, redirige vers le backoffice.
    Évite qu'un admin qui s'est connecté après un client ne voie
    le dashboard client avec son compte admin (bug de session).
    """

    def get(self, request, *args, **kwargs):
        if request.user.is_authenticated and request.user.is_staff:
            return redirect("admin-dashboard")
        return super().get(request, *args, **kwargs)
