from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.models import User
from accounts.permissions import IsPrincipal
from .models import Teacher
from .serializers import TeacherSerializer


class TeacherPermission(permissions.BasePermission):
    """
    Principal has full CRUD privileges.
    Other authenticated users have safe read-only access.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == User.Role.PRINCIPAL or request.user.is_superuser:
            return True
        return request.method in permissions.SAFE_METHODS


class TeacherViewSet(viewsets.ModelViewSet):
    """
    CRUD API for Faculty / Teacher Management.
    """
    serializer_class = TeacherSerializer
    permission_classes = [TeacherPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'employee_id',
        'user__first_name',
        'user__last_name',
        'user__email',
        'designation',
        'qualification',
        'phone_number'
    ]
    ordering_fields = ['employee_id', 'user__first_name', 'user__last_name', 'joining_date', 'created_at']
    ordering = ['employee_id']

    def get_queryset(self):
        qs = Teacher.objects.select_related('user').prefetch_related(
            'assignments__section__academic_class',
            'assignments__subject'
        ).all()

        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            active_bool = is_active.lower() in ['true', '1', 'yes']
            qs = qs.filter(user__is_active=active_bool)

        designation = self.request.query_params.get('designation')
        if designation:
            qs = qs.filter(designation__icontains=designation)

        return qs

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def toggle_status(self, request, pk=None):
        """
        Toggle active / inactive status of teacher user account.
        """
        teacher = self.get_object()
        user = teacher.user
        user.is_active = not user.is_active
        user.save()
        return Response({
            'detail': f"Teacher account {'activated' if user.is_active else 'deactivated'} successfully.",
            'is_active': user.is_active
        }, status=status.HTTP_200_OK)
