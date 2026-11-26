from rest_framework import viewsets, permissions, filters, status
from rest_framework.response import Response
from accounts.models import User
from accounts.permissions import IsPrincipal
from .models import Parent, StudentParent
from .serializers import ParentSerializer, StudentParentSerializer


class ParentPermission(permissions.BasePermission):
    """
    Principal has full CRUD privileges.
    Parents can view their own profile.
    Teachers can view parent contact info for their students.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == User.Role.PRINCIPAL or request.user.is_superuser:
            return True
        return request.method in permissions.SAFE_METHODS


class ParentViewSet(viewsets.ModelViewSet):
    """
    CRUD API for Parents Directory.
    """
    serializer_class = ParentSerializer
    permission_classes = [ParentPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'user__first_name',
        'user__last_name',
        'user__email',
        'phone_number',
        'occupation',
        'parent_students__student__admission_number',
        'parent_students__student__user__first_name',
        'parent_students__student__user__last_name',
    ]
    ordering_fields = ['user__first_name', 'user__last_name', 'created_at']
    ordering = ['user__first_name', 'user__last_name']

    def get_queryset(self):
        user = self.request.user
        qs = Parent.objects.select_related('user').prefetch_related(
            'parent_students__student__user',
            'parent_students__student__class_section'
        ).all()

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.PARENT:
            return qs.filter(user=user)

        if user.role == User.Role.TEACHER:
            # Teacher can view parents of students in their classes
            return qs.filter(
                parent_students__student__class_section__academic_class__class_teacher__user=user
            ).distinct()

        return qs.none()


class StudentParentViewSet(viewsets.ModelViewSet):
    """
    CRUD API for Student-Parent relationships.
    """
    serializer_class = StudentParentSerializer
    permission_classes = [IsPrincipal]
    queryset = StudentParent.objects.select_related('student__user', 'parent__user').all()
    filter_backends = [filters.SearchFilter]
    search_fields = ['student__admission_number', 'student__user__first_name', 'parent__user__first_name']
