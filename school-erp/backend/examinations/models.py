from decimal import Decimal
from django.conf import settings
from django.db import models
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _


class GradeScale(models.Model):
    name = models.CharField(max_length=100, default='School Grading Policy')
    grade = models.CharField(max_length=10)
    min_percentage = models.DecimalField(max_digits=5, decimal_places=2)
    max_percentage = models.DecimalField(max_digits=5, decimal_places=2)
    grade_point = models.DecimalField(max_digits=4, decimal_places=2, default=Decimal('0.00'))
    is_passing = models.BooleanField(default=True)
    description = models.CharField(max_length=100, blank=True, null=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = _('Grade Scale')
        verbose_name_plural = _('Grade Scales')
        ordering = ['-min_percentage']

    def __str__(self):
        return f"{self.grade} ({self.min_percentage}% - {self.max_percentage}%)"

    def clean(self):
        if self.min_percentage > self.max_percentage:
            raise ValidationError({'min_percentage': _('Minimum percentage cannot exceed maximum percentage.')})
        if self.min_percentage < 0 or self.max_percentage > 100:
            raise ValidationError(_('Percentages must be between 0 and 100.'))
        if self.is_active:
            overlapping = GradeScale.objects.filter(
                is_active=True,
                min_percentage__lte=self.max_percentage,
                max_percentage__gte=self.min_percentage
            )
            if self.pk:
                overlapping = overlapping.exclude(pk=self.pk)
            if overlapping.exists():
                raise ValidationError(_(f'Grade boundary overlaps with existing active grade {overlapping.first().grade}.'))


class Exam(models.Model):
    class ExamType(models.TextChoices):
        UNIT_TEST = 'UNIT_TEST', _('Unit Test')
        MONTHLY_TEST = 'MONTHLY_TEST', _('Monthly Test')
        MID_TERM = 'MID_TERM', _('Mid-Term Examination')
        HALF_YEARLY = 'HALF_YEARLY', _('Half-Yearly Examination')
        ANNUAL = 'ANNUAL', _('Annual Examination')
        PRACTICAL = 'PRACTICAL', _('Practical Examination')
        OTHER = 'OTHER', _('Other')

    class Status(models.TextChoices):
        DRAFT = 'DRAFT', _('Draft')
        SCHEDULED = 'SCHEDULED', _('Scheduled')
        ONGOING = 'ONGOING', _('Ongoing')
        COMPLETED = 'COMPLETED', _('Completed')
        CANCELLED = 'CANCELLED', _('Cancelled')

    name = models.CharField(max_length=150, help_text=_('e.g. Mid-Term Examination 2026'))
    exam_type = models.CharField(max_length=20, choices=ExamType.choices, default=ExamType.MID_TERM)
    description = models.TextField(blank=True, null=True)
    academic_year = models.ForeignKey(
        'academics.AcademicYear',
        on_delete=models.CASCADE,
        related_name='exams'
    )
    section = models.ForeignKey(
        'academics.Section',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='exams',
        help_text=_('Optional: leave blank if exam covers multiple sections.')
    )
    target_sections = models.ManyToManyField(
        'academics.Section',
        blank=True,
        related_name='multi_exams'
    )
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.SCHEDULED, db_index=True)
    results_published = models.BooleanField(default=False, db_index=True)
    published_at = models.DateTimeField(null=True, blank=True)
    published_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='published_exams'
    )
    enable_rank = models.BooleanField(default=True)
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Examination')
        verbose_name_plural = _('Examinations')
        ordering = ['-start_date']

    def __str__(self):
        return f"{self.name} ({self.academic_year.name})"

    def clean(self):
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValidationError({'end_date': _('Exam start date must precede end date.')})


class ExamSubject(models.Model):
    class MarksStatus(models.TextChoices):
        PENDING = 'PENDING', _('Pending Entry')
        SUBMITTED = 'SUBMITTED', _('Submitted for Review')
        APPROVED = 'APPROVED', _('Approved')
        RETURNED = 'RETURNED', _('Returned for Correction')
        LOCKED = 'LOCKED', _('Locked')

    exam = models.ForeignKey(
        Exam,
        on_delete=models.CASCADE,
        related_name='exam_subjects'
    )
    subject = models.ForeignKey(
        'academics.Subject',
        on_delete=models.CASCADE,
        related_name='exam_subjects'
    )
    section = models.ForeignKey(
        'academics.Section',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='exam_subjects'
    )
    maximum_marks = models.DecimalField(max_digits=5, decimal_places=2)
    passing_marks = models.DecimalField(max_digits=5, decimal_places=2)
    theory_marks = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    practical_marks = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal('0.00'))
    exam_date = models.DateField()
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    room_number = models.CharField(max_length=50, blank=True, null=True)
    marks_status = models.CharField(
        max_length=20,
        choices=MarksStatus.choices,
        default=MarksStatus.PENDING,
        db_index=True
    )
    review_remarks = models.TextField(blank=True, null=True)
    locked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='locked_exam_subjects'
    )
    locked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = _('Exam Subject Paper')
        verbose_name_plural = _('Exam Subject Papers')
        unique_together = ('exam', 'subject', 'section')
        ordering = ['exam_date', 'start_time']

    def __str__(self):
        sec = f" [{self.section}]" if self.section else ""
        return f"{self.exam.name}{sec} - {self.subject.name} (Max: {self.maximum_marks})"

    def clean(self):
        if self.maximum_marks is not None and self.maximum_marks <= 0:
            raise ValidationError({'maximum_marks': _('Maximum marks must be greater than zero.')})
        if self.passing_marks is not None and self.maximum_marks is not None and self.passing_marks > self.maximum_marks:
            raise ValidationError({'passing_marks': _('Passing marks cannot exceed maximum marks.')})
        if (self.theory_marks + self.practical_marks) > self.maximum_marks:
            raise ValidationError(_('Sum of theory and practical marks cannot exceed maximum marks.'))
        if self.start_time and self.end_time and self.start_time >= self.end_time:
            raise ValidationError({'end_time': _('End time must be after start time.')})
        if self.exam_id and self.exam_date:
            if self.exam_date < self.exam.start_date or self.exam_date > self.exam.end_date:
                raise ValidationError({'exam_date': _('Subject exam date must fall within the examination date range.')})


class Marks(models.Model):
    class AttendanceStatus(models.TextChoices):
        PRESENT = 'PRESENT', _('Present')
        ABSENT = 'ABSENT', _('Absent')
        EXEMPT = 'EXEMPT', _('Exempt')

    exam_subject = models.ForeignKey(
        ExamSubject,
        on_delete=models.CASCADE,
        related_name='marks_records'
    )
    student = models.ForeignKey(
        'students.Student',
        on_delete=models.CASCADE,
        related_name='marks_records'
    )
    marks_obtained = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    theory_marks_obtained = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    practical_marks_obtained = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    attendance_status = models.CharField(
        max_length=20,
        choices=AttendanceStatus.choices,
        default=AttendanceStatus.PRESENT
    )
    remarks = models.CharField(max_length=255, blank=True, null=True)
    entered_by = models.ForeignKey(
        'teachers.Teacher',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='entered_marks'
    )
    is_draft = models.BooleanField(default=False)
    is_locked = models.BooleanField(default=False, db_index=True)
    is_published = models.BooleanField(
        default=False,
        db_index=True,
        help_text=_('Unpublished marks are hidden from student and parent views.')
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Student Mark Record')
        verbose_name_plural = _('Student Mark Records')
        unique_together = ('exam_subject', 'student')
        indexes = [
            models.Index(fields=['student', 'is_published']),
        ]

    def __str__(self):
        val = self.marks_obtained if self.attendance_status == self.AttendanceStatus.PRESENT else self.attendance_status
        return f"{self.student} | {self.exam_subject.subject.name}: {val}/{self.exam_subject.maximum_marks}"

    def clean(self):
        if self.attendance_status == self.AttendanceStatus.PRESENT:
            if self.marks_obtained is not None:
                if self.marks_obtained < 0:
                    raise ValidationError({'marks_obtained': _('Marks obtained cannot be negative.')})
                if self.exam_subject_id and self.marks_obtained > self.exam_subject.maximum_marks:
                    raise ValidationError(
                        _(f'Marks obtained ({self.marks_obtained}) cannot exceed maximum marks ({self.exam_subject.maximum_marks}).')
                    )


class ReportCard(models.Model):
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name='report_cards')
    student = models.ForeignKey('students.Student', on_delete=models.CASCADE, related_name='report_cards')
    teacher_remarks = models.TextField(blank=True, null=True)
    principal_remarks = models.TextField(blank=True, null=True)
    is_published = models.BooleanField(default=False, db_index=True)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Report Card')
        verbose_name_plural = _('Report Cards')
        unique_together = ('exam', 'student')
        ordering = ['-created_at']

    def __str__(self):
        return f"ReportCard: {self.student.admission_number} - {self.exam.name}"
