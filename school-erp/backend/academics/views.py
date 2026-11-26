from django.db.models import Q
from rest_framework import viewsets, permissions, filters
from rest_framework.response import Response
from accounts.models import User
from accounts.permissions import IsPrincipal
from .models import AcademicYear, Class, Section, Subject, TeacherAssignment
from .serializers import (
    AcademicYearSerializer,
    ClassSerializer,
    SectionSerializer,
    SubjectSerializer,
    TeacherAssignmentSerializer,
)


class BaseAcademicPermission(permissions.BasePermission):
    """
    Principal has full CRUD privileges.
    Other authenticated roles have safe read-only access to scoped items.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == User.Role.PRINCIPAL or request.user.is_superuser:
            return True
        return request.method in permissions.SAFE_METHODS


class AcademicYearViewSet(viewsets.ModelViewSet):
    queryset = AcademicYear.objects.all().order_by('-start_date')
    serializer_class = AcademicYearSerializer
    permission_classes = [BaseAcademicPermission]
    filter_backends = [filters.SearchFilter]
    search_fields = ['name']


class ClassViewSet(viewsets.ModelViewSet):
    serializer_class = ClassSerializer
    permission_classes = [BaseAcademicPermission]
    filter_backends = [filters.SearchFilter]
    search_fields = ['name', 'academic_year__name', 'class_teacher__user__first_name', 'class_teacher__user__last_name']

    def get_queryset(self):
        user = self.request.user
        qs = Class.objects.select_related('academic_year', 'class_teacher__user').prefetch_related('sections__students').all()

        # Filtering parameters
        year_id = self.request.query_params.get('academic_year')
        if year_id:
            qs = qs.filter(academic_year_id=year_id)

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            return qs.filter(
                Q(class_teacher__user=user) |
                Q(sections__teacher_assignments__teacher__user=user)
            ).distinct()

        if user.role == User.Role.STUDENT:
            return qs.filter(sections__students__user=user).distinct()

        if user.role == User.Role.PARENT:
            return qs.filter(sections__students__student_parents__parent__user=user).distinct()

        return qs.none()


class SectionViewSet(viewsets.ModelViewSet):
    serializer_class = SectionSerializer
    permission_classes = [BaseAcademicPermission]
    filter_backends = [filters.SearchFilter]
    search_fields = ['name', 'academic_class__name']

    def get_queryset(self):
        user = self.request.user
        qs = Section.objects.select_related('academic_class__academic_year', 'academic_class__class_teacher__user').prefetch_related('students').all()

        class_id = self.request.query_params.get('academic_class')
        if class_id:
            qs = qs.filter(academic_class_id=class_id)

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            return qs.filter(
                Q(academic_class__class_teacher__user=user) |
                Q(teacher_assignments__teacher__user=user)
            ).distinct()

        if user.role == User.Role.STUDENT:
            return qs.filter(students__user=user).distinct()

        if user.role == User.Role.PARENT:
            return qs.filter(students__student_parents__parent__user=user).distinct()

        return qs.none()


class SubjectViewSet(viewsets.ModelViewSet):
    serializer_class = SubjectSerializer
    permission_classes = [BaseAcademicPermission]
    filter_backends = [filters.SearchFilter]
    search_fields = ['name', 'subject_code']

    def get_queryset(self):
        user = self.request.user
        qs = Subject.objects.prefetch_related('teacher_assignments').all()

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            return qs.filter(teacher_assignments__teacher__user=user).distinct()

        if user.role == User.Role.STUDENT:
            return qs.filter(teacher_assignments__section__students__user=user).distinct()

        if user.role == User.Role.PARENT:
            return qs.filter(teacher_assignments__section__students__student_parents__parent__user=user).distinct()

        return qs.none()


class TeacherAssignmentViewSet(viewsets.ModelViewSet):
    serializer_class = TeacherAssignmentSerializer
    permission_classes = [BaseAcademicPermission]
    filter_backends = [filters.SearchFilter]
    search_fields = [
        'teacher__user__first_name',
        'teacher__user__last_name',
        'teacher__employee_id',
        'subject__name',
        'subject__subject_code',
        'section__name',
        'section__academic_class__name',
    ]

    def get_queryset(self):
        user = self.request.user
        qs = TeacherAssignment.objects.select_related(
            'teacher__user',
            'section__academic_class',
            'subject',
            'academic_year'
        ).all()

        year_id = self.request.query_params.get('academic_year')
        teacher_id = self.request.query_params.get('teacher')
        section_id = self.request.query_params.get('section')
        subject_id = self.request.query_params.get('subject')

        if year_id:
            qs = qs.filter(academic_year_id=year_id)
        if teacher_id:
            qs = qs.filter(teacher_id=teacher_id)
        if section_id:
            qs = qs.filter(section_id=section_id)
        if subject_id:
            qs = qs.filter(subject_id=subject_id)

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            return qs.filter(teacher__user=user)

        if user.role == User.Role.STUDENT:
            return qs.filter(section__students__user=user)

        if user.role == User.Role.PARENT:
            return qs.filter(section__students__student_parents__parent__user=user)

        return qs.none()
