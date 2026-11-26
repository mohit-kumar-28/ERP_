from django.db.models import Q
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from accounts.models import User
from accounts.permissions import IsPrincipal
from .models import Student
from .serializers import StudentSerializer


class StudentPermission(permissions.BasePermission):
    """
    Principal has full CRUD privileges.
    Teachers, Students, and Parents have safe read-only access to scoped records.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == User.Role.PRINCIPAL or request.user.is_superuser:
            return True
        return request.method in permissions.SAFE_METHODS


class StudentViewSet(viewsets.ModelViewSet):
    """
    CRUD API for Student Directory & Records.
    Enforces role-based data scoping across Principal, Teacher, Student, and Parent.
    """
    serializer_class = StudentSerializer
    permission_classes = [StudentPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'admission_number',
        'roll_number',
        'user__first_name',
        'user__last_name',
        'user__email',
        'user__phone_number',
        'class_section__name',
        'class_section__academic_class__name',
    ]
    ordering_fields = [
        'admission_number',
        'roll_number',
        'user__first_name',
        'user__last_name',
        'admission_date',
        'created_at',
    ]
    ordering = ['admission_number']

    def get_queryset(self):
        user = self.request.user
        qs = Student.objects.select_related(
            'user',
            'class_section__academic_class',
            'academic_year'
        ).prefetch_related(
            'student_parents__parent__user'
        ).all()

        # Query parameter filters
        section_id = self.request.query_params.get('section') or self.request.query_params.get('class_section')
        if section_id:
            qs = qs.filter(class_section_id=section_id)

        class_id = self.request.query_params.get('academic_class') or self.request.query_params.get('class_id')
        if class_id:
            qs = qs.filter(class_section__academic_class_id=class_id)

        academic_year_id = self.request.query_params.get('academic_year')
        if academic_year_id:
            qs = qs.filter(academic_year_id=academic_year_id)

        student_status = self.request.query_params.get('status')
        if student_status:
            qs = qs.filter(status=student_status.upper())

        gender = self.request.query_params.get('gender')
        if gender:
            qs = qs.filter(gender=gender.upper())

        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            active_bool = is_active.lower() in ['true', '1', 'yes']
            qs = qs.filter(user__is_active=active_bool)

        # Role-based scoping
        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            # Teacher can view students in classes/sections they teach or manage
            return qs.filter(
                Q(class_section__academic_class__class_teacher__user=user) |
                Q(class_section__teacher_assignments__teacher__user=user)
            ).distinct()

        if user.role == User.Role.STUDENT:
            # Student can only view their own record
            return qs.filter(user=user)

        if user.role == User.Role.PARENT:
            # Parent can only view their linked children
            return qs.filter(student_parents__parent__user=user).distinct()

        return qs.none()

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def toggle_status(self, request, pk=None):
        """
        Toggle active / inactive status of student account.
        """
        student = self.get_object()
        user = student.user
        user.is_active = not user.is_active
        user.save()

        # Update student model status accordingly
        if not user.is_active:
            student.status = Student.Status.INACTIVE
        else:
            student.status = Student.Status.ACTIVE
        student.save()

        return Response({
            'detail': f"Student account {'activated' if user.is_active else 'deactivated'} successfully.",
            'is_active': user.is_active,
            'status': student.status
        }, status=status.HTTP_200_OK)
