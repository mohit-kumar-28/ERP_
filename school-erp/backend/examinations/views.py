import csv
from decimal import Decimal
from django.db import transaction
from django.db.models import Q
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied

from accounts.models import User
from accounts.permissions import IsPrincipal
from academics.models import Section, TeacherAssignment
from students.models import Student
from notifications.models import Notification
from notifications.utils import create_user_notification
from reports.models import AuditLog

from .models import GradeScale, Exam, ExamSubject, Marks, ReportCard
from .serializers import (
    GradeScaleSerializer,
    ExamSerializer,
    ExamSubjectSerializer,
    MarksSerializer,
    BulkMarksSubmitSerializer,
)
from .services import (
    DEFAULT_GRADES,
    calculate_student_exam_result,
    compute_section_ranks,
    get_applicable_exam_subjects,
)


def notify_exam_audience(exam, title, message, target_student_path='/student/examinations', target_parent_path='/parent/examinations'):
    section_ids = set(exam.target_sections.values_list('id', flat=True))
    if exam.section_id:
        section_ids.add(exam.section_id)

    if section_ids:
        students = Student.objects.filter(class_section_id__in=section_ids, status='ACTIVE')
    else:
        students = Student.objects.filter(academic_year=exam.academic_year, status='ACTIVE')

    for stu in students.select_related('user').prefetch_related('student_parents__parent__user'):
        create_user_notification(
            user=stu.user,
            title=title,
            message=message,
            notification_type=Notification.NotificationType.EXAM,
            related_object_id=exam.id,
            target_url=target_student_path,
        )
        for sp in stu.student_parents.all():
            create_user_notification(
                user=sp.parent.user,
                title=title,
                message=message,
                notification_type=Notification.NotificationType.EXAM,
                related_object_id=exam.id,
                target_url=target_parent_path,
            )


class PrincipalWriteAuthReadPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == User.Role.PRINCIPAL or request.user.is_superuser:
            return True
        return request.method in permissions.SAFE_METHODS


class GradeScaleViewSet(viewsets.ModelViewSet):
    queryset = GradeScale.objects.all().order_by('-min_percentage')
    serializer_class = GradeScaleSerializer
    permission_classes = [PrincipalWriteAuthReadPermission]

    def perform_create(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(
            actor=self.request.user,
            action='GRADING_POLICY_UPDATED',
            model_name='GradeScale',
            object_id=str(obj.id),
            description=f"Added grade boundary {obj.grade} ({obj.min_percentage}% - {obj.max_percentage}%)"
        )

    @action(detail=False, methods=['post'], url_path='seed-defaults', permission_classes=[IsPrincipal])
    def seed_defaults(self, request):
        if GradeScale.objects.filter(is_active=True).exists():
            return Response({'detail': 'Active grade scales already exist.'}, status=status.HTTP_200_OK)
        created = []
        for g, min_p, max_p, gp, is_pass, desc in DEFAULT_GRADES:
            obj = GradeScale.objects.create(
                grade=g, min_percentage=min_p, max_percentage=max_p,
                grade_point=gp, is_passing=is_pass, description=desc, is_active=True
            )
            created.append(obj)
        return Response(GradeScaleSerializer(created, many=True).data, status=status.HTTP_201_CREATED)


class ExamViewSet(viewsets.ModelViewSet):
    serializer_class = ExamSerializer
    permission_classes = [PrincipalWriteAuthReadPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'description', 'exam_type']
    ordering_fields = ['start_date', 'created_at']
    ordering = ['-start_date']

    def get_queryset(self):
        user = self.request.user
        qs = Exam.objects.select_related('academic_year', 'section__academic_class').prefetch_related(
            'target_sections', 'exam_subjects__subject', 'exam_subjects__section'
        ).all()

        ay_id = self.request.query_params.get('academic_year')
        if ay_id:
            qs = qs.filter(academic_year_id=ay_id)
        status_p = self.request.query_params.get('status')
        if status_p:
            qs = qs.filter(status=status_p.upper())

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            return qs.exclude(status=Exam.Status.DRAFT)

        if user.role == User.Role.STUDENT:
            student = getattr(user, 'student_profile', None)
            if not student or not student.class_section:
                return qs.none()
            sec = student.class_section
            return qs.exclude(status__in=[Exam.Status.DRAFT, Exam.Status.CANCELLED]).filter(
                Q(section=sec) | Q(target_sections=sec) | (Q(section__isnull=True) & Q(target_sections__isnull=True))
            ).distinct()

        if user.role == User.Role.PARENT:
            parent = getattr(user, 'parent_profile', None)
            if not parent:
                return qs.none()
            sec_ids = list(parent.parent_students.values_list('student__class_section_id', flat=True))
            return qs.exclude(status__in=[Exam.Status.DRAFT, Exam.Status.CANCELLED]).filter(
                Q(section_id__in=sec_ids) | Q(target_sections__id__in=sec_ids) | (Q(section__isnull=True) & Q(target_sections__isnull=True))
            ).distinct()

        return qs.none()

    def perform_create(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(
            actor=self.request.user,
            action='EXAM_CREATED',
            model_name='Exam',
            object_id=str(obj.id),
            description=f"Created examination '{obj.name}' ({obj.start_date} to {obj.end_date})"
        )

    @action(detail=True, methods=['post'], url_path='publish-schedule', permission_classes=[IsPrincipal])
    def publish_schedule(self, request, pk=None):
        exam = self.get_object()
        if exam.status == Exam.Status.DRAFT:
            exam.status = Exam.Status.SCHEDULED
            exam.save(update_fields=['status'])

        notify_exam_audience(
            exam=exam,
            title=f"Exam Schedule Published: {exam.name}",
            message=f"Examination '{exam.name}' is scheduled from {exam.start_date.strftime('%d-%m-%Y')} to {exam.end_date.strftime('%d-%m-%Y')}."
        )
        return Response({'detail': 'Examination schedule published and notifications dispatched.'})

    @action(detail=True, methods=['get'], url_path='preview-results', permission_classes=[IsPrincipal])
    def preview_results(self, request, pk=None):
        exam = self.get_object()
        section_id = request.query_params.get('section_id') or exam.section_id
        if not section_id:
            return Response({'detail': 'section_id is required to preview class results.'}, status=status.HTTP_400_BAD_REQUEST)
        section = Section.objects.filter(id=section_id).first()
        if not section:
            return Response({'detail': 'Section not found.'}, status=status.HTTP_404_NOT_FOUND)

        results = compute_section_ranks(exam, section, include_unpublished=True)
        return Response({
            'exam_id': exam.id,
            'exam_name': exam.name,
            'section': str(section),
            'results_published': exam.results_published,
            'students': results,
        })

    @action(detail=True, methods=['post'], url_path='publish-results', permission_classes=[IsPrincipal])
    def publish_results(self, request, pk=None):
        exam = self.get_object()
        if exam.status == Exam.Status.CANCELLED:
            return Response({'detail': 'Cannot publish results for a cancelled examination.'}, status=status.HTTP_400_BAD_REQUEST)

        subjects = exam.exam_subjects.all()
        if not subjects.exists():
            return Response({'detail': 'No examination subjects configured.'}, status=status.HTTP_400_BAD_REQUEST)

        # Ensure all exam subjects are approved or locked
        unapproved = subjects.exclude(marks_status__in=[ExamSubject.MarksStatus.APPROVED, ExamSubject.MarksStatus.LOCKED])
        if unapproved.exists():
            return Response(
                {'detail': f'{unapproved.count()} subject paper(s) are not yet approved/locked. Approve or lock all marks before publication.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():
            Marks.objects.filter(exam_subject__exam=exam, is_draft=False).update(is_published=True, is_locked=True)
            subjects.update(marks_status=ExamSubject.MarksStatus.LOCKED, locked_by=request.user, locked_at=timezone.now())

            exam.results_published = True
            exam.status = Exam.Status.COMPLETED
            exam.published_at = timezone.now()
            exam.published_by = request.user
            exam.save()

            # Create / publish report cards
            section_ids = set(exam.target_sections.values_list('id', flat=True))
            if exam.section_id:
                section_ids.add(exam.section_id)
            students_qs = Student.objects.filter(class_section_id__in=section_ids, status='ACTIVE') if section_ids else Student.objects.filter(academic_year=exam.academic_year, status='ACTIVE')

            for stu in students_qs:
                ReportCard.objects.update_or_create(
                    exam=exam,
                    student=stu,
                    defaults={'is_published': True, 'published_at': timezone.now()}
                )

            notify_exam_audience(
                exam=exam,
                title=f"Results Published: {exam.name}",
                message=f"Official results and printable report cards for '{exam.name}' are now available."
            )

            AuditLog.objects.create(
                actor=request.user,
                action='RESULTS_PUBLISHED',
                model_name='Exam',
                object_id=str(exam.id),
                description=f"Published results and report cards for '{exam.name}'."
            )

        return Response({'detail': 'Examination results published and notifications sent.', 'results_published': True})

    @action(detail=True, methods=['post'], url_path='unpublish-results', permission_classes=[IsPrincipal])
    def unpublish_results(self, request, pk=None):
        exam = self.get_object()
        reason = (request.data.get('reason') or '').strip()
        if not reason:
            return Response({'reason': ['An audit reason is required to unpublish results.']}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            Marks.objects.filter(exam_subject__exam=exam).update(is_published=False)
            ReportCard.objects.filter(exam=exam).update(is_published=False)
            exam.results_published = False
            exam.save(update_fields=['results_published'])

            AuditLog.objects.create(
                actor=request.user,
                action='RESULTS_UNPUBLISHED',
                model_name='Exam',
                object_id=str(exam.id),
                description=f"Unpublished results for '{exam.name}'. Reason: {reason}"
            )

        return Response({'detail': 'Results unpublished.', 'results_published': False})

    @action(detail=True, methods=['get'], permission_classes=[IsPrincipal])
    def analytics(self, request, pk=None):
        exam = self.get_object()
        section_id = request.query_params.get('section_id') or exam.section_id
        if section_id:
            students = Student.objects.filter(class_section_id=section_id, status='ACTIVE')
        else:
            students = Student.objects.filter(academic_year=exam.academic_year, status='ACTIVE')

        results = [calculate_student_exam_result(exam, s, include_unpublished=True) for s in students]
        completed = [r for r in results if r['is_complete'] and r['overall_percentage'] is not None]

        pcts = [Decimal(r['overall_percentage']) for r in completed]
        avg_pct = str((sum(pcts) / len(pcts)).quantize(Decimal('0.01'))) if pcts else '0.00'
        highest_pct = str(max(pcts)) if pcts else '0.00'
        lowest_pct = str(min(pcts)) if pcts else '0.00'

        passed = sum(1 for r in completed if r['overall_status'] == 'PASS')
        failed = sum(1 for r in completed if r['overall_status'] == 'FAIL')
        incomplete = len(results) - len(completed)
        pass_pct = str(((Decimal(passed) / Decimal(len(completed))) * Decimal('100.00')).quantize(Decimal('0.01'))) if completed else '0.00'

        grade_dist = {}
        for r in completed:
            g = r['overall_grade'] or 'N/A'
            grade_dist[g] = grade_dist.get(g, 0) + 1

        return Response({
            'exam_id': exam.id,
            'exam_name': exam.name,
            'total_students': len(results),
            'completed_count': len(completed),
            'incomplete_count': incomplete,
            'passed_count': passed,
            'failed_count': failed,
            'pass_percentage': pass_pct,
            'average_percentage': avg_pct,
            'highest_percentage': highest_pct,
            'lowest_percentage': lowest_pct,
            'grade_distribution': grade_dist,
        })

    @action(detail=True, methods=['get'], url_path='export-csv', permission_classes=[IsPrincipal])
    def export_csv(self, request, pk=None):
        exam = self.get_object()
        section_id = request.query_params.get('section_id') or exam.section_id
        students = Student.objects.filter(class_section_id=section_id, status='ACTIVE') if section_id else Student.objects.filter(academic_year=exam.academic_year, status='ACTIVE')

        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="exam_{exam.id}_results.csv"'
        writer = csv.writer(response)
        writer.writerow(['Admission No', 'Student Name', 'Class', 'Total Obtained', 'Total Max', 'Percentage', 'Grade', 'Status'])

        for stu in students:
            r = calculate_student_exam_result(exam, stu, include_unpublished=True)
            writer.writerow([
                r['admission_number'],
                r['student_name'],
                r['class_section'],
                r['total_obtained'] or 'Incomplete',
                r['total_maximum'] or '-',
                f"{r['overall_percentage']}%" if r['overall_percentage'] else '-',
                r['overall_grade'] or '-',
                r['overall_status'],
            ])
        return response


class ExamSubjectViewSet(viewsets.ModelViewSet):
    serializer_class = ExamSubjectSerializer
    permission_classes = [PrincipalWriteAuthReadPermission]

    def get_queryset(self):
        user = self.request.user
        qs = ExamSubject.objects.select_related('exam', 'subject', 'section__academic_class').all()

        exam_id = self.request.query_params.get('exam')
        if exam_id:
            qs = qs.filter(exam_id=exam_id)

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            teacher = getattr(user, 'teacher_profile', None)
            if not teacher:
                return qs.none()
            assigned_pairs = TeacherAssignment.objects.filter(teacher=teacher).values_list('subject_id', 'section_id')
            q = Q()
            for sub_id, sec_id in assigned_pairs:
                q |= Q(subject_id=sub_id, section_id=sec_id)
                q |= Q(subject_id=sub_id, section__isnull=True, exam__section_id=sec_id)
                q |= Q(subject_id=sub_id, section__isnull=True, exam__target_sections__id=sec_id)
            return qs.filter(q).distinct() if q else qs.none()

        return qs

    def perform_create(self, serializer):
        obj = serializer.save()
        AuditLog.objects.create(
            actor=self.request.user,
            action='EXAM_SUBJECT_SCHEDULED',
            model_name='ExamSubject',
            object_id=str(obj.id),
            description=f"Scheduled {obj.subject.name} for {obj.exam.name} on {obj.exam_date}"
        )

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def approve(self, request, pk=None):
        es = self.get_object()
        es.marks_status = ExamSubject.MarksStatus.APPROVED
        es.review_remarks = request.data.get('remarks', 'Approved by Principal')
        es.save(update_fields=['marks_status', 'review_remarks'])
        AuditLog.objects.create(actor=request.user, action='MARKS_APPROVED', model_name='ExamSubject', object_id=str(es.id), description=f"Approved marks for {es}")
        return Response(ExamSubjectSerializer(es).data)

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def return_marks(self, request, pk=None):
        es = self.get_object()
        if es.marks_status == ExamSubject.MarksStatus.LOCKED:
            return Response({'detail': 'Unlock marks before returning for correction.'}, status=status.HTTP_400_BAD_REQUEST)
        remarks = (request.data.get('remarks') or '').strip()
        if not remarks:
            return Response({'remarks': ['Correction instructions are required.']}, status=status.HTTP_400_BAD_REQUEST)
        es.marks_status = ExamSubject.MarksStatus.RETURNED
        es.review_remarks = remarks
        es.save(update_fields=['marks_status', 'review_remarks'])
        AuditLog.objects.create(actor=request.user, action='MARKS_RETURNED', model_name='ExamSubject', object_id=str(es.id), description=f"Returned marks for {es}: {remarks}")
        return Response(ExamSubjectSerializer(es).data)

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def lock(self, request, pk=None):
        es = self.get_object()
        with transaction.atomic():
            es.marks_status = ExamSubject.MarksStatus.LOCKED
            es.locked_by = request.user
            es.locked_at = timezone.now()
            es.save(update_fields=['marks_status', 'locked_by', 'locked_at'])
            Marks.objects.filter(exam_subject=es, is_draft=False).update(is_locked=True)
            AuditLog.objects.create(actor=request.user, action='MARKS_LOCKED', model_name='ExamSubject', object_id=str(es.id), description=f"Locked marks for {es}")
        return Response(ExamSubjectSerializer(es).data)

    @action(detail=True, methods=['post'], permission_classes=[IsPrincipal])
    def unlock(self, request, pk=None):
        es = self.get_object()
        reason = (request.data.get('reason') or '').strip()
        if not reason:
            return Response({'reason': ['Audit reason is required to unlock marks.']}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            es.marks_status = ExamSubject.MarksStatus.RETURNED
            es.review_remarks = f"Unlocked: {reason}"
            es.save(update_fields=['marks_status', 'review_remarks'])
            Marks.objects.filter(exam_subject=es).update(is_locked=False)
            AuditLog.objects.create(actor=request.user, action='MARKS_UNLOCKED', model_name='ExamSubject', object_id=str(es.id), description=f"Unlocked marks for {es}. Reason: {reason}")
        return Response(ExamSubjectSerializer(es).data)


class MarksViewSet(viewsets.ModelViewSet):
    serializer_class = MarksSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Marks.objects.select_related('exam_subject__exam', 'exam_subject__subject', 'student__user').all()
        es_id = self.request.query_params.get('exam_subject')
        if es_id:
            qs = qs.filter(exam_subject_id=es_id)

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs
        if user.role == User.Role.TEACHER:
            return qs.filter(entered_by__user=user)
        if user.role == User.Role.STUDENT:
            return qs.filter(student__user=user, is_published=True)
        if user.role == User.Role.PARENT:
            return qs.filter(student__student_parents__parent__user=user, is_published=True).distinct()
        return qs.none()

    @action(detail=False, methods=['post'], url_path='bulk-entry')
    def bulk_entry(self, request):
        user = request.user
        if user.role not in [User.Role.PRINCIPAL, User.Role.TEACHER] and not user.is_superuser:
            raise PermissionDenied('Only authorized teachers or principals can enter marks.')

        serializer = BulkMarksSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        es_id = serializer.validated_data['exam_subject_id']
        is_draft = serializer.validated_data['is_draft']
        records = serializer.validated_data['records']

        es = ExamSubject.objects.select_related('exam', 'subject', 'section').filter(id=es_id).first()
        if not es:
            return Response({'detail': 'Exam subject paper not found.'}, status=status.HTTP_404_NOT_FOUND)

        if es.exam.status in [Exam.Status.DRAFT, Exam.Status.CANCELLED]:
            return Response({'detail': f'Cannot enter marks for a {es.exam.get_status_display()} examination.'}, status=status.HTTP_400_BAD_REQUEST)

        if es.marks_status in [ExamSubject.MarksStatus.LOCKED, ExamSubject.MarksStatus.APPROVED]:
            return Response({'detail': 'Marks are approved/locked and cannot be modified directly.'}, status=status.HTTP_403_FORBIDDEN)

        teacher_profile = getattr(user, 'teacher_profile', None)
        if user.role == User.Role.TEACHER:
            if not teacher_profile:
                raise PermissionDenied('Teacher profile not found.')
            target_sec_id = es.section_id or es.exam.section_id
            has_asg = TeacherAssignment.objects.filter(
                teacher=teacher_profile,
                subject=es.subject,
                section_id=target_sec_id
            ).exists() if target_sec_id else TeacherAssignment.objects.filter(teacher=teacher_profile, subject=es.subject).exists()
            if not has_asg:
                raise PermissionDenied('You are not assigned to enter marks for this subject/section.')

        with transaction.atomic():
            for r in records:
                stu = Student.objects.filter(id=r['student_id']).first()
                if not stu:
                    return Response({'detail': f"Student {r['student_id']} not found."}, status=status.HTTP_400_BAD_REQUEST)

                att = r['attendance_status']
                obtained = r.get('marks_obtained')
                if att == Marks.AttendanceStatus.PRESENT:
                    if obtained is None:
                        if not is_draft:
                            return Response({'detail': f"Marks required for present student {stu.admission_number}."}, status=status.HTTP_400_BAD_REQUEST)
                    else:
                        if obtained < 0 or obtained > es.maximum_marks:
                            return Response(
                                {'detail': f"Marks for {stu.admission_number} must be between 0 and {es.maximum_marks}."},
                                status=status.HTTP_400_BAD_REQUEST
                            )
                else:
                    obtained = None  # ABSENT or EXEMPT do not store numeric marks

                Marks.objects.update_or_create(
                    exam_subject=es,
                    student=stu,
                    defaults={
                        'attendance_status': att,
                        'marks_obtained': obtained,
                        'theory_marks_obtained': r.get('theory_marks_obtained'),
                        'practical_marks_obtained': r.get('practical_marks_obtained'),
                        'remarks': r.get('remarks', ''),
                        'entered_by': teacher_profile,
                        'is_draft': is_draft,
                    }
                )

            es.marks_status = ExamSubject.MarksStatus.PENDING if is_draft else ExamSubject.MarksStatus.SUBMITTED
            es.save(update_fields=['marks_status'])

            AuditLog.objects.create(
                actor=user,
                action='MARKS_BULK_SAVED' if is_draft else 'MARKS_SUBMITTED',
                model_name='ExamSubject',
                object_id=str(es.id),
                description=f"{'Saved draft' if is_draft else 'Submitted'} marks for {len(records)} students in {es}."
            )

        return Response({
            'detail': f"{'Draft saved' if is_draft else 'Marks submitted for Principal review'} ({len(records)} records).",
            'marks_status': es.marks_status,
        }, status=status.HTTP_200_OK)


class ResultViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    @action(detail=False, methods=['get'], url_path='student-results')
    def student_results(self, request):
        user = request.user
        student_id = request.query_params.get('student_id')

        if user.role == User.Role.STUDENT:
            student = getattr(user, 'student_profile', None)
        elif user.role == User.Role.PARENT:
            parent = getattr(user, 'parent_profile', None)
            if not parent:
                return Response({'detail': 'Parent profile not found.'}, status=status.HTTP_404_NOT_FOUND)
            link = parent.parent_students.filter(student_id=student_id).first() if student_id else parent.parent_students.first()
            student = link.student if link else None
        elif user.role == User.Role.PRINCIPAL or user.is_superuser:
            student = Student.objects.filter(id=student_id).first() if student_id else None
        else:
            raise PermissionDenied('Not authorized to access student result summaries.')

        if not student:
            return Response({'detail': 'Student record not found.'}, status=status.HTTP_404_NOT_FOUND)

        include_unpub = user.role == User.Role.PRINCIPAL or user.is_superuser
        exams_qs = Exam.objects.filter(academic_year=student.academic_year) if student.academic_year else Exam.objects.all()
        if not include_unpub:
            exams_qs = exams_qs.filter(results_published=True)

        results = [calculate_student_exam_result(ex, student, include_unpublished=include_unpub) for ex in exams_qs]
        return Response({
            'student_id': student.id,
            'student_name': student.user.get_full_name(),
            'admission_number': student.admission_number,
            'results': results,
        })

    @action(detail=False, methods=['get'], url_path='report-card')
    def report_card(self, request):
        user = request.user
        exam_id = request.query_params.get('exam_id')
        student_id = request.query_params.get('student_id')

        if not exam_id:
            return Response({'detail': 'exam_id is required.'}, status=status.HTTP_400_BAD_REQUEST)

        exam = Exam.objects.filter(id=exam_id).first()
        if not exam:
            return Response({'detail': 'Examination not found.'}, status=status.HTTP_404_NOT_FOUND)

        if user.role == User.Role.STUDENT:
            student = getattr(user, 'student_profile', None)
        elif user.role == User.Role.PARENT:
            parent = getattr(user, 'parent_profile', None)
            link = parent.parent_students.filter(student_id=student_id).first() if (parent and student_id) else (parent.parent_students.first() if parent else None)
            student = link.student if link else None
        elif user.role == User.Role.PRINCIPAL or user.is_superuser:
            student = Student.objects.filter(id=student_id).first() if student_id else None
        else:
            raise PermissionDenied('Not authorized to view report cards.')

        if not student:
            return Response({'detail': 'Student not found.'}, status=status.HTTP_404_NOT_FOUND)

        is_principal = user.role == User.Role.PRINCIPAL or user.is_superuser
        if not is_principal and not exam.results_published:
            return Response({'detail': 'Report card is not published yet.'}, status=status.HTTP_403_FORBIDDEN)

        if student.class_section and exam.enable_rank:
            ranked = compute_section_ranks(exam, student.class_section, include_unpublished=is_principal)
            card = next((r for r in ranked if r['student_id'] == student.id), None)
        else:
            card = calculate_student_exam_result(exam, student, include_unpublished=is_principal)

        return Response(card)
