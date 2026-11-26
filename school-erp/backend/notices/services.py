from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from accounts.models import User
from academics.models import Section
from students.models import Student
from notifications.models import Notification
from notifications.utils import create_user_notification
from reports.models import AuditLog


def get_notice_target_users(notice):
    """
    Resolves the exact set of active User accounts authorized to receive
    notifications for a published Notice.
    """
    audience = notice.audience_type
    if audience == notice.AudienceType.ALL_SCHOOL:
        return User.objects.filter(is_active=True)
    if audience == notice.AudienceType.TEACHERS:
        return User.objects.filter(role=User.Role.TEACHER, is_active=True)
    if audience == notice.AudienceType.STUDENTS:
        return User.objects.filter(role=User.Role.STUDENT, is_active=True)
    if audience == notice.AudienceType.PARENTS:
        return User.objects.filter(role=User.Role.PARENT, is_active=True)

    if audience == notice.AudienceType.SPECIFIC_CLASS:
        section_ids = set(notice.target_sections.values_list('id', flat=True))
        if notice.target_section_id:
            section_ids.add(notice.target_section_id)

        if not section_ids:
            return User.objects.none()

        students = Student.objects.filter(
            class_section_id__in=section_ids,
            status=Student.Status.ACTIVE,
            user__is_active=True
        ).select_related('user').prefetch_related('student_parents__parent__user')

        user_ids = set()
        for stu in students:
            user_ids.add(stu.user_id)
            for sp in stu.student_parents.all():
                if sp.parent.user.is_active:
                    user_ids.add(sp.parent.user_id)

        return User.objects.filter(id__in=user_ids, is_active=True)

    return User.objects.none()


def publish_notice_and_notify(notice, actor=None):
    """
    Publishes a notice and dispatches deduplicated notifications to its target audience.
    Safe to call from ViewSet or scheduled management command.
    """
    with transaction.atomic():
        now = timezone.now()
        if not notice.is_published:
            notice.is_published = True
            notice.published_at = now
            notice.save(update_fields=['is_published', 'published_at'])

        if notice.notification_sent:
            return 0

        notif_type_map = {
            notice.Category.EVENT: Notification.NotificationType.EVENT,
            notice.Category.FEE: Notification.NotificationType.FEES,
            notice.Category.EXAMINATION: Notification.NotificationType.EXAM,
        }
        notif_type = notif_type_map.get(notice.category, Notification.NotificationType.GENERAL_NOTICE)

        prefix = '[URGENT] ' if notice.priority in ['HIGH', 'URGENT'] or notice.category == 'EMERGENCY' else ''
        title = f"{prefix}{notice.get_category_display()} Notice: {notice.title}"
        message = notice.description[:250] + ('...' if len(notice.description) > 250 else '')

        recipients = get_notice_target_users(notice)
        sent_count = 0
        for recipient in recipients:
            if recipient.id == notice.posted_by_id:
                continue
            target_url = f"/{recipient.role.lower()}/notices"
            created = create_user_notification(
                user=recipient,
                title=title,
                message=message,
                notification_type=notif_type,
                related_object_id=notice.id,
                target_url=target_url,
            )
            if created:
                sent_count += 1

        notice.notification_sent = True
        notice.save(update_fields=['notification_sent'])

        AuditLog.objects.create(
            actor=actor or notice.posted_by,
            action='NOTICE_PUBLISHED',
            model_name='Notice',
            object_id=str(notice.id),
            description=f"Published notice '{notice.title}' ({notice.category}) to {sent_count} recipients."
        )

        return sent_count
