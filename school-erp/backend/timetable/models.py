from django.db import models
from django.core.exceptions import ValidationError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from academics.models import TeacherAssignment


class TimetableEntry(models.Model):
    class DayOfWeek(models.TextChoices):
        MONDAY = 'MON', _('Monday')
        TUESDAY = 'TUE', _('Tuesday')
        WEDNESDAY = 'WED', _('Wednesday')
        THURSDAY = 'THU', _('Thursday')
        FRIDAY = 'FRI', _('Friday')
        SATURDAY = 'SAT', _('Saturday')
        SUNDAY = 'SUN', _('Sunday')

    class EntryType(models.TextChoices):
        LECTURE = 'LECTURE', _('Lecture Period')
        SHORT_BREAK = 'SHORT_BREAK', _('Short Break')
        LUNCH_BREAK = 'LUNCH_BREAK', _('Lunch Break')
        ACTIVITY = 'ACTIVITY', _('Activity / Free Period')

    section = models.ForeignKey(
        'academics.Section',
        on_delete=models.CASCADE,
        related_name='timetable_entries'
    )
    subject = models.ForeignKey(
        'academics.Subject',
        on_delete=models.CASCADE,
        related_name='timetable_entries',
        null=True,
        blank=True
    )
    teacher = models.ForeignKey(
        'teachers.Teacher',
        on_delete=models.CASCADE,
        related_name='timetable_entries',
        null=True,
        blank=True
    )
    entry_type = models.CharField(
        max_length=20,
        choices=EntryType.choices,
        default=EntryType.LECTURE
    )
    title = models.CharField(
        max_length=100,
        blank=True,
        null=True,
        help_text=_('Custom display title, e.g. Lunch Break, Morning Assembly')
    )
    day_of_week = models.CharField(max_length=10, choices=DayOfWeek.choices)
    period_number = models.PositiveSmallIntegerField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    room_number = models.CharField(
        max_length=50,
        blank=True,
        null=True,
        help_text=_('Allocated room or lab number')
    )
    is_published = models.BooleanField(
        default=True,
        help_text=_('Whether this timetable slot is visible to students and parents')
    )
    academic_year = models.ForeignKey(
        'academics.AcademicYear',
        on_delete=models.CASCADE,
        related_name='timetable_entries'
    )
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Timetable Entry')
        verbose_name_plural = _('Timetable Entries')
        constraints = [
            models.UniqueConstraint(
                fields=['section', 'day_of_week', 'period_number', 'academic_year'],
                name='unique_section_period'
            ),
            models.UniqueConstraint(
                fields=['teacher', 'day_of_week', 'period_number', 'academic_year'],
                condition=models.Q(teacher__isnull=False),
                name='unique_teacher_period'
            ),
        ]
        ordering = ['day_of_week', 'period_number', 'start_time']

    def __str__(self):
        desc = self.subject.name if self.subject else (self.title or self.get_entry_type_display())
        return f"{self.section} - {self.get_day_of_week_display()} P{self.period_number} ({desc})"

    def clean(self):
        if self.start_time and self.end_time and self.start_time >= self.end_time:
            raise ValidationError({'end_time': _('Period end time must be later than start time.')})

        if self.entry_type == self.EntryType.LECTURE:
            if not self.subject:
                raise ValidationError({'subject': _('Subject is required for regular lecture periods.')})
            if not self.teacher:
                raise ValidationError({'teacher': _('Assigned teacher is required for regular lecture periods.')})

            # Teacher Assignment Validation
            if self.teacher and self.subject and self.section and self.academic_year:
                has_assignment = TeacherAssignment.objects.filter(
                    teacher=self.teacher,
                    subject=self.subject,
                    section=self.section,
                    academic_year=self.academic_year
                ).exists()
                if not has_assignment:
                    raise ValidationError({
                        'teacher': _(
                            f"Teacher {self.teacher} is not assigned to teach {self.subject} "
                            f"for {self.section} in academic cycle {self.academic_year.name}. "
                            "Please establish the Teacher Assignment record first."
                        )
                    })
