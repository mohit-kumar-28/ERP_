import os
from django.db.models import Q
from django.http import FileResponse
from django.utils import timezone
from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied

from accounts.models import User
from academics.models import Section, TeacherAssignment
from reports.models import AuditLog

from .models import Notice
from .serializers import NoticeSerializer
from .services import publish_notice_and_notify


class NoticePermission(permissions.BasePermission):
    """
    Principal: Full access school-wide.
    Teacher: Create/Edit/Delete own class-specific notices; read school/relevant notices.
    Student & Parent: Safe read-only access to scoped published, non-expired notices.
    """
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
            if request.method in permissions.SAFE_METHODS:
                return True
            return obj.posted_by == user

        return request.method in permissions.SAFE_METHODS


class NoticeViewSet(viewsets.ModelViewSet):
    serializer_class = NoticeSerializer
    permission_classes = [NoticePermission]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['title', 'description', 'posted_by__first_name', 'posted_by__last_name']
    ordering_fields = ['published_at', 'created_at', 'priority', 'is_pinned']
    ordering = ['-is_pinned', '-published_at']

    def get_queryset(self):
        user = self.request.user
        now = timezone.now()

        qs = Notice.objects.select_related(
            'posted_by',
            'target_section__academic_class'
        ).prefetch_related('target_sections__academic_class').all()

        # Filters
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category=category.upper())

        priority = self.request.query_params.get('priority')
        if priority:
            qs = qs.filter(priority=priority.upper())

        audience = self.request.query_params.get('audience_type')
        if audience:
            qs = qs.filter(audience_type=audience.upper())

        is_published = self.request.query_params.get('is_published')
        if is_published is not None and is_published != '':
            qs = qs.filter(is_published=is_published.lower() in ['true', '1'])

        if user.role == User.Role.PRINCIPAL or user.is_superuser:
            return qs

        # Non-principals only see active, published, non-expired notices (plus teachers see own drafts)
        active_published_q = Q(is_active=True, is_published=True) & (
            Q(expiry_date__isnull=True) | Q(expiry_date__gt=now)
        )

        if user.role == User.Role.TEACHER:
            teacher = getattr(user, 'teacher_profile', None)
            allowed_sec_ids = set()
            if teacher:
                allowed_sec_ids = set(
                    Section.objects.filter(academic_class__class_teacher=teacher).values_list('id', flat=True)
                ) | set(
                    TeacherAssignment.objects.filter(teacher=teacher).values_list('section_id', flat=True)
                )
            teacher_visible = active_published_q & (
                Q(audience_type__in=[Notice.AudienceType.ALL_SCHOOL, Notice.AudienceType.TEACHERS]) |
                Q(audience_type=Notice.AudienceType.SPECIFIC_CLASS, target_section_id__in=allowed_sec_ids) |
                Q(audience_type=Notice.AudienceType.SPECIFIC_CLASS, target_sections__id__in=allowed_sec_ids)
            )
            return qs.filter(Q(posted_by=user) | teacher_visible).distinct()

        if user.role == User.Role.STUDENT:
            student = getattr(user, 'student_profile', None)
            sec_id = student.class_section_id if student else None
            student_q = Q(audience_type__in=[Notice.AudienceType.ALL_SCHOOL, Notice.AudienceType.STUDENTS])
            if sec_id:
                student_q |= Q(audience_type=Notice.AudienceType.SPECIFIC_CLASS, target_section_id=sec_id)
                student_q |= Q(audience_type=Notice.AudienceType.SPECIFIC_CLASS, target_sections__id=sec_id)
            return qs.filter(active_published_q & student_q).distinct()

        if user.role == User.Role.PARENT:
            parent = getattr(user, 'parent_profile', None)
            student_id = self.request.query_params.get('student_id')
            sec_ids = set()
            if parent:
                links = parent.parent_students.select_related('student')
                if student_id:
                    links = links.filter(student_id=student_id)
                sec_ids = {l.student.class_section_id for l in links if l.student.class_section_id}

            parent_q = Q(audience_type__in=[Notice.AudienceType.ALL_SCHOOL, Notice.AudienceType.PARENTS])
            if sec_ids:
                parent_q |= Q(audience_type=Notice.AudienceType.SPECIFIC_CLASS, target_section_id__in=sec_ids)
                parent_q |= Q(audience_type=Notice.AudienceType.SPECIFIC_CLASS, target_sections__id__in=sec_ids)
            return qs.filter(active_published_q & parent_q).distinct()

        return qs.none()

    def perform_create(self, serializer):
        scheduled_for = serializer.validated_data.get('scheduled_for')
        is_published = serializer.validated_data.get('is_published', True)

        # Scheduled future notices must not be published before their scheduled_for timestamp
        if scheduled_for and scheduled_for > timezone.now():
            is_published = False

        instance = serializer.save(posted_by=self.request.user, is_published=is_published)

        if instance.is_published:
            publish_notice_and_notify(instance, actor=self.request.user)
        else:
            AuditLog.objects.create(
                actor=self.request.user,
                action='NOTICE_DRAFT_SAVED',
                model_name='Notice',
                object_id=str(instance.id),
                description=f"Saved draft/scheduled notice '{instance.title}'."
            )

    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.is_published and not instance.notification_sent:
            publish_notice_and_notify(instance, actor=self.request.user)
        else:
            AuditLog.objects.create(
                actor=self.request.user,
                action='NOTICE_UPDATED',
                model_name='Notice',
                object_id=str(instance.id),
                description=f"Updated notice '{instance.title}'."
            )

    def perform_destroy(self, instance):
        title = instance.title
        obj_id = instance.id
        super().perform_destroy(instance)
        AuditLog.objects.create(
            actor=self.request.user,
            action='NOTICE_DELETED',
            model_name='Notice',
            object_id=str(obj_id),
            description=f"Deleted notice '{title}'."
        )

    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        notice = self.get_object()
        if request.user.role == User.Role.TEACHER and notice.posted_by != request.user:
            raise PermissionDenied("You can only publish your own notices.")
        sent_count = publish_notice_and_notify(notice, actor=request.user)
        return Response({
            'detail': f'Notice published successfully ({sent_count} notifications dispatched).',
            'is_published': True,
            'sent_count': sent_count
        })

    @action(detail=True, methods=['post'])
    def pin(self, request, pk=None):
        if request.user.role != User.Role.PRINCIPAL and not request.user.is_superuser:
            raise PermissionDenied("Only Principal can pin or unpin notices.")
        notice = self.get_object()
        notice.is_pinned = not notice.is_pinned
        notice.save(update_fields=['is_pinned'])
        return Response({
            'detail': f"Notice {'pinned' if notice.is_pinned else 'unpinned'}.",
            'is_pinned': notice.is_pinned
        })

    @action(detail=True, methods=['get'])
    def download(self, request, pk=None):
        """
        Authenticated, RBAC-scoped attachment download endpoint.
        """
        notice = self.get_object()
        if not notice.attachment:
            return Response({'detail': 'No attachment available.'}, status=status.HTTP_404_NOT_FOUND)
        return FileResponse(
            notice.attachment.open('rb'),
            as_attachment=True,
            filename=os.path.basename(notice.attachment.name)
        )
