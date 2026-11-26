from django.db import transaction
from django.db.models import Q, Count
from django.utils import timezone
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied

from accounts.models import User
from academics.models import Section, TeacherAssignment
from students.models import Student
from notifications.models import Notification
from reports.models import AuditLog

from .models import Homework, HomeworkSubmission
from .serializers import (
    HomeworkSerializer,
    HomeworkSubmissionSerializer,
    HomeworkReviewSerializer,
    ResubmissionRequestSerializer,
)


def create_notification_once(user, title, message, notif_type=Notification.NotificationType.HOMEWORK):
    if not user:
        return
    exists = Notification.objects.filter(
        user=user,
        title=title,
        created_at__date=timezone.localdate()
    ).exists()
    if not exists:
        Notification.objects.create(
            user=user,
            title=title,
            message=message,
            notification_type=notif_type
        )


def notify_homework_published(homework):
    if not homework.is_published:
        return
    students = homework.section.students.select_related('user').prefetch_related('student_parents__parent__user').filter(status='ACTIVE')
    due_str = homework.due_date.strftime('%d-%m-%Y')
    title = f"New Homework: {homework.title} ({homework.subject.name})"
    msg = f"A new assignment '{homework.title}' for {homework.subject.name} has been published. Due date: {due_str}."

    for stu in students:
        create_notification_once(stu.user, title, msg)
        for sp in stu.student_parents.all():
            create_notification_once(sp.parent.user, title, msg)


class HomeworkPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role in [User.Role.PRINCIPAL, User.Role.TEACHER] or request.user.is_superuser:
            return True
        return request.method in permissions.SAFE_METHODS

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return True
        if user.role == User.Role.TEACHER:
            is_owner = obj.teacher.user == user
            if request.method in permissions.SAFE_METHODS:
                return is_owner or obj.section.academic_class.class_teacher.user == user if obj.section.academic_class.class_teacher else is_owner
            return is_owner
        if user.role == User.Role.STUDENT:
            return obj.is_published and hasattr(user, 'student_profile') and obj.section == user.student_profile.class_section
        if user.role == User.Role.PARENT:
            return obj.is_published and obj.section.students.filter(student_parents__parent__user=user).exists()
        return False


class SubmissionPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == User.Role.PARENT:
            return request.method in permissions.SAFE_METHODS
        return True

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return True
        if user.role == User.Role.TEACHER:
            return obj.homework.teacher.user == user
        if user.role == User.Role.STUDENT:
            return obj.student.user == user
        if user.role == User.Role.PARENT:
            return request.method in permissions.SAFE_METHODS and obj.student.student_parents.filter(parent__user=user).exists()
        return False


class HomeworkViewSet(viewsets.ModelViewSet):
    serializer_class = HomeworkSerializer
    permission_classes = [HomeworkPermission]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'description', 'subject__name', 'section__name', 'section__academic_class__name']
    ordering_fields = ['due_date', 'assigned_date', 'created_at']
    ordering = ['-due_date', '-created_at']

    def get_queryset(self):
        user = self.request.user
        qs = Homework.objects.select_related(
            'teacher__user',
            'section__academic_class',
            'subject'
        ).prefetch_related('submissions__student__user').all()

        section_id = self.request.query_params.get('section')
        if section_id:
            qs = qs.filter(section_id=section_id)

        subject_id = self.request.query_params.get('subject')
        if subject_id:
            qs = qs.filter(subject_id=subject_id)

        is_published = self.request.query_params.get('is_published')
        if is_published is not None:
            qs = qs.filter(is_published=is_published.lower() in ['true', '1'])

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            return qs.filter(teacher__user=user)

        if user.role == User.Role.STUDENT:
            if hasattr(user, 'student_profile') and user.student_profile.class_section:
                return qs.filter(section=user.student_profile.class_section, is_published=True)
            return qs.none()

        if user.role == User.Role.PARENT:
            student_id = self.request.query_params.get('student_id')
            if student_id:
                return qs.filter(
                    section__students__id=student_id,
                    section__students__student_parents__parent__user=user,
                    is_published=True
                ).distinct()
            return qs.filter(section__students__student_parents__parent__user=user, is_published=True).distinct()

        return qs.none()

    def perform_create(self, serializer):
        user = self.request.user
        teacher = getattr(user, 'teacher_profile', None)
        if not teacher:
            # Principal creating on behalf or must have teacher
            if user.role == User.Role.PRINCIPAL and 'teacher' in self.request.data:
                from teachers.models import Teacher
                teacher = Teacher.objects.filter(id=self.request.data['teacher']).first()
            if not teacher:
                raise PermissionDenied("A teacher profile is required to create homework.")

        instance = serializer.save(teacher=teacher)
        if instance.is_published:
            notify_homework_published(instance)

        AuditLog.objects.create(
            actor=user,
            action='HOMEWORK_CREATED',
            model_name='Homework',
            object_id=str(instance.id),
            description=f"Created homework '{instance.title}' for {instance.section}"
        )

    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        hw = self.get_object()
        hw.is_published = True
        hw.save()
        notify_homework_published(hw)
        return Response({"detail": "Homework published and notifications sent.", "is_published": True})

    @action(detail=False, methods=['get'], url_path='student-summary')
    def student_summary(self, request):
        user = request.user
        student = getattr(user, 'student_profile', None)
        if not student or not student.class_section:
            return Response({"total": 0, "pending": 0, "submitted": 0, "late": 0, "reviewed": 0})

        homeworks = Homework.objects.filter(section=student.class_section, is_published=True)
        total = homeworks.count()
        subs = HomeworkSubmission.objects.filter(student=student, homework__in=homeworks)
        submitted = subs.filter(status=HomeworkSubmission.Status.SUBMITTED).count()
        late = subs.filter(status=HomeworkSubmission.Status.LATE).count()
        reviewed = subs.filter(status=HomeworkSubmission.Status.REVIEWED).count()
        pending = max(0, total - (submitted + late + reviewed))

        return Response({
            "total": total,
            "pending": pending,
            "submitted": submitted,
            "late": late,
            "reviewed": reviewed,
        })

    @action(detail=False, methods=['get'], url_path='teacher-summary')
    def teacher_summary(self, request):
        teacher = getattr(request.user, 'teacher_profile', None)
        if not teacher:
            return Response({"total_assignments": 0, "total_submissions": 0, "pending_reviews": 0, "reviewed": 0})

        homeworks = Homework.objects.filter(teacher=teacher)
        subs = HomeworkSubmission.objects.filter(homework__in=homeworks)
        return Response({
            "total_assignments": homeworks.count(),
            "published_assignments": homeworks.filter(is_published=True).count(),
            "total_submissions": subs.count(),
            "pending_reviews": subs.filter(status__in=[HomeworkSubmission.Status.SUBMITTED, HomeworkSubmission.Status.LATE]).count(),
            "reviewed": subs.filter(status=HomeworkSubmission.Status.REVIEWED).count(),
        })

    @action(detail=False, methods=['get'], url_path='parent-summary')
    def parent_summary(self, request):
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
            return Response({"detail": "Linked child not found."}, status=status.HTTP_404_NOT_FOUND)

        student = link.student
        if not student.class_section:
            return Response({"total": 0, "pending": 0, "submitted": 0, "late": 0, "reviewed": 0})

        homeworks = Homework.objects.filter(section=student.class_section, is_published=True)
        total = homeworks.count()
        subs = HomeworkSubmission.objects.filter(student=student, homework__in=homeworks)
        submitted = subs.filter(status=HomeworkSubmission.Status.SUBMITTED).count()
        late = subs.filter(status=HomeworkSubmission.Status.LATE).count()
        reviewed = subs.filter(status=HomeworkSubmission.Status.REVIEWED).count()
        pending = max(0, total - (submitted + late + reviewed))

        return Response({
            "student_id": student.id,
            "student_name": student.user.get_full_name(),
            "total": total,
            "pending": pending,
            "submitted": submitted,
            "late": late,
            "reviewed": reviewed,
        })

    @action(detail=False, methods=['get'], url_path='principal-summary')
    def principal_summary(self, request):
        if request.user.role != User.Role.PRINCIPAL and not request.user.is_superuser:
            return Response({"detail": "Principal privileges required."}, status=status.HTTP_403_FORBIDDEN)

        homeworks = Homework.objects.all()
        subs = HomeworkSubmission.objects.all()
        return Response({
            "total_active_assignments": homeworks.filter(is_published=True).count(),
            "total_submissions": subs.count(),
            "submitted_count": subs.filter(status=HomeworkSubmission.Status.SUBMITTED).count(),
            "late_count": subs.filter(status=HomeworkSubmission.Status.LATE).count(),
            "reviewed_count": subs.filter(status=HomeworkSubmission.Status.REVIEWED).count(),
        })


class HomeworkSubmissionViewSet(viewsets.ModelViewSet):
    serializer_class = HomeworkSubmissionSerializer
    permission_classes = [SubmissionPermission]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['student__admission_number', 'student__user__first_name', 'student__user__last_name', 'homework__title']
    ordering_fields = ['submitted_at', 'marks_obtained', 'status']
    ordering = ['-submitted_at']

    def get_queryset(self):
        user = self.request.user
        qs = HomeworkSubmission.objects.select_related(
            'homework__subject',
            'homework__section__academic_class',
            'homework__teacher__user',
            'student__user',
            'reviewed_by'
        ).all()

        homework_id = self.request.query_params.get('homework')
        if homework_id:
            qs = qs.filter(homework_id=homework_id)

        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param.upper())

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        if user.role == User.Role.TEACHER:
            return qs.filter(homework__teacher__user=user)

        if user.role == User.Role.STUDENT:
            return qs.filter(student__user=user)

        if user.role == User.Role.PARENT:
            student_id = self.request.query_params.get('student_id')
            if student_id:
                return qs.filter(student_id=student_id, student__student_parents__parent__user=user).distinct()
            return qs.filter(student__student_parents__parent__user=user).distinct()

        return qs.none()

    def perform_create(self, serializer):
        user = self.request.user
        if user.role != User.Role.STUDENT or not hasattr(user, 'student_profile'):
            raise PermissionDenied("Only enrolled students can submit homework.")

        student = user.student_profile
        homework = serializer.validated_data['homework']

        today = timezone.localdate()
        sub_status = (
            HomeworkSubmission.Status.LATE
            if today > homework.due_date
            else HomeworkSubmission.Status.SUBMITTED
        )

        instance = serializer.save(student=student, status=sub_status)

        # Notify student (confirmation) & teacher
        create_notification_once(
            user,
            f"Submission Confirmed: {homework.title}",
            f"Your homework for {homework.subject.name} was submitted ({instance.get_status_display()})."
        )
        create_notification_once(
            homework.teacher.user,
            f"New Submission: {homework.title}",
            f"{student.user.get_full_name()} ({student.admission_number}) submitted '{homework.title}'."
        )

    def perform_update(self, serializer):
        user = self.request.user
        instance = self.get_object()
        if user.role != User.Role.STUDENT or instance.student.user != user:
            raise PermissionDenied("Only the submitting student can update this submission.")

        # Retain previous response note before updating
        prev_note = f"[Attempt #{instance.submission_count}]: {instance.text_response or 'File attachment'}"
        today = timezone.localdate()
        sub_status = (
            HomeworkSubmission.Status.LATE
            if today > instance.homework.due_date
            else HomeworkSubmission.Status.SUBMITTED
        )

        serializer.save(
            status=sub_status,
            resubmission_requested=False,
            submission_count=instance.submission_count + 1,
            previous_response_note=prev_note
        )

    @action(detail=True, methods=['post'])
    def review(self, request, pk=None):
        submission = self.get_object()
        user = request.user

        if user.role not in [User.Role.TEACHER, User.Role.PRINCIPAL] and not user.is_superuser:
            raise PermissionDenied("Only teachers or principals can grade submissions.")
        if user.role == User.Role.TEACHER and submission.homework.teacher.user != user:
            raise PermissionDenied("You can only review submissions for your own assignments.")

        serializer = HomeworkReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        marks = serializer.validated_data['marks_obtained']
        feedback = serializer.validated_data['teacher_feedback']

        if marks < 0 or marks > submission.homework.max_marks:
            return Response(
                {"marks_obtained": [f"Marks must be between 0 and {submission.homework.max_marks}."]},
                status=status.HTTP_400_BAD_REQUEST
            )

        submission.marks_obtained = marks
        submission.teacher_feedback = feedback
        submission.status = HomeworkSubmission.Status.REVIEWED
        submission.reviewed_by = user
        submission.reviewed_at = timezone.now()
        submission.resubmission_requested = False
        submission.save()

        # Notify student and parents
        title = f"Homework Graded: {submission.homework.title}"
        msg = f"Marks: {marks}/{submission.homework.max_marks}. Feedback: {feedback or 'Reviewed'}."
        create_notification_once(submission.student.user, title, msg)
        for sp in submission.student.student_parents.select_related('parent__user').all():
            create_notification_once(sp.parent.user, title, msg)

        AuditLog.objects.create(
            actor=user,
            action='HOMEWORK_GRADED',
            model_name='HomeworkSubmission',
            object_id=str(submission.id),
            description=f"Graded submission for {submission.student.admission_number}: {marks}/{submission.homework.max_marks}"
        )

        return Response(HomeworkSubmissionSerializer(submission, context={'request': request}).data)

    @action(detail=True, methods=['post'], url_path='request-resubmission')
    def request_resubmission(self, request, pk=None):
        submission = self.get_object()
        user = request.user

        if user.role not in [User.Role.TEACHER, User.Role.PRINCIPAL] and not user.is_superuser:
            raise PermissionDenied("Only teachers or principals can request resubmissions.")
        if user.role == User.Role.TEACHER and submission.homework.teacher.user != user:
            raise PermissionDenied("You can only review submissions for your own assignments.")

        serializer = ResubmissionRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        submission.resubmission_requested = True
        submission.teacher_feedback = serializer.validated_data['teacher_feedback']
        submission.reviewed_by = user
        submission.reviewed_at = timezone.now()
        submission.save()

        title = f"Resubmission Requested: {submission.homework.title}"
        msg = f"Your teacher requested a resubmission. Feedback: {submission.teacher_feedback}"
        create_notification_once(submission.student.user, title, msg)
        for sp in submission.student.student_parents.select_related('parent__user').all():
            create_notification_once(sp.parent.user, title, msg)

        return Response(HomeworkSubmissionSerializer(submission, context={'request': request}).data)
