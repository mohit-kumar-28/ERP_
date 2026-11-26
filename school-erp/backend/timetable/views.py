from datetime import datetime, date
from django.utils import timezone
from django.db import transaction
from django.db.models import Q, Count
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsPrincipal
from academics.models import Section, Subject, AcademicYear
from teachers.models import Teacher
from students.models import Student
from reports.models import AuditLog

from .models import TimetableEntry
from .serializers import (
    TimetableEntrySerializer,
    TimetableValidationSerializer,
    CopyTimetableSerializer,
    validate_timetable_conflicts
)


class TimetablePermission(permissions.BasePermission):
    """
    Role-Based Permissions for Timetable System:
    - Principal: Full administrative access.
    - Teacher: Safe read-only access to their own teaching timetable.
    - Student: Safe read-only access to their published section timetable.
    - Parent: Safe read-only access to their linked child's section timetable.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.role == User.Role.PRINCIPAL or request.user.is_superuser:
            return True

        # Non-principals only have safe read-only access
        return request.method in permissions.SAFE_METHODS

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return True

        if not (request.method in permissions.SAFE_METHODS):
            return False

        if user.role == User.Role.TEACHER:
            return obj.teacher and obj.teacher.user == user

        if user.role == User.Role.STUDENT:
            if not obj.is_published:
                return False
            return hasattr(user, 'student_profile') and obj.section == user.student_profile.class_section

        if user.role == User.Role.PARENT:
            if not obj.is_published:
                return False
            return obj.section.students.filter(student_parents__parent__user=user).exists()

        return False


def group_timetable_by_day(entries_qs):
    """
    Helper to serialize and format timetable entries into a weekly matrix.
    """
    weekdays = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
    matrix = {day: [] for day in weekdays}

    serialized = TimetableEntrySerializer(entries_qs, many=True).data
    for entry in serialized:
        day = entry['day_of_week']
        if day in matrix:
            matrix[day].append(entry)

    # Sort each day by period number & start time
    for day in matrix:
        matrix[day].sort(key=lambda x: (x['period_number'], x['start_time']))

    return matrix


class TimetableViewSet(viewsets.ModelViewSet):
    serializer_class = TimetableEntrySerializer
    permission_classes = [TimetablePermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'subject__name',
        'subject__subject_code',
        'teacher__user__first_name',
        'teacher__user__last_name',
        'teacher__employee_id',
        'section__name',
        'section__academic_class__name',
        'room_number',
        'title',
    ]
    ordering_fields = ['day_of_week', 'period_number', 'start_time']
    ordering = ['day_of_week', 'period_number', 'start_time']

    def get_queryset(self):
        user = self.request.user
        qs = TimetableEntry.objects.select_related(
            'section__academic_class',
            'subject',
            'teacher__user',
            'academic_year'
        ).all()

        # Filtering
        academic_year_id = self.request.query_params.get('academic_year')
        if academic_year_id:
            qs = qs.filter(academic_year_id=academic_year_id)

        section_id = self.request.query_params.get('section') or self.request.query_params.get('section_id')
        if section_id:
            qs = qs.filter(section_id=section_id)

        class_id = self.request.query_params.get('class_id')
        if class_id:
            qs = qs.filter(section__academic_class_id=class_id)

        teacher_id = self.request.query_params.get('teacher') or self.request.query_params.get('teacher_id')
        if teacher_id:
            qs = qs.filter(teacher_id=teacher_id)

        day_of_week = self.request.query_params.get('day_of_week')
        if day_of_week:
            qs = qs.filter(day_of_week=day_of_week.upper())

        # Role-based scoping
        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            return qs.filter(teacher__user=user)

        if user.role == User.Role.STUDENT:
            if hasattr(user, 'student_profile') and user.student_profile.class_section:
                return qs.filter(section=user.student_profile.class_section, is_published=True)
            return qs.none()

        if user.role == User.Role.PARENT:
            return qs.filter(section__students__student_parents__parent__user=user, is_published=True).distinct()

        return qs.none()

    def perform_create(self, serializer):
        instance = serializer.save()
        AuditLog.objects.create(
            actor=self.request.user,
            action='TIMETABLE_ENTRY_CREATED',
            model_name='TimetableEntry',
            object_id=str(instance.id),
            description=f"Created timetable period {instance.period_number} for {instance.section} on {instance.get_day_of_week_display()}"
        )

    def perform_update(self, serializer):
        instance = serializer.save()
        AuditLog.objects.create(
            actor=self.request.user,
            action='TIMETABLE_ENTRY_UPDATED',
            model_name='TimetableEntry',
            object_id=str(instance.id),
            description=f"Updated timetable period {instance.period_number} for {instance.section} on {instance.get_day_of_week_display()}"
        )

    def perform_destroy(self, instance):
        entry_desc = f"{instance.section} P{instance.period_number} on {instance.get_day_of_week_display()}"
        super().perform_destroy(instance)
        AuditLog.objects.create(
            actor=self.request.user,
            action='TIMETABLE_ENTRY_DELETED',
            model_name='TimetableEntry',
            object_id=str(instance.id),
            description=f"Deleted timetable entry: {entry_desc}"
        )

    @action(detail=False, methods=['post'], url_path='validate')
    def validate_slot(self, request):
        """
        Pre-flight conflict check without persisting.
        Returns 200 { valid: true } or 400 with detailed conflict explanation.
        """
        serializer = TimetableValidationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        vdata = serializer.validated_data

        section = Section.objects.filter(id=vdata['section_id']).first()
        academic_year = AcademicYear.objects.filter(id=vdata['academic_year_id']).first()
        subject = Subject.objects.filter(id=vdata.get('subject_id')).first() if vdata.get('subject_id') else None
        teacher = Teacher.objects.filter(id=vdata.get('teacher_id')).first() if vdata.get('teacher_id') else None

        check_data = {
            'section': section,
            'academic_year': academic_year,
            'subject': subject,
            'teacher': teacher,
            'day_of_week': vdata['day_of_week'],
            'start_time': vdata['start_time'],
            'end_time': vdata['end_time'],
            'room_number': vdata.get('room_number', ''),
            'entry_type': vdata.get('entry_type', TimetableEntry.EntryType.LECTURE),
        }

        try:
            validate_timetable_conflicts(check_data, instance_id=vdata.get('id'))
            return Response({"valid": True, "detail": "No scheduling conflicts detected."}, status=status.HTTP_200_OK)
        except Exception as e:
            if hasattr(e, 'detail'):
                return Response({"valid": False, "errors": e.detail}, status=status.HTTP_400_BAD_REQUEST)
            raise e

    @action(detail=False, methods=['get'], url_path='class-view')
    def class_view(self, request):
        """
        Weekly timetable grid for a specific section.
        """
        section_id = request.query_params.get('section_id')
        if not section_id:
            return Response({"detail": "section_id query parameter is required."}, status=status.HTTP_400_BAD_REQUEST)

        section = Section.objects.select_related('academic_class__academic_year').filter(id=section_id).first()
        if not section:
            return Response({"detail": "Section not found."}, status=status.HTTP_404_NOT_FOUND)

        qs = TimetableEntry.objects.filter(section=section).select_related('subject', 'teacher__user')
        if request.user.role in [User.Role.STUDENT, User.Role.PARENT]:
            qs = qs.filter(is_published=True)

        weekly_matrix = group_timetable_by_day(qs)
        return Response({
            "section_id": section.id,
            "section_name": section.name,
            "class_name": section.academic_class.name,
            "full_name": str(section),
            "academic_year": section.academic_class.academic_year.name,
            "schedule": weekly_matrix,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='teacher-view')
    def teacher_view(self, request):
        """
        Weekly teaching timetable for a faculty member.
        """
        user = request.user
        teacher_id = request.query_params.get('teacher_id')

        if user.role == User.Role.TEACHER:
            teacher = getattr(user, 'teacher_profile', None)
        else:
            if not teacher_id:
                return Response({"detail": "teacher_id query parameter is required."}, status=status.HTTP_400_BAD_REQUEST)
            teacher = Teacher.objects.filter(id=teacher_id).first()

        if not teacher:
            return Response({"detail": "Teacher profile not found."}, status=status.HTTP_404_NOT_FOUND)

        qs = TimetableEntry.objects.filter(teacher=teacher).select_related(
            'section__academic_class', 'subject'
        )

        weekly_matrix = group_timetable_by_day(qs)

        # Get today's day abbreviation e.g. 'MON'
        day_map = {0: 'MON', 1: 'TUE', 2: 'WED', 3: 'THU', 4: 'FRI', 5: 'SAT', 6: 'SUN'}
        today_code = day_map[timezone.localdate().weekday()]
        today_schedule = weekly_matrix.get(today_code, [])

        return Response({
            "teacher_id": teacher.id,
            "teacher_name": teacher.user.get_full_name() or teacher.employee_id,
            "employee_id": teacher.employee_id,
            "schedule": weekly_matrix,
            "today_schedule": today_schedule,
            "today_day": today_code,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='student-view')
    def student_view(self, request):
        """
        Returns student's own class timetable.
        """
        user = request.user
        if not hasattr(user, 'student_profile') or not user.student_profile.class_section:
            return Response({"detail": "Student has no assigned class section."}, status=status.HTTP_404_NOT_FOUND)

        section = user.student_profile.class_section
        qs = TimetableEntry.objects.filter(section=section, is_published=True).select_related(
            'subject', 'teacher__user'
        )

        weekly_matrix = group_timetable_by_day(qs)
        day_map = {0: 'MON', 1: 'TUE', 2: 'WED', 3: 'THU', 4: 'FRI', 5: 'SAT', 6: 'SUN'}
        today_code = day_map[timezone.localdate().weekday()]
        today_schedule = weekly_matrix.get(today_code, [])

        return Response({
            "student_name": user.get_full_name(),
            "admission_number": user.student_profile.admission_number,
            "class_section": str(section),
            "schedule": weekly_matrix,
            "today_schedule": today_schedule,
            "today_day": today_code,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='parent-view')
    def parent_view(self, request):
        """
        Returns linked child's class timetable.
        """
        user = request.user
        student_id = request.query_params.get('student_id')

        parent_profile = getattr(user, 'parent_profile', None)
        if not parent_profile:
            return Response({"detail": "Parent profile not found."}, status=status.HTTP_404_NOT_FOUND)

        if student_id:
            link = parent_profile.parent_students.filter(student_id=student_id).first()
        else:
            link = parent_profile.parent_students.first()

        if not link:
            return Response({"detail": "Linked student record not found."}, status=status.HTTP_404_NOT_FOUND)

        student = link.student
        section = student.class_section
        if not section:
            return Response({"detail": "Student has no assigned class section."}, status=status.HTTP_404_NOT_FOUND)

        qs = TimetableEntry.objects.filter(section=section, is_published=True).select_related(
            'subject', 'teacher__user'
        )
        weekly_matrix = group_timetable_by_day(qs)
        day_map = {0: 'MON', 1: 'TUE', 2: 'WED', 3: 'THU', 4: 'FRI', 5: 'SAT', 6: 'SUN'}
        today_code = day_map[timezone.localdate().weekday()]
        today_schedule = weekly_matrix.get(today_code, [])

        return Response({
            "student_id": student.id,
            "student_name": student.user.get_full_name(),
            "admission_number": student.admission_number,
            "class_section": str(section),
            "schedule": weekly_matrix,
            "today_schedule": today_schedule,
            "today_day": today_code,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='copy-section', permission_classes=[IsPrincipal])
    def copy_section(self, request):
        """
        Copies all timetable entries from a source section to a target section.
        """
        serializer = CopyTimetableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        source_sec_id = serializer.validated_data['source_section_id']
        target_sec_id = serializer.validated_data['target_section_id']
        academic_year_id = serializer.validated_data['academic_year_id']
        overwrite = serializer.validated_data['overwrite']

        source_sec = Section.objects.filter(id=source_sec_id).first()
        target_sec = Section.objects.filter(id=target_sec_id).first()
        academic_year = AcademicYear.objects.filter(id=academic_year_id).first()

        if not source_sec or not target_sec or not academic_year:
            return Response({"detail": "Invalid section or academic year provided."}, status=status.HTTP_400_BAD_REQUEST)

        source_entries = TimetableEntry.objects.filter(section=source_sec, academic_year=academic_year)
        if not source_entries.exists():
            return Response({"detail": f"Source section {source_sec} has no timetable entries to copy."}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            if overwrite:
                TimetableEntry.objects.filter(section=target_sec, academic_year=academic_year).delete()

            copied_count = 0
            for entry in source_entries:
                target_teacher = entry.teacher
                if target_teacher and TimetableEntry.objects.filter(
                    teacher=target_teacher,
                    day_of_week=entry.day_of_week,
                    period_number=entry.period_number,
                    academic_year=academic_year
                ).exists():
                    target_teacher = None

                TimetableEntry.objects.create(
                    section=target_sec,
                    subject=entry.subject,
                    teacher=target_teacher,
                    entry_type=entry.entry_type,
                    title=entry.title,
                    day_of_week=entry.day_of_week,
                    period_number=entry.period_number,
                    start_time=entry.start_time,
                    end_time=entry.end_time,
                    room_number=entry.room_number,
                    is_published=entry.is_published,
                    academic_year=academic_year
                )
                copied_count += 1

            AuditLog.objects.create(
                actor=request.user,
                action='TIMETABLE_COPIED',
                model_name='TimetableEntry',
                description=f"Copied {copied_count} timetable periods from {source_sec} to {target_sec}"
            )

        return Response({
            "detail": f"Successfully cloned {copied_count} timetable periods into {target_sec}.",
            "copied_count": copied_count
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='toggle-publish', permission_classes=[IsPrincipal])
    def toggle_publish(self, request):
        """
        Publishes or unpublishes all timetable entries for a section.
        """
        section_id = request.data.get('section_id')
        publish_state = request.data.get('is_published', True)

        if not section_id:
            return Response({"detail": "section_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        entries = TimetableEntry.objects.filter(section_id=section_id)
        count = entries.update(is_published=publish_state)

        if publish_state and count > 0:
            from notifications.models import Notification
            from notifications.utils import create_user_notification
            sec = Section.objects.filter(id=section_id).first()
            if sec:
                for stu in sec.students.select_related('user').prefetch_related('student_parents__parent__user').filter(status='ACTIVE'):
                    create_user_notification(
                        user=stu.user,
                        title=f"Timetable Published: {sec}",
                        message=f"The class timetable for {sec} has been published.",
                        notification_type=Notification.NotificationType.TIMETABLE,
                        related_object_id=sec.id,
                        target_url='/student/timetable'
                    )
                    for sp in stu.student_parents.all():
                        create_user_notification(
                            user=sp.parent.user,
                            title=f"Timetable Published: {sec}",
                            message=f"The class timetable for {stu.user.get_full_name()} ({sec}) has been published.",
                            notification_type=Notification.NotificationType.TIMETABLE,
                            related_object_id=sec.id,
                            target_url='/parent/timetable'
                        )

        return Response({
            "detail": f"Updated {count} periods to {'Published' if publish_state else 'Draft'}.",
            "is_published": publish_state,
            "updated_count": count
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='dashboard-summary', permission_classes=[IsPrincipal])
    def dashboard_summary(self, request):
        """
        Statistics for the Principal timetable dashboard.
        """
        ay_id = request.query_params.get('academic_year_id')
        qs = TimetableEntry.objects.all()
        if ay_id:
            qs = qs.filter(academic_year_id=ay_id)

        total_entries = qs.count()
        scheduled_classes = qs.values('section').distinct().count()
        assigned_teachers = qs.filter(teacher__isnull=False).values('teacher').distinct().count()
        break_periods = qs.exclude(entry_type=TimetableEntry.EntryType.LECTURE).count()

        return Response({
            "total_entries": total_entries,
            "scheduled_classes_count": scheduled_classes,
            "assigned_teachers_count": assigned_teachers,
            "break_periods_count": break_periods,
            "conflicts_detected": 0,
        }, status=status.HTTP_200_OK)
