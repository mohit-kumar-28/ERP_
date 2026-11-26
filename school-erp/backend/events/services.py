from django.db import transaction
from django.utils import timezone
from accounts.models import User
from academics.models import TeacherAssignment
from students.models import Student
from notifications.models import Notification
from notifications.utils import create_user_notification
from reports.models import AuditLog


def get_event_target_users(event):
    """
    Resolves active User accounts authorized to receive notifications for an Event.
    """
    audience = event.audience_type
    if audience == event.AudienceType.ALL_SCHOOL:
        return User.objects.filter(is_active=True)
    if audience == event.AudienceType.TEACHERS:
        return User.objects.filter(role=User.Role.TEACHER, is_active=True)
    if audience == event.AudienceType.STUDENTS:
        return User.objects.filter(role=User.Role.STUDENT, is_active=True)
    if audience == event.AudienceType.PARENTS:
        return User.objects.filter(role=User.Role.PARENT, is_active=True)

    if audience == event.AudienceType.SPECIFIC_CLASS:
        section_ids = set(event.target_sections.values_list('id', flat=True))
        if event.target_section_id:
            section_ids.add(event.target_section_id)
        if not section_ids:
            return User.objects.none()

        user_ids = set()
        students = Student.objects.filter(
            class_section_id__in=section_ids,
            status=Student.Status.ACTIVE,
            user__is_active=True
        ).select_related('user').prefetch_related('student_parents__parent__user')

        for stu in students:
            user_ids.add(stu.user_id)
            for sp in stu.student_parents.all():
                if sp.parent.user.is_active:
                    user_ids.add(sp.parent.user_id)

        # Also include teachers assigned to those sections
        teacher_user_ids = TeacherAssignment.objects.filter(
            section_id__in=section_ids,
            teacher__user__is_active=True
        ).values_list('teacher__user_id', flat=True)
        user_ids.update(teacher_user_ids)

        return User.objects.filter(id__in=user_ids, is_active=True)

    return User.objects.none()


def notify_event_users(event, action_type, actor=None):
    """
    Dispatches deduplicated event notifications inside a transaction.
    Never notifies for DRAFT events.
    action_type: 'PUBLISHED' | 'UPDATED' | 'CANCELLED' | 'REMINDER'
    """
    if event.status == event.Status.DRAFT or not event.is_active:
        return 0

    date_str = timezone.localtime(event.start_datetime).strftime('%d-%m-%Y %I:%M %p')
    venue_str = f" at {event.venue}" if event.venue else ""

    if action_type == 'PUBLISHED':
        title = f"New Event: {event.title}"
        message = f"{event.get_category_display()} event scheduled on {date_str}{venue_str}."
    elif action_type == 'UPDATED':
        title = f"Event Updated: {event.title}"
        message = f"Schedule or details updated: {date_str}{venue_str}."
    elif action_type == 'CANCELLED':
        reason = event.cancellation_reason or 'Cancelled by administration'
        title = f"Event Cancelled: {event.title}"
        message = f"The event scheduled for {date_str} has been cancelled. Reason: {reason}"
    elif action_type == 'REMINDER':
        title = f"Event Reminder: {event.title}"
        message = f"Reminder: {event.title} starts on {date_str}{venue_str}."
    else:
        return 0

    with transaction.atomic():
        recipients = get_event_target_users(event)
        sent_count = 0
        for recipient in recipients:
            if actor and recipient.id == actor.id and action_type in ('PUBLISHED', 'UPDATED', 'CANCELLED'):
                continue
            target_url = f"/{recipient.role.lower()}/events"
            created = create_user_notification(
                user=recipient,
                title=title,
                message=message,
                notification_type=Notification.NotificationType.EVENT,
                related_object_id=event.id,
                target_url=target_url,
            )
            if created:
                sent_count += 1

        AuditLog.objects.create(
            actor=actor,
            action=f'EVENT_{action_type}',
            model_name='Event',
            object_id=str(event.id),
            description=f"{action_type.title()} event '{event.title}' ({event.get_audience_type_display()}); notified {sent_count} users."
        )
    return sent_count
