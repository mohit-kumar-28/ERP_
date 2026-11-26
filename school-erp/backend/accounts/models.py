from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils.translation import gettext_lazy as _


class User(AbstractUser):
    """
    Custom user model for School ERP with role-based access control.
    """
    class Role(models.TextChoices):
        PRINCIPAL = 'PRINCIPAL', _('Principal')
        TEACHER = 'TEACHER', _('Teacher')
        STUDENT = 'STUDENT', _('Student')
        PARENT = 'PARENT', _('Parent')

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.STUDENT,
        help_text=_('Designates the institutional role and permission scope.'),
        db_index=True,
    )
    phone_number = models.CharField(
        max_length=20,
        blank=True,
        null=True,
        help_text=_('Primary contact phone number.'),
    )
    must_change_password = models.BooleanField(
        default=False,
        help_text=_('Requires the user to change their password on next login.'),
    )

    class Meta:
        verbose_name = _('User')
        verbose_name_plural = _('Users')
        ordering = ['-date_joined']

    def __str__(self):
        full_name = self.get_full_name()
        return f"{self.username} ({self.get_role_display()})" if not full_name else f"{full_name} [{self.get_role_display()}]"

    @property
    def is_principal(self):
        return self.role == self.Role.PRINCIPAL or self.is_superuser

    @property
    def is_teacher(self):
        return self.role == self.Role.TEACHER

    @property
    def is_student(self):
        return self.role == self.Role.STUDENT

    @property
    def is_parent(self):
        return self.role == self.Role.PARENT
