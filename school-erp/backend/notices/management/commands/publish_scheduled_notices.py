from django.core.management.base import BaseCommand
from django.utils import timezone
from notices.models import Notice
from notices.services import publish_notice_and_notify


class Command(BaseCommand):
    help = 'Publishes all due scheduled notices and dispatches deduplicated notifications.'

    def handle(self, *args, **options):
        now = timezone.now()
        due_notices = Notice.objects.filter(
            is_active=True,
            is_published=False,
            scheduled_for__isnull=False,
            scheduled_for__lte=now,
        )

        published_count = 0
        total_notifications = 0
        for notice in due_notices:
            sent = publish_notice_and_notify(notice, actor=notice.posted_by)
            published_count += 1
            total_notifications += sent

        self.stdout.write(
            self.style.SUCCESS(
                f"Published {published_count} scheduled notices and dispatched {total_notifications} notifications."
            )
        )
