from django.db import models
from django.conf import settings
from django.utils.translation import gettext_lazy as _


class Parent(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='parent_profile',
        limit_choices_to={'role': 'PARENT'}
    )
    phone_number = models.CharField(max_length=20, blank=True, null=True)
    address = models.TextField(blank=True, null=True)
    occupation = models.CharField(max_length=100, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = _('Parent')
        verbose_name_plural = _('Parents')
        ordering = ['user__first_name', 'user__last_name']

    def __str__(self):
        return f"{self.user.get_full_name() or self.user.username}"


class StudentParent(models.Model):
    class Relationship(models.TextChoices):
        FATHER = 'FATHER', _('Father')
        MOTHER = 'MOTHER', _('Mother')
        GUARDIAN = 'GUARDIAN', _('Guardian')
        OTHER = 'OTHER', _('Other')

    student = models.ForeignKey(
        'students.Student',
        on_delete=models.CASCADE,
        related_name='student_parents'
    )
    parent = models.ForeignKey(
        Parent,
        on_delete=models.CASCADE,
        related_name='parent_students'
    )
    relationship = models.CharField(max_length=20, choices=Relationship.choices, default=Relationship.FATHER)
    is_primary_contact = models.BooleanField(default=False)

    class Meta:
        verbose_name = _('Student-Parent Relationship')
        verbose_name_plural = _('Student-Parent Relationships')
        unique_together = ('student', 'parent')

    def __str__(self):
        return f"{self.parent} - {self.get_relationship_display()} of {self.student}"
