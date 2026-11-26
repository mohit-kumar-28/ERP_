from datetime import timedelta
from django.core.management.base import BaseCommand
from django.utils import timezone
from events.models import Event
from events.services import notify_event_users


class Command(BaseCommand):
    help = 'Sends deduplicated reminder notifications for published events starting within the next 24 hours.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--hours',
            type=int,
            default=24,
            help='Lookahead window in hours for upcoming published events (default: 24).'
        )

    def handle(self, *args, **options):
        now = timezone.now()
        window_end = now + timedelta(hours=options['hours'])

        due_events = Event.objects.filter(
            is_active=True,
            status=Event.Status.PUBLISHED,
            reminder_sent=False,
            start_datetime__gte=now,
            start_datetime__lte=window_end,
        )

        reminded_events = 0
        total_notifications = 0
        for event in due_events:
            sent = notify_event_users(event, 'REMINDER', actor=None)
            event.reminder_sent = True
            event.save(update_fields=['reminder_sent'])
            reminded_events += 1
            total_notifications += sent

        self.stdout.write(
            self.style.SUCCESS(
                f"Processed {reminded_events} upcoming events and dispatched {total_notifications} reminder notifications."
            )
        )
