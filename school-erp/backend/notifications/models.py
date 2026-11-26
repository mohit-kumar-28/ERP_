from django.db import models
from django.conf import settings
from django.utils.translation import gettext_lazy as _


class Notification(models.Model):
    class NotificationType(models.TextChoices):
        GENERAL_NOTICE = 'GENERAL_NOTICE', _('General Notice')
        HOMEWORK = 'HOMEWORK', _('Homework')
        MESSAGE = 'MESSAGE', _('Message')
        NOTICE = 'NOTICE', _('Notice')
        ATTENDANCE = 'ATTENDANCE', _('Attendance')
        TIMETABLE = 'TIMETABLE', _('Timetable')
        FEES = 'FEES', _('Fees')
        EXAM = 'EXAM', _('Examination')
        EVENT = 'EVENT', _('Event')
        SYSTEM = 'SYSTEM', _('System')
        GENERAL = 'GENERAL', _('General')

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications'
    )
    title = models.CharField(max_length=255)
    message = models.TextField()
    notification_type = models.CharField(
        max_length=20,
        choices=NotificationType.choices,
        default=NotificationType.GENERAL,
        db_index=True
    )
    related_object_id = models.CharField(max_length=100, blank=True, null=True)
    target_url = models.CharField(max_length=255, blank=True, null=True)
    is_read = models.BooleanField(default=False, db_index=True)
    read_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        verbose_name = _('Notification')
        verbose_name_plural = _('Notifications')
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_read']),
            models.Index(fields=['user', 'notification_type']),
        ]

    def __str__(self):
        return f"{self.user.username} - {self.title} ({'Read' if self.is_read else 'Unread'})"
