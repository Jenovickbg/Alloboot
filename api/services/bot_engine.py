"""
Moteur de chatbot : règles par mot-clé, scénarios (flows), réponse par défaut.
Toute la logique est scopée par company_id (multi-tenant).
"""
from api.models import (
    Company,
    Conversation,
    Message,
    BotRule,
    BotFlow,
    BotFlowStep,
    ChatbotConfig,
)


class BotEngine:
    """Traite un message entrant et retourne la réponse du bot."""

    DEFAULT_RESPONSE = (
        "Merci pour votre message. Un conseiller vous répondra dans les plus brefs délais."
    )

    def __init__(self, company_id: int, channel: str, client_id: str):
        self.company_id = company_id
        self.channel = channel
        self.client_id = client_id
        self._company = None
        self._conversation = None

    @property
    def company(self):
        if self._company is None:
            self._company = Company.objects.get(pk=self.company_id)
        return self._company

    def get_or_create_conversation(self) -> Conversation:
        if self._conversation is None:
            self._conversation, _ = Conversation.objects.get_or_create(
                company_id=self.company_id,
                channel=self.channel,
                client_id=self.client_id,
            )
        return self._conversation

    def save_client_message(self, text: str) -> Message:
        conv = self.get_or_create_conversation()
        return Message.objects.create(
            conversation=conv,
            sender=Message.SENDER_CLIENT,
            message=text,
        )

    def save_bot_message(self, text: str) -> Message:
        conv = self.get_or_create_conversation()
        return Message.objects.create(
            conversation=conv,
            sender=Message.SENDER_BOT,
            message=text,
        )

    def _get_config(self) -> ChatbotConfig | None:
        try:
            return ChatbotConfig.objects.get(user=self.company.user)
        except ChatbotConfig.DoesNotExist:
            return None

    def _get_default_response(self) -> str:
        config = self._get_config()
        if config:
            if config.transfer_to_human:
                return "Votre demande a été transmise à un conseiller. Il vous répondra dans les plus brefs délais."
            if config.welcome_message:
                return config.welcome_message
        return self.DEFAULT_RESPONSE

    def _match_rules(self, text: str) -> str | None:
        """Cherche une règle dont le mot-clé est contenu dans le message (insensible à la casse)."""
        text_lower = text.strip().lower()
        rules = BotRule.objects.filter(
            company_id=self.company_id,
            is_active=True,
        ).order_by("order", "id")
        for rule in rules:
            if rule.keyword.lower() in text_lower:
                return rule.response
        return None

    def _get_first_step_message_and_set_flow(self, flow: BotFlow) -> str | None:
        """Démarre un scénario : enregistre l'étape courante sur la conversation et retourne le message de la première étape."""
        first_step = flow.steps.order_by("order").first()
        if not first_step:
            return None
        conv = self.get_or_create_conversation()
        conv.current_flow = flow
        conv.current_step = first_step
        conv.save(update_fields=["current_flow", "current_step"])
        return first_step.message

    def _match_flow(self, text: str) -> str | None:
        """Si un flow a un trigger_keyword qui matche, démarre le scénario et renvoie le message de la première étape."""
        text_lower = text.strip().lower()
        flows = BotFlow.objects.filter(
            company_id=self.company_id,
            is_active=True,
        )
        for flow in flows:
            if flow.trigger_keyword and flow.trigger_keyword.lower() in text_lower:
                return self._get_first_step_message_and_set_flow(flow)
        return None

    def _advance_flow_step(self) -> str | None:
        """
        Si la conversation est dans un scénario, envoie le message de l'étape courante
        et passe à l'étape suivante (ou termine le scénario).
        Retourne le message à envoyer ou None si pas en scénario.
        """
        conv = self.get_or_create_conversation()
        if not conv.current_flow_id or not conv.current_step_id:
            return None
        step = conv.current_step
        next_step = step.next_step
        if next_step:
            conv.current_step = next_step
            conv.save(update_fields=["current_step"])
            return next_step.message
        # Fin du scénario
        conv.current_flow = None
        conv.current_step = None
        conv.save(update_fields=["current_flow", "current_step"])
        return self._get_default_response()

    def process(self, message_text: str) -> str:
        """
        Enregistre le message client, applique :
        - quota messages (billing) : si limite atteinte, retourne un message d'erreur sans incrémenter ;
        - si réponses auto désactivées → message de transfert uniquement ;
        - si déjà dans un scénario → envoie l'étape courante puis avance (ou réponse par défaut en fin de scénario) ;
        - sinon règles par mot-clé, puis flows par mot-clé, puis réponse par défaut.
        """
        if not message_text or not message_text.strip():
            return self._get_default_response()

        from api.services.billing import check_and_increment_message
        # Ne pas appliquer le quota au canal "test" (aperçu dashboard)
        if self.channel != "test":
            allowed, quota_error = check_and_increment_message(self.company_id, 1)
            if not allowed:
                self.save_client_message(message_text)
                self.save_bot_message(quota_error or "Quota de messages atteint.")
                return quota_error or "Quota de messages atteint."

        self.save_client_message(message_text)
        config = self._get_config()
        if config and not config.auto_reply_enabled:
            response = (
                "Votre demande a été transmise à un conseiller. Il vous répondra dans les plus brefs délais."
                if config.transfer_to_human
                else (config.welcome_message or self.DEFAULT_RESPONSE)
            )
            self.save_bot_message(response)
            return response

        text = message_text.strip()
        conv = self.get_or_create_conversation()

        # 0. Déjà dans un scénario : on a envoyé l'étape précédente au message d'avant, là on avance et on renvoie la suivante
        if conv.current_flow_id and conv.current_step_id:
            response = self._advance_flow_step()
            if response is not None:
                self.save_bot_message(response)
                return response

        # 1. Règles par mot-clé
        response = self._match_rules(text)
        if response:
            self.save_bot_message(response)
            return response

        # 2. Scénarios (flows) déclenchés par mot-clé
        response = self._match_flow(text)
        if response:
            self.save_bot_message(response)
            return response

        # 3. Réponse par défaut
        response = self._get_default_response()
        self.save_bot_message(response)
        return response
