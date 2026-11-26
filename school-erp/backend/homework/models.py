import os
from django.db import models
from django.conf import settings
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


ALLOWED_EXTENSIONS = {
    '.pdf', '.doc', '.docx', '.txt', '.jpg', '.jpeg', '.png',
    '.xls', '.xlsx', '.ppt', '.pptx', '.zip'
}
DANGEROUS_EXTENSIONS = {
    '.exe', '.bat', '.sh', '.cmd', '.js', '.php', '.py', '.vbs',
    '.msi', '.dll', '.html', '.htm', '.scr', '.pif', '.jar'
}
MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB


def validate_safe_file(file):
    if not file:
        return
    ext = os.path.splitext(file.name)[1].lower()
    if ext in DANGEROUS_EXTENSIONS or ext not in ALLOWED_EXTENSIONS:
        raise ValidationError(
            _(f"Unsupported or unsafe file type '{ext}'. Allowed formats: PDF, Office docs, Images, TXT, ZIP.")
        )
    if file.size > MAX_FILE_SIZE_BYTES:
        raise ValidationError(_("File size must not exceed 10 MB."))


class Homework(models.Model):
    teacher = models.ForeignKey(
        'teachers.Teacher',
        on_delete=models.CASCADE,
        related_name='assigned_homeworks'
    )
    section = models.ForeignKey(
        'academics.Section',
        on_delete=models.CASCADE,
        related_name='homeworks'
    )
    subject = models.ForeignKey(
        'academics.Subject',
        on_delete=models.CASCADE,
        related_name='homeworks'
    )
    title = models.CharField(max_length=255)
    description = models.TextField()
    instructions = models.TextField(blank=True, null=True)
    assigned_date = models.DateField(default=timezone.localdate)
    due_date = models.DateField()
    max_marks = models.PositiveIntegerField(default=100)
    allow_file_submission = models.BooleanField(default=True)
    allow_text_submission = models.BooleanField(default=True)
    allow_resubmission = models.BooleanField(default=False)
    is_published = models.BooleanField(default=True, db_index=True)
    attachment = models.FileField(
        upload_to='homework_attachments/',
        blank=True,
        null=True,
        validators=[validate_safe_file]
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Homework Assignment')
        verbose_name_plural = _('Homework Assignments')
        ordering = ['-due_date', '-created_at']
        indexes = [
            models.Index(fields=['section', 'due_date']),
            models.Index(fields=['teacher', 'is_published']),
        ]

    def __str__(self):
        return f"{self.title} - {self.subject.name} ({self.section}) Due: {self.due_date}"

    def clean(self):
        if self.assigned_date and self.due_date and self.due_date < self.assigned_date:
            raise ValidationError({'due_date': _('Homework due date cannot be earlier than assigned date.')})
        if self.max_marks <= 0:
            raise ValidationError({'max_marks': _('Maximum marks must be greater than zero.')})


class HomeworkSubmission(models.Model):
    class Status(models.TextChoices):
        PENDING = 'PENDING', _('Pending')
        SUBMITTED = 'SUBMITTED', _('Submitted')
        LATE = 'LATE', _('Late')
        REVIEWED = 'REVIEWED', _('Reviewed')

    homework = models.ForeignKey(
        Homework,
        on_delete=models.CASCADE,
        related_name='submissions'
    )
    student = models.ForeignKey(
        'students.Student',
        on_delete=models.CASCADE,
        related_name='homework_submissions'
    )
    text_response = models.TextField(blank=True, null=True)
    attachment = models.FileField(
        upload_to='homework_submissions/',
        blank=True,
        null=True,
        validators=[validate_safe_file]
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.SUBMITTED,
        db_index=True
    )
    marks_obtained = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True
    )
    teacher_feedback = models.TextField(blank=True, null=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='reviewed_submissions'
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    resubmission_requested = models.BooleanField(default=False)
    submission_count = models.PositiveIntegerField(default=1)
    previous_response_note = models.TextField(blank=True, null=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Homework Submission')
        verbose_name_plural = _('Homework Submissions')
        unique_together = ('homework', 'student')
        ordering = ['-submitted_at']
        indexes = [
            models.Index(fields=['homework', 'status']),
            models.Index(fields=['student', 'status']),
        ]

    def __str__(self):
        return f"{self.student.admission_number} -> {self.homework.title} [{self.status}]"

    def clean(self):
        if self.marks_obtained is not None:
            if self.marks_obtained < 0:
                raise ValidationError({'marks_obtained': _('Marks obtained cannot be negative.')})
            if self.homework and self.marks_obtained > self.homework.max_marks:
                raise ValidationError({
                    'marks_obtained': _(f'Marks obtained cannot exceed maximum marks ({self.homework.max_marks}).')
                })
