from rest_framework import permissions
from .models import User


class IsPrincipal(permissions.BasePermission):
    """
    Grants access exclusively to Principal administrators and superusers.
    """
    message = "Access denied: Principal administrative privileges required."

    def has_permission(self, request, view):
        return bool(
            request.user and
            request.user.is_authenticated and
            (request.user.role == User.Role.PRINCIPAL or request.user.is_superuser)
        )


class IsTeacher(permissions.BasePermission):
    """
    Grants access exclusively to authenticated Faculty/Teachers.
    """
    message = "Access denied: Teacher privileges required."

    def has_permission(self, request, view):
        return bool(
            request.user and
            request.user.is_authenticated and
            request.user.role == User.Role.TEACHER
        )


class IsStudent(permissions.BasePermission):
    """
    Grants access exclusively to authenticated Students.
    """
    message = "Access denied: Student privileges required."

    def has_permission(self, request, view):
        return bool(
            request.user and
            request.user.is_authenticated and
            request.user.role == User.Role.STUDENT
        )


class IsParent(permissions.BasePermission):
    """
    Grants access exclusively to authenticated Parents/Guardians.
    """
    message = "Access denied: Parent/Guardian privileges required."

    def has_permission(self, request, view):
        return bool(
            request.user and
            request.user.is_authenticated and
            request.user.role == User.Role.PARENT
        )


class IsPrincipalOrTeacher(permissions.BasePermission):
    """
    Grants access to Principal or Teacher roles.
    """
    def has_permission(self, request, view):
        return bool(
            request.user and
            request.user.is_authenticated and
            (request.user.role in [User.Role.PRINCIPAL, User.Role.TEACHER] or request.user.is_superuser)
        )


class IsParentOfStudent(permissions.BasePermission):
    """
    Object-level permission: A parent can only view or interact with
    records belonging specifically to their linked children.
    """
    message = "Access denied: You do not have permission to view records for this student."

    def has_object_permission(self, request, view, obj):
        if not (request.user and request.user.is_authenticated and request.user.role == User.Role.PARENT):
            return False

        parent_profile = getattr(request.user, 'parent_profile', None)
        if not parent_profile:
            return False

        # Support target object being Student itself, or having student foreign key
        student = obj if hasattr(obj, 'admission_number') else getattr(obj, 'student', None)
        if not student:
            return False

        return parent_profile.parent_students.filter(student=student).exists()


class IsTeacherOfClass(permissions.BasePermission):
    """
    Object-level permission: A teacher can only view or manage records for
    classes/sections officially assigned to them.
    """
    message = "Access denied: You are not assigned to this class or section."

    def has_object_permission(self, request, view, obj):
        if not (request.user and request.user.is_authenticated and request.user.role == User.Role.TEACHER):
            return False

        teacher_profile = getattr(request.user, 'teacher_profile', None)
        if not teacher_profile:
            return False

        # Determine target section from obj
        section = (
            getattr(obj, 'class_section', None) or
            getattr(obj, 'section', None) or
            (obj if hasattr(obj, 'academic_class') else None)
        )
        if not section:
            return False

        is_assigned = teacher_profile.assignments.filter(section=section).exists()
        is_class_teacher = teacher_profile.managed_classes.filter(sections=section).exists()
        return is_assigned or is_class_teacher
