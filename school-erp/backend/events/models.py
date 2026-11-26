import os
from django.db import models
from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _


ALLOWED_EVENT_EXTENSIONS = {
    '.pdf', '.doc', '.docx', '.txt', '.jpg', '.jpeg', '.png', '.webp'
}
MAX_EVENT_FILE_BYTES = 10 * 1024 * 1024  # 10 MB


def validate_event_attachment(file):
    if not file:
        return
    ext = os.path.splitext(file.name)[1].lower()
    if ext not in ALLOWED_EVENT_EXTENSIONS:
        raise ValidationError(
            _(f"Unsupported file type '{ext}'. Allowed formats: PDF, DOC/DOCX, TXT, JPG, PNG, WEBP.")
        )
    if file.size > MAX_EVENT_FILE_BYTES:
        raise ValidationError(_('Event attachment size must not exceed 10 MB.'))


class Event(models.Model):
    class AudienceType(models.TextChoices):
        ALL_SCHOOL = 'ALL_SCHOOL', _('All School')
        TEACHERS = 'TEACHERS', _('Teachers')
        PARENTS = 'PARENTS', _('Parents')
        STUDENTS = 'STUDENTS', _('Students')
        SPECIFIC_CLASS = 'SPECIFIC_CLASS', _('Specific Class Section')

    class Category(models.TextChoices):
        ACADEMIC = 'ACADEMIC', _('Academic')
        CULTURAL = 'CULTURAL', _('Cultural')
        SPORTS = 'SPORTS', _('Sports')
        HOLIDAY = 'HOLIDAY', _('Holiday')
        PARENT_MEETING = 'PARENT_MEETING', _('Parent Meeting')
        EXAMINATION = 'EXAMINATION', _('Examination')
        WORKSHOP = 'WORKSHOP', _('Workshop')
        OTHER = 'OTHER', _('Other')

    class Status(models.TextChoices):
        DRAFT = 'DRAFT', _('Draft')
        PUBLISHED = 'PUBLISHED', _('Published')
        CANCELLED = 'CANCELLED', _('Cancelled')
        COMPLETED = 'COMPLETED', _('Completed')

    title = models.CharField(max_length=255)
    description = models.TextField()
    category = models.CharField(
        max_length=30,
        choices=Category.choices,
        default=Category.OTHER,
        db_index=True
    )
    start_datetime = models.DateTimeField(db_index=True)
    end_datetime = models.DateTimeField()
    venue = models.CharField(max_length=255, blank=True, default='')
    organizer = models.CharField(max_length=150, blank=True, default='')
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
        related_name='class_events',
        help_text=_('Required if event is scoped to a single specific class section.')
    )
    target_sections = models.ManyToManyField(
        'academics.Section',
        blank=True,
        related_name='events_targeted',
        help_text=_('Optional multiple class sections for class-specific events.')
    )
    attachment = models.FileField(
        upload_to='event_attachments/',
        blank=True,
        null=True,
        validators=[validate_event_attachment]
    )
    requires_registration = models.BooleanField(default=False)
    registration_deadline = models.DateTimeField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True
    )
    cancellation_reason = models.TextField(blank=True, null=True)
    published_at = models.DateTimeField(null=True, blank=True)
    reminder_sent = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_events'
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='updated_events'
    )
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Calendar Event')
        verbose_name_plural = _('Calendar Events')
        ordering = ['start_datetime']
        indexes = [
            models.Index(fields=['status', 'start_datetime']),
            models.Index(fields=['category', 'start_datetime']),
            models.Index(fields=['audience_type', 'status']),
        ]

    def __str__(self):
        return f"{self.title} ({self.start_datetime.strftime('%Y-%m-%d %H:%M')})"

    def clean(self):
        if self.start_datetime and self.end_datetime and self.end_datetime <= self.start_datetime:
            raise ValidationError({'end_datetime': _('Event end date and time must be after start date and time.')})
        if self.requires_registration and self.registration_deadline and self.start_datetime:
            if self.registration_deadline > self.start_datetime:
                raise ValidationError({'registration_deadline': _('Registration deadline cannot be after event start time.')})


class EventRegistration(models.Model):
    event = models.ForeignKey(
        Event,
        on_delete=models.CASCADE,
        related_name='registrations'
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='event_registrations'
    )
    student = models.ForeignKey(
        'students.Student',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='event_registrations'
    )
    notes = models.CharField(max_length=255, blank=True, default='')
    registered_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = _('Event Registration')
        verbose_name_plural = _('Event Registrations')
        unique_together = ('event', 'user')
        ordering = ['-registered_at']

    def __str__(self):
        return f"{self.user.username} -> {self.event.title}"
