from django.db import models
from django.utils.translation import gettext_lazy as _
from django.core.exceptions import ValidationError


class AcademicYear(models.Model):
    name = models.CharField(max_length=50, unique=True, help_text=_('e.g. 2026-2027'))
    start_date = models.DateField()
    end_date = models.DateField()
    is_active = models.BooleanField(default=False, help_text=_('Designates current active academic cycle.'))

    class Meta:
        verbose_name = _('Academic Year')
        verbose_name_plural = _('Academic Years')
        ordering = ['-start_date']

    def __str__(self):
        return f"{self.name} {'(Active)' if self.is_active else ''}"

    def clean(self):
        if self.start_date and self.end_date and self.start_date >= self.end_date:
            raise ValidationError(_('Academic year start date must precede end date.'))


class Class(models.Model):
    name = models.CharField(max_length=100, help_text=_('e.g. Grade 10'))
    academic_year = models.ForeignKey(
        AcademicYear,
        on_delete=models.CASCADE,
        related_name='classes'
    )
    class_teacher = models.ForeignKey(
        'teachers.Teacher',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='managed_classes',
        help_text=_('Faculty member assigned as primary class supervisor.')
    )

    class Meta:
        verbose_name = _('Class')
        verbose_name_plural = _('Classes')
        unique_together = ('name', 'academic_year')
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.academic_year.name})"


class Section(models.Model):
    academic_class = models.ForeignKey(
        Class,
        on_delete=models.CASCADE,
        related_name='sections',
        verbose_name=_('Class')
    )
    name = models.CharField(max_length=50, help_text=_('e.g. Section A'))

    class Meta:
        verbose_name = _('Section')
        verbose_name_plural = _('Sections')
        unique_together = ('academic_class', 'name')
        ordering = ['academic_class', 'name']

    def __str__(self):
        return f"{self.academic_class.name} - {self.name}"


class Subject(models.Model):
    name = models.CharField(max_length=150)
    subject_code = models.CharField(max_length=30, unique=True, db_index=True)

    class Meta:
        verbose_name = _('Subject')
        verbose_name_plural = _('Subjects')
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.subject_code})"


class TeacherAssignment(models.Model):
    teacher = models.ForeignKey(
        'teachers.Teacher',
        on_delete=models.CASCADE,
        related_name='assignments'
    )
    section = models.ForeignKey(
        Section,
        on_delete=models.CASCADE,
        related_name='teacher_assignments'
    )
    subject = models.ForeignKey(
        Subject,
        on_delete=models.CASCADE,
        related_name='teacher_assignments'
    )
    academic_year = models.ForeignKey(
        AcademicYear,
        on_delete=models.CASCADE,
        related_name='teacher_assignments'
    )

    class Meta:
        verbose_name = _('Teacher Assignment')
        verbose_name_plural = _('Teacher Assignments')
        unique_together = ('teacher', 'section', 'subject', 'academic_year')
        indexes = [
            models.Index(fields=['teacher', 'section', 'academic_year']),
        ]

    def __str__(self):
        return f"{self.teacher} -> {self.subject} ({self.section}) [{self.academic_year.name}]"
