import os
from django.db import models
from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


ALLOWED_NOTICE_EXTENSIONS = {'.pdf', '.jpg', '.jpeg', '.png'}
MAX_NOTICE_FILE_BYTES = 10 * 1024 * 1024  # 10 MB


def validate_notice_attachment(file):
    if not file:
        return
    ext = os.path.splitext(file.name)[1].lower()
    if ext not in ALLOWED_NOTICE_EXTENSIONS:
        raise ValidationError(
            _(f"Unsupported or unsafe file type '{ext}'. Allowed formats: PDF, JPG, JPEG, PNG.")
        )
    if file.size > MAX_NOTICE_FILE_BYTES:
        raise ValidationError(_("Attachment size must not exceed 10 MB."))


class Notice(models.Model):
    class AudienceType(models.TextChoices):
        ALL_SCHOOL = 'ALL_SCHOOL', _('All School')
        TEACHERS = 'TEACHERS', _('Teachers')
        PARENTS = 'PARENTS', _('Parents')
        STUDENTS = 'STUDENTS', _('Students')
        SPECIFIC_CLASS = 'SPECIFIC_CLASS', _('Specific Class Section')

    class Category(models.TextChoices):
        GENERAL = 'GENERAL', _('General')
        HOLIDAY = 'HOLIDAY', _('Holiday')
        EXAMINATION = 'EXAMINATION', _('Examination')
        EVENT = 'EVENT', _('Event')
        FEE = 'FEE', _('Fee')
        EMERGENCY = 'EMERGENCY', _('Emergency')
        ACADEMIC = 'ACADEMIC', _('Academic')
        TRANSPORT = 'TRANSPORT', _('Transport')

    class Priority(models.TextChoices):
        LOW = 'LOW', _('Low')
        NORMAL = 'NORMAL', _('Normal')
        HIGH = 'HIGH', _('High')
        URGENT = 'URGENT', _('Urgent')

    title = models.CharField(max_length=255)
    description = models.TextField()
    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        default=Category.GENERAL,
        db_index=True
    )
    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.NORMAL,
        db_index=True
    )
    posted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='posted_notices'
    )
    audience_type = models.CharField(
        max_length=20,
        choices=AudienceType.choices,
        default=AudienceType.ALL_SCHOOL,
        db_index=True
    )
    target_section = models.ForeignKey(
        'academics.Section',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='targeted_notices',
        help_text=_('Primary target section if audience type is Specific Class.')
    )
    target_sections = models.ManyToManyField(
        'academics.Section',
        blank=True,
        related_name='notices',
        help_text=_('Multiple target sections for class-specific notices.')
    )
    attachment = models.FileField(
        upload_to='notice_attachments/',
        blank=True,
        null=True,
        validators=[validate_notice_attachment]
    )
    is_pinned = models.BooleanField(default=False, db_index=True)
    is_published = models.BooleanField(default=True, db_index=True)
    scheduled_for = models.DateTimeField(blank=True, null=True, db_index=True)
    published_at = models.DateTimeField(default=timezone.now, db_index=True)
    expiry_date = models.DateTimeField(blank=True, null=True)
    is_active = models.BooleanField(default=True, db_index=True)
    notification_sent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Notice')
        verbose_name_plural = _('Notices')
        ordering = ['-is_pinned', '-published_at']
        indexes = [
            models.Index(fields=['is_published', 'is_active', 'published_at']),
            models.Index(fields=['category', 'priority']),
        ]

    def __str__(self):
        return f"{self.title} [{self.get_category_display()} - {self.get_audience_type_display()}]"
