import csv
from decimal import Decimal
from django.db.models import Sum, Count, Case, When, IntegerField, Q
from django.http import StreamingHttpResponse
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from academics.models import Class, Section, TeacherAssignment
from attendance.models import Attendance
from events.models import Event
from examinations.models import Exam, ExamSubject, Marks, GradeScale
from fees.models import FeeStructure, StudentInvoice
from homework.models import Homework, HomeworkSubmission
from notices.models import Notice
from parents.models import StudentParent
from students.models import Student
from teachers.models import Teacher
from timetable.models import TimetableEntry
from transport.models import Vehicle, TransportRoute, StudentTransport

from .models import AuditLog
from .serializers import AuditLogSerializer


class Echo:
    """Pseudo-buffer for StreamingHttpResponse CSV writer."""
    def write(self, value):
        return value


class StandardResultsPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = 'page_size'
    max_page_size = 100


class IsPrincipal(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'PRINCIPAL')


class IsAuthenticatedRole(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role in ('PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT')
        )


def _teacher_assigned_section_ids(user):
    return list(
        TeacherAssignment.objects.filter(teacher__user=user).values_list('section_id', flat=True).distinct()
    )


def _teacher_assigned_subject_ids(user):
    return list(
        TeacherAssignment.objects.filter(teacher__user=user).values_list('subject_id', flat=True).distinct()
    )


def _resolve_parent_child(user, student_id):
    links = StudentParent.objects.filter(parent__user=user).select_related('student__user', 'student__class_section__academic_class')
    if student_id:
        link = links.filter(student_id=student_id).first()
        if not link:
            return None, Response({'detail': 'You do not have access to this student record.'}, status=status.HTTP_403_FORBIDDEN)
        return link.student, None
    first = links.first()
    return (first.student if first else None), None


def _calc_attendance_stats(qs):
    counts = qs.aggregate(
        present=Count(Case(When(status=Attendance.Status.PRESENT, then=1), output_field=IntegerField())),
        late=Count(Case(When(status=Attendance.Status.LATE, then=1), output_field=IntegerField())),
        half_day=Count(Case(When(status=Attendance.Status.HALF_DAY, then=1), output_field=IntegerField())),
        absent=Count(Case(When(status=Attendance.Status.ABSENT, then=1), output_field=IntegerField())),
        leave=Count(Case(When(status=Attendance.Status.LEAVE, then=1), output_field=IntegerField())),
    )
    present = counts['present'] or 0
    late = counts['late'] or 0
    half_day = counts['half_day'] or 0
    absent = counts['absent'] or 0
    leave = counts['leave'] or 0
    total = present + late + half_day + absent + leave
    attended = present + late + half_day
    pct = round((attended / total) * 100, 1) if total > 0 else 0.0
    return {
        'total_records': total,
        'present': present,
        'late': late,
        'half_day': half_day,
        'absent': absent,
        'leave': leave,
        'attended': attended,
        'attendance_percentage': pct,
    }


def _compute_grade(percentage, scales):
    for gs in scales:
        if gs.min_percentage <= Decimal(str(percentage)) <= gs.max_percentage:
            return gs.grade, gs.is_passing
    return 'N/A', percentage >= 33.0


class ReportsViewSet(viewsets.ViewSet):
    permission_classes = [IsAuthenticatedRole]

    @action(detail=False, methods=['get'], url_path='student-summary')
    def student_summary(self, request):
        user = request.user
        if user.role not in ('PRINCIPAL', 'TEACHER'):
            return Response({'detail': 'Access restricted to Principal and Teachers.'}, status=status.HTTP_403_FORBIDDEN)

        qs = Student.objects.select_related('user', 'class_section__academic_class', 'academic_year').all()
        if user.role == 'TEACHER':
            sec_ids = _teacher_assigned_section_ids(user)
            qs = qs.filter(class_section_id__in=sec_ids)

        params = request.query_params
        if params.get('academic_year'):
            qs = qs.filter(academic_year_id=params['academic_year'])
        if params.get('class_id'):
            qs = qs.filter(class_section__academic_class_id=params['class_id'])
        if params.get('section_id'):
            qs = qs.filter(class_section_id=params['section_id'])
        if params.get('status'):
            qs = qs.filter(status=params['status'])
        if params.get('search'):
            s = params['search'].strip()
            qs = qs.filter(
                Q(admission_number__icontains=s) |
                Q(user__first_name__icontains=s) |
                Q(user__last_name__icontains=s) |
                Q(user__username__icontains=s)
            )

        total_students = qs.count()
        active_students = qs.filter(status=Student.Status.ACTIVE).count()
        inactive_students = qs.exclude(status=Student.Status.ACTIVE).count()

        class_wise = list(
            qs.values('class_section__academic_class__id', 'class_section__academic_class__name')
            .annotate(total=Count('id'), active=Count('id', filter=Q(status=Student.Status.ACTIVE)))
            .order_by('class_section__academic_class__name')
        )
        section_wise = list(
            qs.values(
                'class_section__id',
                'class_section__name',
                'class_section__academic_class__name'
            )
            .annotate(total=Count('id'), active=Count('id', filter=Q(status=Student.Status.ACTIVE)))
            .order_by('class_section__academic_class__name', 'class_section__name')
        )

        paginator = StandardResultsPagination()
        page = paginator.paginate_queryset(qs.order_by('admission_number'), request)
        students_data = [
            {
                'id': st.id,
                'admission_number': st.admission_number,
                'full_name': st.user.get_full_name() or st.user.username,
                'class_name': st.class_section.academic_class.name if st.class_section else 'Unassigned',
                'section_name': st.class_section.name if st.class_section else 'Unassigned',
                'gender': st.gender,
                'admission_date': st.admission_date.strftime('%d-%m-%Y') if st.admission_date else None,
                'status': st.status,
            }
            for st in page
        ]

        return Response({
            'total_students': total_students,
            'active_students': active_students,
            'inactive_students': inactive_students,
            'class_wise': class_wise,
            'section_wise': section_wise,
            'count': paginator.page.paginator.count,
            'results': students_data,
        })

    @action(detail=False, methods=['get'], url_path='attendance-summary')
    def attendance_summary(self, request):
        user = request.user
        qs = Attendance.objects.select_related('student__user', 'student__class_section__academic_class').all()

        if user.role == 'TEACHER':
            sec_ids = _teacher_assigned_section_ids(user)
            qs = qs.filter(student__class_section_id__in=sec_ids)
        elif user.role == 'STUDENT':
            student = getattr(user, 'student_profile', None)
            if not student:
                return Response({'overall': _calc_attendance_stats(Attendance.objects.none()), 'class_wise': [], 'date_wise': [], 'results': []})
            qs = qs.filter(student=student)
        elif user.role == 'PARENT':
            student, err = _resolve_parent_child(user, request.query_params.get('student_id'))
            if err:
                return err
            if not student:
                return Response({'overall': _calc_attendance_stats(Attendance.objects.none()), 'class_wise': [], 'date_wise': [], 'results': []})
            qs = qs.filter(student=student)

        params = request.query_params
        if params.get('academic_year'):
            qs = qs.filter(student__academic_year_id=params['academic_year'])
        if params.get('start_date'):
            qs = qs.filter(date__gte=params['start_date'])
        if params.get('end_date'):
            qs = qs.filter(date__lte=params['end_date'])
        if params.get('class_id') and user.role in ('PRINCIPAL', 'TEACHER'):
            qs = qs.filter(student__class_section__academic_class_id=params['class_id'])
        if params.get('section_id') and user.role in ('PRINCIPAL', 'TEACHER'):
            qs = qs.filter(student__class_section_id=params['section_id'])
        if params.get('status'):
            qs = qs.filter(status=params['status'])

        overall = _calc_attendance_stats(qs)

        class_rows = (
            qs.values('student__class_section__academic_class__id', 'student__class_section__academic_class__name')
            .annotate(
                total=Count('id'),
                present=Count(Case(When(status=Attendance.Status.PRESENT, then=1), output_field=IntegerField())),
                late=Count(Case(When(status=Attendance.Status.LATE, then=1), output_field=IntegerField())),
                half_day=Count(Case(When(status=Attendance.Status.HALF_DAY, then=1), output_field=IntegerField())),
                absent=Count(Case(When(status=Attendance.Status.ABSENT, then=1), output_field=IntegerField())),
                leave=Count(Case(When(status=Attendance.Status.LEAVE, then=1), output_field=IntegerField())),
            )
            .order_by('student__class_section__academic_class__name')
        )
        class_wise = []
        for row in class_rows:
            tot = row['total'] or 0
            att = (row['present'] or 0) + (row['late'] or 0) + (row['half_day'] or 0)
            row['attendance_percentage'] = round((att / tot) * 100, 1) if tot > 0 else 0.0
            class_wise.append(row)

        date_rows = (
            qs.values('date')
            .annotate(
                total=Count('id'),
                present=Count(Case(When(status=Attendance.Status.PRESENT, then=1), output_field=IntegerField())),
                late=Count(Case(When(status=Attendance.Status.LATE, then=1), output_field=IntegerField())),
                half_day=Count(Case(When(status=Attendance.Status.HALF_DAY, then=1), output_field=IntegerField())),
                absent=Count(Case(When(status=Attendance.Status.ABSENT, then=1), output_field=IntegerField())),
                leave=Count(Case(When(status=Attendance.Status.LEAVE, then=1), output_field=IntegerField())),
            )
            .order_by('-date')[:30]
        )
        date_wise = []
        for row in date_rows:
            tot = row['total'] or 0
            att = (row['present'] or 0) + (row['late'] or 0) + (row['half_day'] or 0)
            date_wise.append({
                'date': row['date'].strftime('%d-%m-%Y'),
                'iso_date': row['date'].isoformat(),
                'total': tot,
                'present': row['present'],
                'late': row['late'],
                'half_day': row['half_day'],
                'absent': row['absent'],
                'leave': row['leave'],
                'attendance_percentage': round((att / tot) * 100, 1) if tot > 0 else 0.0,
            })

        student_rows = (
            qs.values(
                'student__id',
                'student__admission_number',
                'student__user__first_name',
                'student__user__last_name',
                'student__user__username',
                'student__class_section__academic_class__name',
                'student__class_section__name',
            )
            .annotate(
                total=Count('id'),
                present=Count(Case(When(status=Attendance.Status.PRESENT, then=1), output_field=IntegerField())),
                late=Count(Case(When(status=Attendance.Status.LATE, then=1), output_field=IntegerField())),
                half_day=Count(Case(When(status=Attendance.Status.HALF_DAY, then=1), output_field=IntegerField())),
                absent=Count(Case(When(status=Attendance.Status.ABSENT, then=1), output_field=IntegerField())),
                leave=Count(Case(When(status=Attendance.Status.LEAVE, then=1), output_field=IntegerField())),
            )
            .order_by('student__admission_number')
        )
        paginator = StandardResultsPagination()
        page = paginator.paginate_queryset(list(student_rows), request)
        student_wise = []
        for row in page:
            tot = row['total'] or 0
            att = (row['present'] or 0) + (row['late'] or 0) + (row['half_day'] or 0)
            full_name = f"{row['student__user__first_name']} {row['student__user__last_name']}".strip() or row['student__user__username']
            student_wise.append({
                'student_id': row['student__id'],
                'admission_number': row['student__admission_number'],
                'full_name': full_name,
                'class_section': f"{row['student__class_section__academic_class__name'] or ''} - {row['student__class_section__name'] or ''}".strip(' -'),
                'total': tot,
                'present': row['present'],
                'late': row['late'],
                'half_day': row['half_day'],
                'absent': row['absent'],
                'leave': row['leave'],
                'attendance_percentage': round((att / tot) * 100, 1) if tot > 0 else 0.0,
            })

        return Response({
            'overall': overall,
            'class_wise': class_wise,
            'date_wise': date_wise,
            'count': paginator.page.paginator.count,
            'results': student_wise,
        })

    @action(detail=False, methods=['get'], url_path='fee-summary')
    def fee_summary(self, request):
        user = request.user
        if user.role == 'TEACHER':
            return Response({'detail': 'Teachers are not authorized to view school financial reports.'}, status=status.HTTP_403_FORBIDDEN)

        invoices = StudentInvoice.objects.exclude(status=StudentInvoice.Status.CANCELLED).select_related(
            'fee_structure__academic_class', 'fee_structure__academic_year', 'student'
        )
        if user.role == 'STUDENT':
            student = getattr(user, 'student_profile', None)
            if not student:
                return Response({'total_invoiced': '0.00', 'total_collected': '0.00', 'total_outstanding': '0.00', 'collection_percentage': 0.0, 'status_counts': {}, 'class_wise': [], 'category_wise': []})
            invoices = invoices.filter(student=student)
        elif user.role == 'PARENT':
            student, err = _resolve_parent_child(user, request.query_params.get('student_id'))
            if err:
                return err
            if not student:
                return Response({'total_invoiced': '0.00', 'total_collected': '0.00', 'total_outstanding': '0.00', 'collection_percentage': 0.0, 'status_counts': {}, 'class_wise': [], 'category_wise': []})
            invoices = invoices.filter(student=student)

        params = request.query_params
        if params.get('academic_year'):
            invoices = invoices.filter(fee_structure__academic_year_id=params['academic_year'])
        if params.get('class_id') and user.role == 'PRINCIPAL':
            invoices = invoices.filter(fee_structure__academic_class_id=params['class_id'])
        if params.get('category'):
            invoices = invoices.filter(fee_structure__category=params['category'])
        if params.get('start_date'):
            invoices = invoices.filter(created_at__date__gte=params['start_date'])
        if params.get('end_date'):
            invoices = invoices.filter(created_at__date__lte=params['end_date'])

        totals = invoices.aggregate(
            total_invoiced=Sum('total_amount'),
            total_discount=Sum('discount'),
            total_late_fee=Sum('late_fee'),
            total_collected=Sum('paid_amount'),
            total_outstanding=Sum('balance_amount'),
        )
        invoiced = (totals['total_invoiced'] or Decimal('0.00')) + (totals['total_late_fee'] or Decimal('0.00')) - (totals['total_discount'] or Decimal('0.00'))
        collected = totals['total_collected'] or Decimal('0.00')
        outstanding = totals['total_outstanding'] or Decimal('0.00')
        collection_pct = round(float((collected / invoiced) * 100), 1) if invoiced > 0 else 0.0

        status_counts = {
            'paid': invoices.filter(status=StudentInvoice.Status.PAID).count(),
            'partial': invoices.filter(status=StudentInvoice.Status.PARTIAL).count(),
            'unpaid': invoices.filter(status=StudentInvoice.Status.UNPAID).count(),
            'overdue': invoices.filter(status=StudentInvoice.Status.OVERDUE).count(),
        }

        class_wise = list(
            invoices.values('fee_structure__academic_class__id', 'fee_structure__academic_class__name')
            .annotate(
                invoiced=Sum('total_amount'),
                collected=Sum('paid_amount'),
                outstanding=Sum('balance_amount'),
                count=Count('id'),
            )
            .order_by('fee_structure__academic_class__name')
        )
        for row in class_wise:
            row['invoiced'] = str(row['invoiced'] or Decimal('0.00'))
            row['collected'] = str(row['collected'] or Decimal('0.00'))
            row['outstanding'] = str(row['outstanding'] or Decimal('0.00'))

        category_wise = list(
            invoices.values('fee_structure__category')
            .annotate(
                invoiced=Sum('total_amount'),
                collected=Sum('paid_amount'),
                outstanding=Sum('balance_amount'),
                count=Count('id'),
            )
            .order_by('fee_structure__category')
        )
        for row in category_wise:
            row['invoiced'] = str(row['invoiced'] or Decimal('0.00'))
            row['collected'] = str(row['collected'] or Decimal('0.00'))
            row['outstanding'] = str(row['outstanding'] or Decimal('0.00'))

        return Response({
            'total_invoiced': str(invoiced),
            'total_collected': str(collected),
            'total_outstanding': str(outstanding),
            'collection_percentage': collection_pct,
            'status_counts': status_counts,
            'class_wise': class_wise,
            'category_wise': category_wise,
        })

    @action(detail=False, methods=['get'], url_path='examination-summary')
    def examination_summary(self, request):
        user = request.user
        marks_qs = Marks.objects.select_related(
            'exam_subject__exam__academic_year',
            'exam_subject__subject',
            'exam_subject__section__academic_class',
            'student__class_section__academic_class',
        ).all()

        if user.role == 'TEACHER':
            sec_ids = _teacher_assigned_section_ids(user)
            subj_ids = _teacher_assigned_subject_ids(user)
            marks_qs = marks_qs.filter(
                exam_subject__section_id__in=sec_ids,
                exam_subject__subject_id__in=subj_ids,
            )
        elif user.role == 'STUDENT':
            student = getattr(user, 'student_profile', None)
            if not student:
                return Response({'total_records': 0, 'passed_count': 0, 'failed_count': 0, 'pass_percentage': 0.0, 'exam_wise': [], 'class_wise': [], 'subject_wise': [], 'grade_distribution': []})
            marks_qs = marks_qs.filter(student=student, is_published=True)
        elif user.role == 'PARENT':
            student, err = _resolve_parent_child(user, request.query_params.get('student_id'))
            if err:
                return err
            if not student:
                return Response({'total_records': 0, 'passed_count': 0, 'failed_count': 0, 'pass_percentage': 0.0, 'exam_wise': [], 'class_wise': [], 'subject_wise': [], 'grade_distribution': []})
            marks_qs = marks_qs.filter(student=student, is_published=True)

        params = request.query_params
        if params.get('academic_year'):
            marks_qs = marks_qs.filter(exam_subject__exam__academic_year_id=params['academic_year'])
        if params.get('exam_id'):
            marks_qs = marks_qs.filter(exam_subject__exam_id=params['exam_id'])
        if params.get('class_id') and user.role in ('PRINCIPAL', 'TEACHER'):
            marks_qs = marks_qs.filter(student__class_section__academic_class_id=params['class_id'])
        if params.get('section_id') and user.role in ('PRINCIPAL', 'TEACHER'):
            marks_qs = marks_qs.filter(student__class_section_id=params['section_id'])
        if params.get('subject_id'):
            marks_qs = marks_qs.filter(exam_subject__subject_id=params['subject_id'])

        scales = list(GradeScale.objects.filter(is_active=True).order_by('-min_percentage'))
        total_records = 0
        passed_count = 0
        failed_count = 0
        grade_counts = {}
        exam_acc = {}
        class_acc = {}
        subject_acc = {}

        for m in marks_qs:
            if m.attendance_status == Marks.AttendanceStatus.EXEMPT:
                continue
            max_m = m.exam_subject.maximum_marks or Decimal('0')
            if max_m <= 0:
                continue
            obtained = m.marks_obtained if (m.attendance_status == Marks.AttendanceStatus.PRESENT and m.marks_obtained is not None) else Decimal('0.00')
            pct = float((obtained / max_m) * Decimal('100'))
            grade, is_passing = _compute_grade(pct, scales)
            if m.attendance_status == Marks.AttendanceStatus.ABSENT:
                is_passing = False
            elif obtained < m.exam_subject.passing_marks:
                is_passing = False

            total_records += 1
            if is_passing:
                passed_count += 1
            else:
                failed_count += 1
            grade_counts[grade] = grade_counts.get(grade, 0) + 1

            ex_id = m.exam_subject.exam_id
            if ex_id not in exam_acc:
                exam_acc[ex_id] = {
                    'exam_id': ex_id,
                    'exam_name': m.exam_subject.exam.name,
                    'total': 0, 'passed': 0, 'pct_sum': 0.0, 'published_count': 0
                }
            exam_acc[ex_id]['total'] += 1
            exam_acc[ex_id]['pct_sum'] += pct
            if is_passing:
                exam_acc[ex_id]['passed'] += 1
            if m.is_published:
                exam_acc[ex_id]['published_count'] += 1

            cls_name = m.student.class_section.academic_class.name if m.student.class_section else 'Unassigned'
            if cls_name not in class_acc:
                class_acc[cls_name] = {'class_name': cls_name, 'total': 0, 'passed': 0, 'pct_sum': 0.0}
            class_acc[cls_name]['total'] += 1
            class_acc[cls_name]['pct_sum'] += pct
            if is_passing:
                class_acc[cls_name]['passed'] += 1

            subj_name = m.exam_subject.subject.name
            if subj_name not in subject_acc:
                subject_acc[subj_name] = {'subject_name': subj_name, 'total': 0, 'marks_sum': 0.0, 'max_sum': 0.0, 'passed': 0}
            subject_acc[subj_name]['total'] += 1
            subject_acc[subj_name]['marks_sum'] += float(obtained)
            subject_acc[subj_name]['max_sum'] += float(max_m)
            if is_passing:
                subject_acc[subj_name]['passed'] += 1

        exam_wise = [
            {
                'exam_id': v['exam_id'],
                'exam_name': v['exam_name'],
                'total_entries': v['total'],
                'passed': v['passed'],
                'failed': v['total'] - v['passed'],
                'pass_percentage': round((v['passed'] / v['total']) * 100, 1) if v['total'] > 0 else 0.0,
                'average_percentage': round(v['pct_sum'] / v['total'], 1) if v['total'] > 0 else 0.0,
                'published_entries': v['published_count'],
            }
            for v in exam_acc.values()
        ]
        class_wise = [
            {
                'class_name': v['class_name'],
                'total_entries': v['total'],
                'passed': v['passed'],
                'pass_percentage': round((v['passed'] / v['total']) * 100, 1) if v['total'] > 0 else 0.0,
                'average_percentage': round(v['pct_sum'] / v['total'], 1) if v['total'] > 0 else 0.0,
            }
            for v in sorted(class_acc.values(), key=lambda x: x['class_name'])
        ]
        subject_wise = [
            {
                'subject_name': v['subject_name'],
                'total_entries': v['total'],
                'average_marks': round(v['marks_sum'] / v['total'], 2) if v['total'] > 0 else 0.0,
                'average_percentage': round((v['marks_sum'] / v['max_sum']) * 100, 1) if v['max_sum'] > 0 else 0.0,
                'pass_percentage': round((v['passed'] / v['total']) * 100, 1) if v['total'] > 0 else 0.0,
            }
            for v in sorted(subject_acc.values(), key=lambda x: x['subject_name'])
        ]
        grade_distribution = [{'grade': k, 'count': v} for k, v in sorted(grade_counts.items())]

        return Response({
            'total_records': total_records,
            'passed_count': passed_count,
            'failed_count': failed_count,
            'pass_percentage': round((passed_count / total_records) * 100, 1) if total_records > 0 else 0.0,
            'exam_wise': exam_wise,
            'class_wise': class_wise,
            'subject_wise': subject_wise,
            'grade_distribution': grade_distribution,
        })

    @action(detail=False, methods=['get'], url_path='homework-summary')
    def homework_summary(self, request):
        user = request.user
        hw_qs = Homework.objects.select_related('section__academic_class', 'subject', 'teacher__user').all()
        sub_qs = HomeworkSubmission.objects.select_related('homework__section__academic_class', 'student').all()

        if user.role == 'TEACHER':
            sec_ids = _teacher_assigned_section_ids(user)
            hw_qs = hw_qs.filter(Q(teacher__user=user) | Q(section_id__in=sec_ids)).distinct()
            sub_qs = sub_qs.filter(homework__in=hw_qs)
        elif user.role == 'STUDENT':
            student = getattr(user, 'student_profile', None)
            if not student or not student.class_section_id:
                return Response({'total_homework_assigned': 0, 'submission_count': 0, 'pending_submissions': 0, 'late_submissions': 0, 'reviewed_submissions': 0, 'class_wise': []})
            hw_qs = hw_qs.filter(section_id=student.class_section_id, is_published=True)
            sub_qs = sub_qs.filter(student=student)
        elif user.role == 'PARENT':
            student, err = _resolve_parent_child(user, request.query_params.get('student_id'))
            if err:
                return err
            if not student or not student.class_section_id:
                return Response({'total_homework_assigned': 0, 'submission_count': 0, 'pending_submissions': 0, 'late_submissions': 0, 'reviewed_submissions': 0, 'class_wise': []})
            hw_qs = hw_qs.filter(section_id=student.class_section_id, is_published=True)
            sub_qs = sub_qs.filter(student=student)

        params = request.query_params
        if params.get('academic_year'):
            hw_qs = hw_qs.filter(section__academic_class__academic_year_id=params['academic_year'])
            sub_qs = sub_qs.filter(homework__section__academic_class__academic_year_id=params['academic_year'])
        if params.get('class_id') and user.role in ('PRINCIPAL', 'TEACHER'):
            hw_qs = hw_qs.filter(section__academic_class_id=params['class_id'])
            sub_qs = sub_qs.filter(homework__section__academic_class_id=params['class_id'])
        if params.get('section_id') and user.role in ('PRINCIPAL', 'TEACHER'):
            hw_qs = hw_qs.filter(section_id=params['section_id'])
            sub_qs = sub_qs.filter(homework__section_id=params['section_id'])
        if params.get('subject_id'):
            hw_qs = hw_qs.filter(subject_id=params['subject_id'])
            sub_qs = sub_qs.filter(homework__subject_id=params['subject_id'])
        if params.get('start_date'):
            hw_qs = hw_qs.filter(assigned_date__gte=params['start_date'])
            sub_qs = sub_qs.filter(homework__assigned_date__gte=params['start_date'])
        if params.get('end_date'):
            hw_qs = hw_qs.filter(due_date__lte=params['end_date'])
            sub_qs = sub_qs.filter(homework__due_date__lte=params['end_date'])

        total_hw = hw_qs.count()
        sub_counts = sub_qs.aggregate(
            total_subs=Count('id'),
            submitted=Count(Case(When(status=HomeworkSubmission.Status.SUBMITTED, then=1), output_field=IntegerField())),
            late=Count(Case(When(status=HomeworkSubmission.Status.LATE, then=1), output_field=IntegerField())),
            reviewed=Count(Case(When(status=HomeworkSubmission.Status.REVIEWED, then=1), output_field=IntegerField())),
            pending=Count(Case(When(status=HomeworkSubmission.Status.PENDING, then=1), output_field=IntegerField())),
        )

        # Compute expected submissions vs actual for class-wise completion
        class_wise = []
        if user.role in ('PRINCIPAL', 'TEACHER'):
            hw_by_class = (
                hw_qs.values('section__academic_class__id', 'section__academic_class__name')
                .annotate(homework_count=Count('id'))
                .order_by('section__academic_class__name')
            )
            for row in hw_by_class:
                cid = row['section__academic_class__id']
                cls_subs = sub_qs.filter(homework__section__academic_class_id=cid).exclude(status=HomeworkSubmission.Status.PENDING).count()
                cls_reviewed = sub_qs.filter(homework__section__academic_class_id=cid, status=HomeworkSubmission.Status.REVIEWED).count()
                class_wise.append({
                    'class_id': cid,
                    'class_name': row['section__academic_class__name'],
                    'homework_count': row['homework_count'],
                    'submissions_received': cls_subs,
                    'reviewed_count': cls_reviewed,
                })

        return Response({
            'total_homework_assigned': total_hw,
            'submission_count': sub_counts['total_subs'] or 0,
            'submitted_submissions': sub_counts['submitted'] or 0,
            'pending_submissions': sub_counts['pending'] or 0,
            'late_submissions': sub_counts['late'] or 0,
            'reviewed_submissions': sub_counts['reviewed'] or 0,
            'class_wise': class_wise,
        })

    @action(detail=False, methods=['get'], url_path='transport-summary')
    def transport_summary(self, request):
        if request.user.role != 'PRINCIPAL':
            return Response({'detail': 'Only Principal can access school transport analytics.'}, status=status.HTTP_403_FORBIDDEN)

        params = request.query_params
        active_vehicles = Vehicle.objects.filter(is_active=True).count()
        routes_qs = TransportRoute.objects.select_related('vehicle').all()
        if params.get('route_id'):
            routes_qs = routes_qs.filter(id=params['route_id'])

        active_routes = routes_qs.filter(status='ACTIVE').count()
        alloc_qs = StudentTransport.objects.filter(status='ACTIVE')
        if params.get('academic_year'):
            alloc_qs = alloc_qs.filter(academic_year_id=params['academic_year'])
        if params.get('route_id'):
            alloc_qs = alloc_qs.filter(route_id=params['route_id'])

        total_students = alloc_qs.count()

        route_stats = []
        for r in routes_qs:
            r_allocs = alloc_qs.filter(route=r)
            occ = r_allocs.count()
            cap = r.vehicle.capacity if r.vehicle else 0
            util = round((occ / cap) * 100, 1) if cap > 0 else 0.0
            route_stats.append({
                'route_id': r.id,
                'route_name': r.route_name,
                'vehicle': r.vehicle.registration_number if r.vehicle else 'Unassigned',
                'capacity': cap,
                'occupied': occ,
                'utilization_percentage': util,
            })

        # Transport fee summary from FeeStructure(category='TRANSPORT')
        t_invoices = StudentInvoice.objects.filter(
            fee_structure__category=FeeStructure.Category.TRANSPORT
        ).exclude(status=StudentInvoice.Status.CANCELLED)
        if params.get('academic_year'):
            t_invoices = t_invoices.filter(fee_structure__academic_year_id=params['academic_year'])
        t_totals = t_invoices.aggregate(
            invoiced=Sum('total_amount'),
            collected=Sum('paid_amount'),
            outstanding=Sum('balance_amount'),
        )

        return Response({
            'active_vehicles': active_vehicles,
            'active_routes': active_routes,
            'total_students_using_transport': total_students,
            'route_stats': route_stats,
            'transport_fee_summary': {
                'invoiced': str(t_totals['invoiced'] or Decimal('0.00')),
                'collected': str(t_totals['collected'] or Decimal('0.00')),
                'outstanding': str(t_totals['outstanding'] or Decimal('0.00')),
            }
        })

    @action(detail=False, methods=['get'], url_path='export-csv')
    def export_csv(self, request):
        user = request.user
        if user.role in ('STUDENT', 'PARENT'):
            return Response({'detail': 'Students and Parents cannot export institutional CSV reports.'}, status=status.HTTP_403_FORBIDDEN)

        report_type = (request.query_params.get('report_type') or 'students').lower()
        if user.role == 'TEACHER' and report_type in ('fees', 'transport'):
            return Response({'detail': 'Teachers cannot export school financial or transport reports.'}, status=status.HTTP_403_FORBIDDEN)

        valid_types = {'students', 'attendance', 'fees', 'examinations', 'homework', 'transport'}
        if report_type not in valid_types:
            return Response({'detail': f"Invalid report_type. Choose from: {', '.join(sorted(valid_types))}."}, status=status.HTTP_400_BAD_REQUEST)

        params = request.query_params
        pseudo_buffer = Echo()
        writer = csv.writer(pseudo_buffer)

        def row_generator():
            if report_type == 'students':
                yield writer.writerow(['Admission No', 'Full Name', 'Class', 'Section', 'Gender', 'Admission Date', 'Status'])
                qs = Student.objects.select_related('user', 'class_section__academic_class').order_by('admission_number')
                if user.role == 'TEACHER':
                    qs = qs.filter(class_section_id__in=_teacher_assigned_section_ids(user))
                if params.get('academic_year'):
                    qs = qs.filter(academic_year_id=params['academic_year'])
                if params.get('class_id'):
                    qs = qs.filter(class_section__academic_class_id=params['class_id'])
                if params.get('section_id'):
                    qs = qs.filter(class_section_id=params['section_id'])
                if params.get('status'):
                    qs = qs.filter(status=params['status'])
                for st in qs.iterator(chunk_size=500):
                    yield writer.writerow([
                        st.admission_number,
                        st.user.get_full_name() or st.user.username,
                        st.class_section.academic_class.name if st.class_section else 'N/A',
                        st.class_section.name if st.class_section else 'N/A',
                        st.gender,
                        st.admission_date.strftime('%d-%m-%Y') if st.admission_date else '',
                        st.status,
                    ])

            elif report_type == 'attendance':
                yield writer.writerow(['Date', 'Admission No', 'Student Name', 'Class & Section', 'Status', 'Remarks'])
                qs = Attendance.objects.select_related('student__user', 'student__class_section__academic_class').order_by('-date')
                if user.role == 'TEACHER':
                    qs = qs.filter(student__class_section_id__in=_teacher_assigned_section_ids(user))
                if params.get('start_date'):
                    qs = qs.filter(date__gte=params['start_date'])
                if params.get('end_date'):
                    qs = qs.filter(date__lte=params['end_date'])
                if params.get('class_id'):
                    qs = qs.filter(student__class_section__academic_class_id=params['class_id'])
                if params.get('section_id'):
                    qs = qs.filter(student__class_section_id=params['section_id'])
                if params.get('status'):
                    qs = qs.filter(status=params['status'])
                for att in qs.iterator(chunk_size=500):
                    yield writer.writerow([
                        att.date.strftime('%d-%m-%Y'),
                        att.student.admission_number,
                        att.student.user.get_full_name() or att.student.user.username,
                        str(att.student.class_section) if att.student.class_section else 'N/A',
                        att.status,
                        att.remarks or '',
                    ])

            elif report_type == 'fees':
                yield writer.writerow(['Invoice No', 'Admission No', 'Student Name', 'Category', 'Fee Name', 'Net Payable (INR)', 'Paid (INR)', 'Balance (INR)', 'Status'])
                qs = StudentInvoice.objects.select_related('student__user', 'fee_structure').exclude(status=StudentInvoice.Status.CANCELLED).order_by('-created_at')
                if params.get('academic_year'):
                    qs = qs.filter(fee_structure__academic_year_id=params['academic_year'])
                if params.get('class_id'):
                    qs = qs.filter(fee_structure__academic_class_id=params['class_id'])
                if params.get('category'):
                    qs = qs.filter(fee_structure__category=params['category'])
                for inv in qs.iterator(chunk_size=500):
                    yield writer.writerow([
                        inv.invoice_number,
                        inv.student.admission_number,
                        inv.student.user.get_full_name() or inv.student.user.username,
                        inv.fee_structure.category,
                        inv.fee_structure.fee_name,
                        inv.net_payable,
                        inv.paid_amount,
                        inv.balance_amount,
                        inv.status,
                    ])

            elif report_type == 'examinations':
                yield writer.writerow(['Exam', 'Subject', 'Admission No', 'Student Name', 'Marks Obtained', 'Max Marks', 'Attendance', 'Published'])
                qs = Marks.objects.select_related('exam_subject__exam', 'exam_subject__subject', 'student__user').order_by('exam_subject__exam_id')
                if user.role == 'TEACHER':
                    qs = qs.filter(
                        exam_subject__section_id__in=_teacher_assigned_section_ids(user),
                        exam_subject__subject_id__in=_teacher_assigned_subject_ids(user),
                    )
                if params.get('exam_id'):
                    qs = qs.filter(exam_subject__exam_id=params['exam_id'])
                if params.get('class_id'):
                    qs = qs.filter(student__class_section__academic_class_id=params['class_id'])
                for m in qs.iterator(chunk_size=500):
                    yield writer.writerow([
                        m.exam_subject.exam.name,
                        m.exam_subject.subject.name,
                        m.student.admission_number,
                        m.student.user.get_full_name() or m.student.user.username,
                        m.marks_obtained if m.marks_obtained is not None else '',
                        m.exam_subject.maximum_marks,
                        m.attendance_status,
                        'Yes' if m.is_published else 'No',
                    ])

            elif report_type == 'homework':
                yield writer.writerow(['Title', 'Subject', 'Section', 'Assigned Date', 'Due Date', 'Max Marks', 'Published'])
                qs = Homework.objects.select_related('subject', 'section__academic_class').order_by('-due_date')
                if user.role == 'TEACHER':
                    qs = qs.filter(Q(teacher__user=user) | Q(section_id__in=_teacher_assigned_section_ids(user))).distinct()
                if params.get('class_id'):
                    qs = qs.filter(section__academic_class_id=params['class_id'])
                for hw in qs.iterator(chunk_size=500):
                    yield writer.writerow([
                        hw.title,
                        hw.subject.name,
                        str(hw.section),
                        hw.assigned_date.strftime('%d-%m-%Y'),
                        hw.due_date.strftime('%d-%m-%Y'),
                        hw.max_marks,
                        'Yes' if hw.is_published else 'No',
                    ])

            elif report_type == 'transport':
                yield writer.writerow(['Admission No', 'Student Name', 'Class & Section', 'Route', 'Vehicle', 'Stop', 'Fee (INR)', 'Status'])
                qs = StudentTransport.objects.filter(status='ACTIVE').select_related('student__user', 'student__class_section', 'route__vehicle', 'stop')
                if params.get('route_id'):
                    qs = qs.filter(route_id=params['route_id'])
                for a in qs.iterator(chunk_size=500):
                    yield writer.writerow([
                        a.student.admission_number,
                        a.student.user.get_full_name() or a.student.user.username,
                        str(a.student.class_section) if a.student.class_section else 'N/A',
                        a.route.route_name,
                        a.route.vehicle.registration_number if a.route.vehicle else 'N/A',
                        a.stop.stop_name,
                        a.transport_fee,
                        a.status,
                    ])

        response = StreamingHttpResponse(row_generator(), content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="{report_type}_report.csv"'
        return response


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Strictly read-only Audit Log endpoint for Principal review.
    """
    serializer_class = AuditLogSerializer
    permission_classes = [IsPrincipal]
    pagination_class = StandardResultsPagination

    def get_queryset(self):
        qs = AuditLog.objects.select_related('actor').all()
        params = self.request.query_params
        if params.get('search'):
            s = params['search'].strip()
            qs = qs.filter(Q(action__icontains=s) | Q(description__icontains=s) | Q(model_name__icontains=s))
        if params.get('actor'):
            qs = qs.filter(actor_id=params['actor'])
        if params.get('module'):
            qs = qs.filter(model_name__iexact=params['module'].strip())
        if params.get('start_date'):
            qs = qs.filter(timestamp__date__gte=params['start_date'])
        if params.get('end_date'):
            qs = qs.filter(timestamp__date__lte=params['end_date'])
        return qs.order_by('-timestamp')


class DashboardSummaryViewSet(viewsets.ViewSet):
    permission_classes = [IsAuthenticatedRole]

    @action(detail=False, methods=['get'])
    def principal(self, request):
        if request.user.role != 'PRINCIPAL':
            return Response({'detail': 'Access restricted to Principal.'}, status=status.HTTP_403_FORBIDDEN)

        today = timezone.localdate()
        now = timezone.now()
        total_students = Student.objects.filter(status=Student.Status.ACTIVE).count()
        total_teachers = Teacher.objects.filter(user__is_active=True).count()
        total_classes = Class.objects.count()
        total_sections = Section.objects.count()

        today_att_qs = Attendance.objects.filter(date=today)
        today_att = _calc_attendance_stats(today_att_qs)

        # Last 5 distinct attendance dates
        recent_dates = list(Attendance.objects.values_list('date', flat=True).distinct().order_by('-date')[:5])
        attendance_weekly = []
        for d in reversed(recent_dates):
            d_stats = _calc_attendance_stats(Attendance.objects.filter(date=d))
            attendance_weekly.append({
                'day': d.strftime('%d-%m'),
                'percentage': d_stats['attendance_percentage'],
            })

        invoices = StudentInvoice.objects.exclude(status=StudentInvoice.Status.CANCELLED)
        fee_totals = invoices.aggregate(
            invoiced=Sum('total_amount'),
            discount=Sum('discount'),
            late_fee=Sum('late_fee'),
            collected=Sum('paid_amount'),
            outstanding=Sum('balance_amount'),
        )
        invoiced = (fee_totals['invoiced'] or Decimal('0.00')) + (fee_totals['late_fee'] or Decimal('0.00')) - (fee_totals['discount'] or Decimal('0.00'))
        collected = fee_totals['collected'] or Decimal('0.00')
        outstanding = fee_totals['outstanding'] or Decimal('0.00')
        fee_pct = round(float((collected / invoiced) * 100), 1) if invoiced > 0 else 0.0
        overdue_count = invoices.filter(status=StudentInvoice.Status.OVERDUE).count()

        upcoming_events_qs = Event.objects.filter(
            is_active=True,
            status=Event.Status.PUBLISHED,
            end_datetime__gte=now
        ).order_by('start_datetime')[:5]
        upcoming_events = [
            {
                'id': ev.id,
                'title': ev.title,
                'category': ev.get_category_display(),
                'date': timezone.localtime(ev.start_datetime).strftime('%d-%m-%Y'),
                'time': timezone.localtime(ev.start_datetime).strftime('%I:%M %p'),
                'venue': ev.venue or 'School Campus',
            }
            for ev in upcoming_events_qs
        ]

        recent_logs = AuditLog.objects.select_related('actor').order_by('-timestamp')[:5]
        recent_activities = [
            {
                'id': log.id,
                'title': log.description,
                'time': timezone.localtime(log.timestamp).strftime('%d-%m-%Y %I:%M %p'),
                'category': log.model_name,
                'actor': (log.actor.get_full_name() or log.actor.username) if log.actor else 'System',
            }
            for log in recent_logs
        ]

        exams_count = Exam.objects.count()
        published_marks_count = Marks.objects.filter(is_published=True).count()
        active_vehicles = Vehicle.objects.filter(is_active=True).count()
        transport_students = StudentTransport.objects.filter(status='ACTIVE').count()

        return Response({
            'isDemo': False,
            'stats': {
                'totalStudents': total_students,
                'totalTeachers': total_teachers,
                'totalClasses': total_classes,
                'totalSections': total_sections,
                'todayAttendancePct': today_att['attendance_percentage'],
                'todayAttendanceCount': f"{today_att['attended']} / {today_att['total_records']}",
                'pendingFees': str(outstanding),
                'overdueInvoices': overdue_count,
                'upcomingEventsCount': upcoming_events_qs.count(),
                'examsCount': exams_count,
                'publishedMarksCount': published_marks_count,
                'activeVehicles': active_vehicles,
                'transportStudents': transport_students,
            },
            'attendanceWeekly': attendance_weekly,
            'feeCollection': {
                'totalTarget': float(invoiced),
                'collected': float(collected),
                'pending': float(outstanding),
                'percentage': fee_pct,
            },
            'recentActivities': recent_activities,
            'upcomingEvents': upcoming_events,
        })

    @action(detail=False, methods=['get'])
    def teacher(self, request):
        if request.user.role != 'TEACHER':
            return Response({'detail': 'Access restricted to Teachers.'}, status=status.HTTP_403_FORBIDDEN)

        teacher = getattr(request.user, 'teacher_profile', None)
        if not teacher:
            return Response({'isDemo': False, 'stats': {}, 'todaySchedule': [], 'assignedClasses': [], 'recentHomework': [], 'upcomingExams': [], 'upcomingEvents': [], 'notices': []})

        today = timezone.localdate()
        now = timezone.now()
        day_code = today.strftime('%a').upper()[:3]

        assignments = TeacherAssignment.objects.filter(teacher=teacher).select_related('section__academic_class', 'subject')
        assigned_section_ids = list(assignments.values_list('section_id', flat=True).distinct())
        assigned_subject_ids = list(assignments.values_list('subject_id', flat=True).distinct())

        today_entries = TimetableEntry.objects.filter(
            teacher=teacher, day_of_week=day_code
        ).select_related('subject', 'section__academic_class').order_by('period_number')
        today_schedule = [
            {
                'period': e.period_number,
                'time': f"{e.start_time.strftime('%H:%M')} - {e.end_time.strftime('%H:%M')}",
                'class': str(e.section),
                'subject': e.subject.name if e.subject else (e.title or e.get_entry_type_display()),
                'room': e.room_number or 'TBA',
            }
            for e in today_entries
        ]

        assigned_classes = []
        for sec in Section.objects.filter(id__in=assigned_section_ids).select_related('academic_class'):
            stu_count = Student.objects.filter(class_section=sec, status=Student.Status.ACTIVE).count()
            taken_today = Attendance.objects.filter(student__class_section=sec, date=today).exists()
            assigned_classes.append({
                'id': sec.id,
                'name': str(sec),
                'studentsCount': stu_count,
                'isClassTeacher': sec.academic_class.class_teacher_id == teacher.id,
                'attendanceTaken': taken_today,
            })

        hw_qs = Homework.objects.filter(teacher=teacher).select_related('section__academic_class', 'subject').order_by('-due_date')[:5]
        pending_reviews = HomeworkSubmission.objects.filter(
            homework__teacher=teacher,
            status__in=[HomeworkSubmission.Status.SUBMITTED, HomeworkSubmission.Status.LATE]
        ).count()
        recent_homework = [
            {
                'id': hw.id,
                'title': hw.title,
                'class': str(hw.section),
                'due': hw.due_date.strftime('%d-%m-%Y'),
                'submissions': f"{hw.submissions.exclude(status=HomeworkSubmission.Status.PENDING).count()} submitted",
            }
            for hw in hw_qs
        ]

        upcoming_exams_qs = ExamSubject.objects.filter(
            section_id__in=assigned_section_ids,
            subject_id__in=assigned_subject_ids,
            exam_date__gte=today,
        ).select_related('exam', 'subject', 'section').order_by('exam_date')[:5]
        upcoming_exams = [
            {
                'id': es.id,
                'subject': es.subject.name,
                'class': str(es.section) if es.section else es.exam.name,
                'date': es.exam_date.strftime('%d-%m-%Y'),
            }
            for es in upcoming_exams_qs
        ]

        events_qs = Event.objects.filter(
            is_active=True,
            status=Event.Status.PUBLISHED,
            end_datetime__gte=now
        ).filter(
            Q(audience_type__in=[Event.AudienceType.ALL_SCHOOL, Event.AudienceType.TEACHERS]) |
            Q(target_section_id__in=assigned_section_ids) |
            Q(target_sections__id__in=assigned_section_ids)
        ).distinct().order_by('start_datetime')[:5]
        upcoming_events = [
            {
                'id': ev.id,
                'title': ev.title,
                'date': timezone.localtime(ev.start_datetime).strftime('%d-%m-%Y'),
                'venue': ev.venue or 'School Campus',
            }
            for ev in events_qs
        ]

        notices_qs = Notice.objects.filter(
            is_active=True,
            is_published=True,
            audience_type__in=[Notice.AudienceType.ALL_SCHOOL, Notice.AudienceType.TEACHERS]
        ).order_by('-published_at')[:5]
        notices = [
            {'id': n.id, 'title': n.title, 'date': timezone.localtime(n.published_at or n.created_at).strftime('%d-%m-%Y')}
            for n in notices_qs
        ]

        att_today = _calc_attendance_stats(Attendance.objects.filter(student__class_section_id__in=assigned_section_ids, date=today))

        return Response({
            'isDemo': False,
            'stats': {
                'assignedClasses': len(assigned_section_ids),
                'assignedSubjects': len(assigned_subject_ids),
                'todayPeriods': len(today_schedule),
                'pendingHomeworkReviews': pending_reviews,
                'todayAttendancePct': att_today['attendance_percentage'],
            },
            'todaySchedule': today_schedule,
            'assignedClasses': assigned_classes,
            'recentHomework': recent_homework,
            'upcomingExams': upcoming_exams,
            'upcomingEvents': upcoming_events,
            'notices': notices,
        })

    @action(detail=False, methods=['get'])
    def student(self, request):
        if request.user.role != 'STUDENT':
            return Response({'detail': 'Access restricted to Students.'}, status=status.HTTP_403_FORBIDDEN)

        student = getattr(request.user, 'student_profile', None)
        if not student:
            return Response({'isDemo': False, 'stats': {}, 'todaySchedule': [], 'pendingHomework': [], 'recentResults': [], 'upcomingEvents': [], 'schoolNotices': []})

        return Response(self._build_student_payload(student))

    @action(detail=False, methods=['get'])
    def parent(self, request):
        if request.user.role != 'PARENT':
            return Response({'detail': 'Access restricted to Parents.'}, status=status.HTTP_403_FORBIDDEN)

        student, err = _resolve_parent_child(user=request.user, student_id=request.query_params.get('student_id'))
        if err:
            return err
        if not student:
            return Response({'isDemo': False, 'stats': {}, 'childProfile': None, 'todaySchedule': [], 'attendanceSummary': {}, 'homeworkUpdates': [], 'recentExamGrades': [], 'feeStatus': None, 'transportInfo': None, 'upcomingEvents': []})

        payload = self._build_student_payload(student)
        # Add Parent-specific fee & transport summary (without exposing driver details)
        invoices = StudentInvoice.objects.filter(student=student).exclude(status=StudentInvoice.Status.CANCELLED)
        fee_totals = invoices.aggregate(invoiced=Sum('total_amount'), paid=Sum('paid_amount'), balance=Sum('balance_amount'))
        balance = fee_totals['balance'] or Decimal('0.00')
        payload['stats']['outstandingFee'] = f"₹{balance:,.2f}"
        payload['feeStatus'] = {
            'invoiced': float(fee_totals['invoiced'] or Decimal('0.00')),
            'paid': float(fee_totals['paid'] or Decimal('0.00')),
            'balance': float(balance),
            'status': 'CLEARED' if balance == 0 else 'DUE',
        }
        alloc = StudentTransport.objects.filter(student=student, status='ACTIVE').select_related('route__vehicle', 'stop').first()
        payload['transportInfo'] = {
            'route': alloc.route.route_name,
            'busNumber': alloc.route.vehicle.registration_number if alloc.route.vehicle else 'Unassigned',
            'pickupStop': alloc.stop.stop_name,
            'morningTime': alloc.stop.pickup_time.strftime('%I:%M %p'),
            'eveningTime': alloc.stop.drop_time.strftime('%I:%M %p') if alloc.stop.drop_time else 'N/A',
        } if alloc else None
        payload['childProfile'] = {
            'id': student.id,
            'full_name': student.user.get_full_name() or student.user.username,
            'admission_number': student.admission_number,
            'class_section': str(student.class_section) if student.class_section else 'Unassigned',
            'roll_number': student.roll_number or 'N/A',
        }
        return Response(payload)

    def _build_student_payload(self, student):
        today = timezone.localdate()
        now = timezone.now()
        day_code = today.strftime('%a').upper()[:3]
        section = student.class_section

        att_stats = _calc_attendance_stats(Attendance.objects.filter(student=student))

        today_schedule = []
        if section:
            entries = TimetableEntry.objects.filter(section=section, day_of_week=day_code).select_related('subject', 'teacher__user').order_by('period_number')
            today_schedule = [
                {
                    'period': e.period_number,
                    'time': f"{e.start_time.strftime('%H:%M')} - {e.end_time.strftime('%H:%M')}",
                    'subject': e.subject.name if e.subject else (e.title or e.get_entry_type_display()),
                    'teacher': (e.teacher.user.get_full_name() or e.teacher.user.username) if e.teacher else 'Staff',
                    'room': e.room_number or 'TBA',
                }
                for e in entries
            ]

        pending_hw = []
        if section:
            hw_qs = Homework.objects.filter(section=section, is_published=True, due_date__gte=today).select_related('subject').order_by('due_date')[:5]
            for hw in hw_qs:
                sub = HomeworkSubmission.objects.filter(homework=hw, student=student).first()
                pending_hw.append({
                    'id': hw.id,
                    'subject': hw.subject.name,
                    'title': hw.title,
                    'due': hw.due_date.strftime('%d-%m-%Y'),
                    'status': sub.status if sub else 'PENDING',
                })

        upcoming_exams_count = ExamSubject.objects.filter(section=section, exam_date__gte=today).count() if section else 0

        scales = list(GradeScale.objects.filter(is_active=True).order_by('-min_percentage'))
        published_marks = Marks.objects.filter(student=student, is_published=True).select_related('exam_subject__subject', 'exam_subject__exam').order_by('-updated_at')[:5]
        recent_results = []
        pct_sum = 0.0
        for m in published_marks:
            max_m = m.exam_subject.maximum_marks or Decimal('100')
            obt = m.marks_obtained or Decimal('0')
            pct = round(float((obt / max_m) * Decimal('100')), 1) if max_m > 0 else 0.0
            pct_sum += pct
            grade, _ = _compute_grade(pct, scales)
            recent_results.append({
                'id': m.id,
                'subject': m.exam_subject.subject.name,
                'exam': m.exam_subject.exam.name,
                'marks': f"{obt} / {max_m}",
                'grade': grade,
                'date': timezone.localtime(m.updated_at).strftime('%d-%m-%Y'),
            })
        avg_pct = f"{round(pct_sum / len(recent_results), 1)}%" if recent_results else 'N/A'

        events_q = Q(audience_type__in=[Event.AudienceType.ALL_SCHOOL, Event.AudienceType.STUDENTS, Event.AudienceType.PARENTS])
        if section:
            events_q |= (Q(audience_type=Event.AudienceType.SPECIFIC_CLASS) & (Q(target_section=section) | Q(target_sections=section)))
        events_qs = Event.objects.filter(is_active=True, status=Event.Status.PUBLISHED, end_datetime__gte=now).filter(events_q).distinct().order_by('start_datetime')[:5]
        upcoming_events = [
            {
                'id': ev.id,
                'title': ev.title,
                'date': timezone.localtime(ev.start_datetime).strftime('%d-%m-%Y'),
                'venue': ev.venue or 'School Campus',
            }
            for ev in events_qs
        ]

        notices_q = Q(audience_type__in=[Notice.AudienceType.ALL_SCHOOL, Notice.AudienceType.STUDENTS, Notice.AudienceType.PARENTS])
        if section:
            notices_q |= (Q(audience_type=Notice.AudienceType.SPECIFIC_CLASS) & (Q(target_section=section) | Q(target_sections=section)))
        notices_qs = Notice.objects.filter(is_active=True, is_published=True).filter(notices_q).distinct().order_by('-published_at')[:5]
        school_notices = [
            {
                'id': n.id,
                'title': n.title,
                'category': n.get_category_display(),
                'date': timezone.localtime(n.published_at or n.created_at).strftime('%d-%m-%Y'),
            }
            for n in notices_qs
        ]

        return {
            'isDemo': False,
            'stats': {
                'attendancePercentage': f"{att_stats['attendance_percentage']}%",
                'daysPresent': f"{att_stats['attended']} / {att_stats['total_records']} Days",
                'pendingHomework': len(pending_hw),
                'upcomingExams': upcoming_exams_count,
                'recentGradeAverage': avg_pct,
            },
            'attendanceSummary': att_stats,
            'todaySchedule': today_schedule,
            'pendingHomework': pending_hw,
            'homeworkUpdates': pending_hw,
            'recentResults': recent_results,
            'recentExamGrades': recent_results,
            'upcomingEvents': upcoming_events,
            'schoolNotices': school_notices,
        }
