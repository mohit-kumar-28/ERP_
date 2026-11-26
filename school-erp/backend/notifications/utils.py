from django.utils import timezone
from .models import Notification


def create_user_notification(
    user,
    title,
    message,
    notification_type=Notification.NotificationType.GENERAL,
    related_object_id=None,
    target_url=None,
):
    """
    Creates a notification for a specific user while preventing duplicate notifications
    for the same title/event on the same day.
    """
    if not user or not getattr(user, 'is_active', True):
        return None

    today = timezone.localdate()
    exists = Notification.objects.filter(
        user=user,
        title=title,
        notification_type=notification_type,
        created_at__date=today,
    ).exists()

    if exists:
        return None

    return Notification.objects.create(
        user=user,
        title=title,
        message=message,
        notification_type=notification_type,
        related_object_id=str(related_object_id) if related_object_id else None,
        target_url=target_url,
    )
