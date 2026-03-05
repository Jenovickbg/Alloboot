# Generated data migration: create Company + Subscription for existing users

from django.db import migrations


def create_company_for_existing_users(apps, schema_editor):
    from django.utils import timezone

    User = apps.get_model("auth", "User")
    Company = apps.get_model("api", "Company")
    Plan = apps.get_model("api", "Plan")
    Subscription = apps.get_model("api", "Subscription")
    Profile = apps.get_model("api", "Profile")

    free_plan = Plan.objects.filter(name="Gratuit").first()
    if not free_plan:
        free_plan = Plan.objects.create(
            name="Gratuit",
            price=0,
            message_limit=100,
            connection_limit=1,
        )

    for user in User.objects.all():
        if Company.objects.filter(user=user).exists():
            continue
        try:
            profile = Profile.objects.get(user=user)
            company_name = (profile.company or user.username or "Mon entreprise").strip() or "Mon entreprise"
        except Profile.DoesNotExist:
            company_name = user.username or "Mon entreprise"
        company = Company.objects.create(user=user, company_name=company_name)
        Subscription.objects.create(
            company=company,
            plan=free_plan,
            status="active",
            start_date=timezone.now().date(),
        )


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0003_add_company_subscription_channels_conversations_bot"),
    ]

    operations = [
        migrations.RunPython(create_company_for_existing_users, noop),
    ]
