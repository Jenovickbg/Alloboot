# Generated manually - Seed plans MVP (FREE, STANDARD, PREMIUM)

from django.db import migrations


def seed_plans(apps, schema_editor):
    Plan = apps.get_model("api", "Plan")
    plans_data = [
        {
            "code": "FREE",
            "name": "Gratuit",
            "price": 0,
            "currency": "CDF",
            "message_limit": 100,
            "support_level": "EMAIL",
            "is_active": True,
        },
        {
            "code": "STANDARD",
            "name": "Standard (TEST)",
            "price": 200,
            "currency": "CDF",
            "message_limit": 5000,
            "support_level": "PRIORITY",
            "is_active": True,
        },
        {
            "code": "PREMIUM",
            "name": "Premium (TEST)",
            "price": 300,
            "currency": "CDF",
            "message_limit": None,
            "support_level": "24_7",
            "is_active": True,
        },
    ]
    for data in plans_data:
        Plan.objects.update_or_create(
            code=data["code"],
            defaults={
                "name": data["name"],
                "price": data["price"],
                "currency": data["currency"],
                "message_limit": data["message_limit"],
                "support_level": data["support_level"],
                "is_active": data["is_active"],
            },
        )


def noop(apps, schema_editor):
    pass


class Migration(migrations.Migration):

    dependencies = [
        ("api", "0006_billing_plans_subscription_payment"),
    ]

    operations = [
        migrations.RunPython(seed_plans, noop),
    ]
