import csv
from datetime import datetime, date
from django.db import transaction
from django.db.models import Q, Count, Case, When, IntegerField
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsPrincipal
from academics.models import Section, Class, TeacherAssignment
from students.models import Student
from teachers.models import Teacher
from notifications.models import Notification
from reports.models import AuditLog

from .models import Attendance
from .serializers import AttendanceSerializer, BulkAttendanceSerializer


def calculate_attendance_percentage(present, late, half_day, total):
    """
    Standard Attendance Policy:
    Attendance % = (Present + Late + Half Day) / Total Scheduled Working Days * 100
    All 5 statuses count in denominator.
    """
    if not total or total <= 0:
        return 0.0
    attended = present + late + half_day
    return round((attended / total) * 100, 1)


def get_teacher_accessible_section_ids(user):
    """
    Returns set of section IDs that a teacher is authorized to access
    either as a Class Supervisor or through a TeacherAssignment.
    """
    supervised_sections = Section.objects.filter(
        academic_class__class_teacher__user=user
    ).values_list('id', flat=True)

    assigned_sections = Section.objects.filter(
        teacher_assignments__teacher__user=user
    ).values_list('id', flat=True)

    return set(list(supervised_sections) + list(assigned_sections))


def create_parent_attendance_notifications(attendance_record):
    """
    Notify parents when student is marked ABSENT, LATE, HALF_DAY, or LEAVE.
    Prevents duplicate notifications for the same student, date, and status.
    """
    if attendance_record.status == Attendance.Status.PRESENT:
        return

    student = attendance_record.student
    parents = student.student_parents.select_related('parent__user').all()

    status_name = attendance_record.get_status_display()
    formatted_date = attendance_record.date.strftime('%d-%m-%Y')
    title = f"Attendance Notice: {student.user.get_full_name()} marked {status_name}"
    msg = (
        f"Your child {student.user.get_full_name()} ({student.admission_number}) "
        f"has been marked {status_name} on {formatted_date}. "
        f"Remarks: {attendance_record.remarks or 'None'}."
    )

    for sp in parents:
        parent_user = sp.parent.user
        # Avoid duplicate notification for the same student on the same date with same status
        exists = Notification.objects.filter(
            user=parent_user,
            title=title,
            created_at__date=timezone.localdate()
        ).exists()

        if not exists:
            Notification.objects.create(
                user=parent_user,
                title=title,
                message=msg,
                notification_type=Notification.NotificationType.ATTENDANCE
            )


def log_attendance_audit(user, action_tag, object_id, description):
    try:
        AuditLog.objects.create(
            actor=user if user and user.is_authenticated else None,
            action=action_tag,
            model_name='Attendance',
            object_id=str(object_id) if object_id else None,
            description=description,
            timestamp=timezone.now()
        )
    except Exception as e:
        # Audit logging failure should not abort transaction
        pass


class AttendancePermission(permissions.BasePermission):
    """
    Custom Permission for Attendance Management:
    - Principal: Full access school-wide.
    - Teacher: Read & Mark access only for assigned classes.
    - Student: Read-only access to own records.
    - Parent: Read-only access to linked children.
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.role == User.Role.PRINCIPAL or request.user.is_superuser:
            return True

        if request.user.role == User.Role.TEACHER:
            return True

        # Students and Parents have safe read-only access
        return request.method in permissions.SAFE_METHODS

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return True

        if user.role == User.Role.TEACHER:
            if not obj.student.class_section:
                return False
            allowed_ids = get_teacher_accessible_section_ids(user)
            return obj.student.class_section_id in allowed_ids

        if user.role == User.Role.STUDENT:
            return obj.student.user == user

        if user.role == User.Role.PARENT:
            return obj.student.student_parents.filter(parent__user=user).exists()

        return False


class AttendanceViewSet(viewsets.ModelViewSet):
    serializer_class = AttendanceSerializer
    permission_classes = [AttendancePermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        'student__admission_number',
        'student__roll_number',
        'student__user__first_name',
        'student__user__last_name',
        'student__class_section__name',
        'student__class_section__academic_class__name',
        'remarks',
    ]
    ordering_fields = ['date', 'student__admission_number', 'student__user__first_name', 'created_at']
    ordering = ['-date', 'student__admission_number']

    def get_queryset(self):
        user = self.request.user
        qs = Attendance.objects.select_related(
            'student__user',
            'student__class_section__academic_class',
            'marked_by__user'
        ).all()

        # Query Filters
        date_param = self.request.query_params.get('date')
        if date_param:
            qs = qs.filter(date=date_param)

        start_date = self.request.query_params.get('start_date')
        if start_date:
            qs = qs.filter(date__gte=start_date)

        end_date = self.request.query_params.get('end_date')
        if end_date:
            qs = qs.filter(date__lte=end_date)

        section_id = self.request.query_params.get('section') or self.request.query_params.get('section_id')
        if section_id:
            qs = qs.filter(student__class_section_id=section_id)

        class_id = self.request.query_params.get('class_id') or self.request.query_params.get('academic_class')
        if class_id:
            qs = qs.filter(student__class_section__academic_class_id=class_id)

        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param.upper())

        student_id = self.request.query_params.get('student_id') or self.request.query_params.get('student')
        if student_id:
            qs = qs.filter(student_id=student_id)

        # Role-based scoping
        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            allowed_ids = get_teacher_accessible_section_ids(user)
            return qs.filter(student__class_section_id__in=allowed_ids)

        if user.role == User.Role.STUDENT:
            return qs.filter(student__user=user)

        if user.role == User.Role.PARENT:
            return qs.filter(student__student_parents__parent__user=user).distinct()

        return qs.none()

    def perform_create(self, serializer):
        user = self.request.user
        student = serializer.validated_data['student']

        # Enforce Teacher authorization
        if user.role == User.Role.TEACHER:
            allowed_ids = get_teacher_accessible_section_ids(user)
            if not student.class_section or student.class_section_id not in allowed_ids:
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied("You are not authorized to mark attendance for this student's class.")

        marked_by = getattr(user, 'teacher_profile', None)
        instance = serializer.save(marked_by=marked_by)

        create_parent_attendance_notifications(instance)
        log_attendance_audit(
            user=user,
            action_tag='ATTENDANCE_MARKED',
            object_id=instance.id,
            description=f"Marked {instance.status} for {student.admission_number} on {instance.date}"
        )

    def perform_update(self, serializer):
        user = self.request.user
        old_status = serializer.instance.status
        instance = serializer.save()

        create_parent_attendance_notifications(instance)
        log_attendance_audit(
            user=user,
            action_tag='ATTENDANCE_CORRECTED',
            object_id=instance.id,
            description=f"Status changed from {old_status} to {instance.status} for {instance.student.admission_number} on {instance.date}"
        )

    @action(detail=False, methods=['post'], url_path='bulk-mark')
    def bulk_mark(self, request):
        """
        Submits attendance for an entire class section inside an atomic transaction.
        """
        serializer = BulkAttendanceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        section_id = serializer.validated_data['section_id']
        att_date = serializer.validated_data['date']
        records = serializer.validated_data['records']

        user = request.user
        # Verify teacher authorization
        if user.role == User.Role.TEACHER:
            allowed_ids = get_teacher_accessible_section_ids(user)
            if section_id not in allowed_ids:
                return Response(
                    {"detail": "You do not have permission to mark attendance for this class section."},
                    status=status.HTTP_403_FORBIDDEN
                )

        section = Section.objects.select_related('academic_class').get(id=section_id)
        valid_students = {s.id: s for s in Student.objects.filter(class_section=section)}

        # Validate that all student IDs belong to this section
        for r in records:
            if r['student_id'] not in valid_students:
                return Response(
                    {"detail": f"Student with ID {r['student_id']} does not belong to section {section}."},
                    status=status.HTTP_400_BAD_REQUEST
                )

        teacher_profile = getattr(user, 'teacher_profile', None)

        saved_records = []
        with transaction.atomic():
            for r in records:
                student = valid_students[r['student_id']]
                att_obj, created = Attendance.objects.update_or_create(
                    student=student,
                    date=att_date,
                    defaults={
                        'status': r['status'],
                        'remarks': r.get('remarks', ''),
                        'marked_by': teacher_profile,
                    }
                )
                saved_records.append(att_obj)
                create_parent_attendance_notifications(att_obj)

            log_attendance_audit(
                user=user,
                action_tag='ATTENDANCE_BULK_MARKED',
                object_id=section_id,
                description=f"Bulk marked attendance for {len(records)} students in {section} on {att_date}"
            )

        return Response({
            "detail": f"Successfully recorded attendance for {len(saved_records)} students.",
            "section": str(section),
            "date": str(att_date),
            "records_count": len(saved_records)
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='daily-summary')
    def daily_summary(self, request):
        """
        Aggregate attendance statistics for a specific day across school or section.
        """
        user = request.user
        req_date = request.query_params.get('date') or timezone.localdate()
        if isinstance(req_date, str):
            try:
                req_date = datetime.strptime(req_date, '%Y-%m-%d').date()
            except ValueError:
                req_date = timezone.localdate()

        section_id = request.query_params.get('section_id')
        class_id = request.query_params.get('class_id')

        # Base student queryset
        student_qs = Student.objects.filter(is_active=True)

        if user.role == User.Role.TEACHER:
            allowed_ids = get_teacher_accessible_section_ids(user)
            student_qs = student_qs.filter(class_section_id__in=allowed_ids)
        elif user.role == User.Role.STUDENT:
            student_qs = student_qs.filter(user=user)
        elif user.role == User.Role.PARENT:
            student_qs = student_qs.filter(student_parents__parent__user=user)

        if section_id:
            student_qs = student_qs.filter(class_section_id=section_id)
        elif class_id:
            student_qs = student_qs.filter(class_section__academic_class_id=class_id)

        total_enrolled = student_qs.count()

        # Attendances on that date for scoped students
        attendance_qs = Attendance.objects.filter(
            date=req_date,
            student__in=student_qs
        )

        counts = attendance_qs.aggregate(
            present=Count(Case(When(status=Attendance.Status.PRESENT, then=1), output_field=IntegerField())),
            absent=Count(Case(When(status=Attendance.Status.ABSENT, then=1), output_field=IntegerField())),
            late=Count(Case(When(status=Attendance.Status.LATE, then=1), output_field=IntegerField())),
            half_day=Count(Case(When(status=Attendance.Status.HALF_DAY, then=1), output_field=IntegerField())),
            leave=Count(Case(When(status=Attendance.Status.LEAVE, then=1), output_field=IntegerField())),
        )

        present = counts['present'] or 0
        absent = counts['absent'] or 0
        late = counts['late'] or 0
        half_day = counts['half_day'] or 0
        leave = counts['leave'] or 0
        marked = present + absent + late + half_day + leave
        unmarked = max(0, total_enrolled - marked)

        percentage = calculate_attendance_percentage(present, late, half_day, marked)

        # Section-wise breakdown
        sections_qs = Section.objects.select_related('academic_class', 'academic_class__class_teacher__user').all()
        if user.role == User.Role.TEACHER:
            allowed_ids = get_teacher_accessible_section_ids(user)
            sections_qs = sections_qs.filter(id__in=allowed_ids)
        elif section_id:
            sections_qs = sections_qs.filter(id=section_id)
        elif class_id:
            sections_qs = sections_qs.filter(academic_class_id=class_id)

        section_summaries = []
        for sec in sections_qs:
            sec_students = sec.students.filter(is_active=True).count()
            sec_marked = Attendance.objects.filter(date=req_date, student__class_section=sec).count()
            section_summaries.append({
                'section_id': sec.id,
                'class_name': sec.academic_class.name,
                'section_name': sec.name,
                'full_name': f"{sec.academic_class.name} - {sec.name}",
                'total_students': sec_students,
                'marked_students': sec_marked,
                'is_completed': sec_marked >= sec_students and sec_students > 0,
            })

        return Response({
            'date': str(req_date),
            'total_enrolled': total_enrolled,
            'present_count': present,
            'absent_count': absent,
            'late_count': late,
            'half_day_count': half_day,
            'leave_count': leave,
            'marked_count': marked,
            'unmarked_count': unmarked,
            'attendance_percentage': percentage,
            'section_summaries': section_summaries,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='student-summary')
    def student_summary(self, request):
        """
        Returns full attendance analytics for an individual student (or self / child).
        """
        user = request.user
        target_student_id = request.query_params.get('student_id')

        if user.role == User.Role.STUDENT:
            student = Student.objects.filter(user=user).first()
        elif user.role == User.Role.PARENT:
            if target_student_id:
                student = Student.objects.filter(
                    id=target_student_id,
                    student_parents__parent__user=user
                ).first()
            else:
                first_link = user.parent_profile.parent_students.first() if hasattr(user, 'parent_profile') else None
                student = first_link.student if first_link else None
        else:
            # Principal or Teacher
            if not target_student_id:
                return Response({"detail": "student_id parameter is required."}, status=status.HTTP_400_BAD_REQUEST)
            student = Student.objects.filter(id=target_student_id).first()
            if user.role == User.Role.TEACHER:
                allowed_ids = get_teacher_accessible_section_ids(user)
                if not student or student.class_section_id not in allowed_ids:
                    return Response({"detail": "Not authorized to view this student."}, status=status.HTTP_403_FORBIDDEN)

        if not student:
            return Response({"detail": "Student record not found."}, status=status.HTTP_404_NOT_FOUND)

        records = Attendance.objects.filter(student=student).order_by('-date')

        counts = records.aggregate(
            present=Count(Case(When(status=Attendance.Status.PRESENT, then=1), output_field=IntegerField())),
            absent=Count(Case(When(status=Attendance.Status.ABSENT, then=1), output_field=IntegerField())),
            late=Count(Case(When(status=Attendance.Status.LATE, then=1), output_field=IntegerField())),
            half_day=Count(Case(When(status=Attendance.Status.HALF_DAY, then=1), output_field=IntegerField())),
            leave=Count(Case(When(status=Attendance.Status.LEAVE, then=1), output_field=IntegerField())),
        )

        present = counts['present'] or 0
        absent = counts['absent'] or 0
        late = counts['late'] or 0
        half_day = counts['half_day'] or 0
        leave = counts['leave'] or 0
        total_days = present + absent + late + half_day + leave

        percentage = calculate_attendance_percentage(present, late, half_day, total_days)

        calendar_data = {}
        for r in records:
            calendar_data[r.date.strftime('%Y-%m-%d')] = {
                'status': r.status,
                'status_display': r.get_status_display(),
                'remarks': r.remarks or ''
            }

        recent_serialized = AttendanceSerializer(records[:15], many=True).data

        return Response({
            'student_id': student.id,
            'admission_number': student.admission_number,
            'student_name': student.user.get_full_name(),
            'class_section': str(student.class_section) if student.class_section else "N/A",
            'total_working_days': total_days,
            'present_days': present,
            'absent_days': absent,
            'late_days': late,
            'half_day_days': half_day,
            'leave_days': leave,
            'attendance_percentage': percentage,
            'calendar_data': calendar_data,
            'recent_records': recent_serialized,
        }, status=status.HTTP_200_OK)

    @action(detail=False, methods=['get'], url_path='export-csv', permission_classes=[IsPrincipal])
    def export_csv(self, request):
        """
        Export attendance records to CSV for Principal administrative records.
        """
        qs = self.filter_queryset(self.get_queryset())

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="school_attendance_export.csv"'

        writer = csv.writer(response)
        writer.writerow([
            'Attendance ID',
            'Date (DD-MM-YYYY)',
            'Admission No',
            'Student Name',
            'Class & Section',
            'Status',
            'Marked By',
            'Remarks'
        ])

        for att in qs:
            writer.writerow([
                att.id,
                att.date.strftime('%d-%m-%Y'),
                att.student.admission_number,
                att.student.user.get_full_name(),
                str(att.student.class_section) if att.student.class_section else 'N/A',
                att.get_status_display(),
                att.marked_by.user.get_full_name() if att.marked_by else 'Administration',
                att.remarks or ''
            ])

        return response
