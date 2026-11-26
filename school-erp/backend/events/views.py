from datetime import datetime
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response
from academics.models import TeacherAssignment
from parents.models import StudentParent
from reports.models import AuditLog
from .models import Event, EventRegistration
from .serializers import EventSerializer, EventRegistrationSerializer
from .services import notify_event_users


def teacher_can_manage_class_events(user):
    return bool(user and user.is_authenticated and user.role == 'TEACHER' and (user.is_staff or user.has_perm('events.add_event')))


class EventPermission(permissions.BasePermission):
    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        if user.role == 'PRINCIPAL':
            return True
        if request.method in permissions.SAFE_METHODS:
            return user.role in ('TEACHER', 'STUDENT', 'PARENT')
        if view.action in ('register', 'unregister'):
            return user.role in ('STUDENT', 'PARENT', 'TEACHER')
        if user.role == 'TEACHER' and view.action in ('create', 'update', 'partial_update', 'publish', 'cancel'):
            return teacher_can_manage_class_events(user)
        return False

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.role == 'PRINCIPAL':
            return True
        if request.method in permissions.SAFE_METHODS or view.action in ('register', 'unregister'):
            return True
        if user.role == 'TEACHER' and teacher_can_manage_class_events(user):
            return obj.created_by_id == user.id and obj.audience_type == Event.AudienceType.SPECIFIC_CLASS
        return False


class EventViewSet(viewsets.ModelViewSet):
    serializer_class = EventSerializer
    permission_classes = [EventPermission]

    def get_queryset(self):
        user = self.request.user
        qs = Event.objects.filter(is_active=True).select_related(
            'target_section__academic_class', 'created_by', 'updated_by'
        ).prefetch_related('target_sections__academic_class', 'registrations')

        if user.role == 'PRINCIPAL':
            pass
        elif user.role == 'TEACHER':
            assigned_section_ids = list(
                TeacherAssignment.objects.filter(teacher__user=user).values_list('section_id', flat=True)
            )
            visible_statuses = [Event.Status.PUBLISHED, Event.Status.COMPLETED, Event.Status.CANCELLED]
            qs = qs.filter(
                Q(created_by=user) |
                (
                    Q(status__in=visible_statuses) & (
                        Q(audience_type__in=[Event.AudienceType.ALL_SCHOOL, Event.AudienceType.TEACHERS]) |
                        (
                            Q(audience_type=Event.AudienceType.SPECIFIC_CLASS) & (
                                Q(target_section_id__in=assigned_section_ids) |
                                Q(target_sections__id__in=assigned_section_ids)
                            )
                        )
                    )
                )
            ).distinct()
        elif user.role == 'STUDENT':
            student = getattr(user, 'student_profile', None)
            section_id = student.class_section_id if student else None
            visible_statuses = [Event.Status.PUBLISHED, Event.Status.COMPLETED, Event.Status.CANCELLED]
            section_q = (
                Q(audience_type=Event.AudienceType.SPECIFIC_CLASS) &
                (Q(target_section_id=section_id) | Q(target_sections__id=section_id))
            ) if section_id else Q(pk__isnull=True)
            qs = qs.filter(
                Q(status__in=visible_statuses) & (
                    Q(audience_type__in=[Event.AudienceType.ALL_SCHOOL, Event.AudienceType.STUDENTS]) |
                    section_q
                )
            ).distinct()
        elif user.role == 'PARENT':
            linked_students = StudentParent.objects.filter(parent__user=user).select_related('student')
            student_id_param = self.request.query_params.get('student_id')
            if student_id_param:
                linked_students = linked_students.filter(student_id=student_id_param)
            section_ids = [ls.student.class_section_id for ls in linked_students if ls.student.class_section_id]
            visible_statuses = [Event.Status.PUBLISHED, Event.Status.COMPLETED, Event.Status.CANCELLED]
            section_q = (
                Q(audience_type=Event.AudienceType.SPECIFIC_CLASS) &
                (Q(target_section_id__in=section_ids) | Q(target_sections__id__in=section_ids))
            ) if section_ids else Q(pk__isnull=True)
            qs = qs.filter(
                Q(status__in=visible_statuses) & (
                    Q(audience_type__in=[Event.AudienceType.ALL_SCHOOL, Event.AudienceType.PARENTS]) |
                    section_q
                )
            ).distinct()
        else:
            return Event.objects.none()

        # Filters
        params = self.request.query_params
        category = params.get('category')
        if category:
            qs = qs.filter(category=category)

        ev_status = params.get('status')
        if ev_status:
            qs = qs.filter(status=ev_status)

        section_id = params.get('section_id')
        if section_id and user.role in ('PRINCIPAL', 'TEACHER'):
            qs = qs.filter(
                Q(audience_type=Event.AudienceType.ALL_SCHOOL) |
                Q(target_section_id=section_id) |
                Q(target_sections__id=section_id)
            ).distinct()

        month = params.get('month')
        year = params.get('year')
        if month and year:
            try:
                qs = qs.filter(start_datetime__year=int(year), start_datetime__month=int(month))
            except ValueError:
                pass

        start_date = params.get('start_date')
        end_date = params.get('end_date')
        if start_date:
            qs = qs.filter(start_datetime__date__gte=start_date)
        if end_date:
            qs = qs.filter(start_datetime__date__lte=end_date)

        upcoming = params.get('upcoming')
        if upcoming and upcoming.lower() == 'true':
            qs = qs.filter(end_datetime__gte=timezone.now()).exclude(status=Event.Status.CANCELLED)

        search = params.get('search')
        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search) | Q(venue__icontains=search))

        return qs.order_by('start_datetime')

    def perform_create(self, serializer):
        with transaction.atomic():
            requested_status = serializer.validated_data.get('status', Event.Status.DRAFT)
            # Teachers cannot publish school-wide events; class-specific only
            if self.request.user.role == 'TEACHER' and serializer.validated_data.get('audience_type') != Event.AudienceType.SPECIFIC_CLASS:
                requested_status = Event.Status.DRAFT

            event = serializer.save(
                created_by=self.request.user,
                updated_by=self.request.user,
                status=requested_status,
                published_at=timezone.now() if requested_status == Event.Status.PUBLISHED else None,
            )
            AuditLog.objects.create(
                actor=self.request.user,
                action='EVENT_CREATED',
                model_name='Event',
                object_id=str(event.id),
                description=f"Created event '{event.title}' ({event.status})."
            )
            if event.status == Event.Status.PUBLISHED:
                notify_event_users(event, 'PUBLISHED', actor=self.request.user)

    def perform_update(self, serializer):
        with transaction.atomic():
            prev_status = self.get_object().status
            event = serializer.save(updated_by=self.request.user)
            AuditLog.objects.create(
                actor=self.request.user,
                action='EVENT_UPDATED',
                model_name='Event',
                object_id=str(event.id),
                description=f"Updated event '{event.title}' ({event.status})."
            )
            if prev_status != Event.Status.PUBLISHED and event.status == Event.Status.PUBLISHED:
                if not event.published_at:
                    event.published_at = timezone.now()
                    event.save(update_fields=['published_at'])
                notify_event_users(event, 'PUBLISHED', actor=self.request.user)
            elif event.status == Event.Status.PUBLISHED:
                notify_event_users(event, 'UPDATED', actor=self.request.user)

    def perform_destroy(self, instance):
        AuditLog.objects.create(
            actor=self.request.user,
            action='EVENT_DELETED',
            model_name='Event',
            object_id=str(instance.id),
            description=f"Deactivated event '{instance.title}'."
        )
        instance.is_active = False
        instance.updated_by = self.request.user
        instance.save(update_fields=['is_active', 'updated_by'])

    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        event = self.get_object()
        if request.user.role == 'TEACHER' and event.audience_type != Event.AudienceType.SPECIFIC_CLASS:
            return Response(
                {'detail': 'Teachers cannot publish school-wide events without Principal permission.'},
                status=status.HTTP_403_FORBIDDEN
            )
        if event.status == Event.Status.CANCELLED:
            return Response({'detail': 'Cancelled events cannot be published directly.'}, status=status.HTTP_400_BAD_REQUEST)

        with transaction.atomic():
            event.status = Event.Status.PUBLISHED
            if not event.published_at:
                event.published_at = timezone.now()
            event.updated_by = request.user
            event.save(update_fields=['status', 'published_at', 'updated_by'])
            notified = notify_event_users(event, 'PUBLISHED', actor=request.user)

        return Response({'detail': f'Event published. Notified {notified} users.', 'event': EventSerializer(event, context={'request': request}).data})

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        event = self.get_object()
        reason = (request.data.get('reason') or 'Cancelled by administration').strip()
        was_published = event.status == Event.Status.PUBLISHED
        with transaction.atomic():
            event.status = Event.Status.CANCELLED
            event.cancellation_reason = reason
            event.updated_by = request.user
            event.save(update_fields=['status', 'cancellation_reason', 'updated_by'])
            notified = notify_event_users(event, 'CANCELLED', actor=request.user) if was_published else 0
            if not was_published:
                AuditLog.objects.create(
                    actor=request.user,
                    action='EVENT_CANCELLED',
                    model_name='Event',
                    object_id=str(event.id),
                    description=f"Cancelled draft event '{event.title}'. Reason: {reason}"
                )
        return Response({'detail': f'Event cancelled. Notified {notified} users.', 'event': EventSerializer(event, context={'request': request}).data})

    @action(detail=True, methods=['post'])
    def complete(self, request, pk=None):
        if request.user.role != 'PRINCIPAL':
            return Response({'detail': 'Only Principal can mark events completed.'}, status=status.HTTP_403_FORBIDDEN)
        event = self.get_object()
        event.status = Event.Status.COMPLETED
        event.updated_by = request.user
        event.save(update_fields=['status', 'updated_by'])
        AuditLog.objects.create(
            actor=request.user,
            action='EVENT_COMPLETED',
            model_name='Event',
            object_id=str(event.id),
            description=f"Marked event '{event.title}' as completed."
        )
        return Response(EventSerializer(event, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def register(self, request, pk=None):
        event = self.get_object()
        if event.status != Event.Status.PUBLISHED:
            return Response({'detail': 'Registration is only open for published events.'}, status=status.HTTP_400_BAD_REQUEST)
        if not event.requires_registration:
            return Response({'detail': 'This event does not require registration.'}, status=status.HTTP_400_BAD_REQUEST)
        if event.registration_deadline and timezone.now() > event.registration_deadline:
            return Response({'detail': 'Registration deadline has passed.'}, status=status.HTTP_400_BAD_REQUEST)

        student = getattr(request.user, 'student_profile', None)
        reg, created = EventRegistration.objects.get_or_create(
            event=event,
            user=request.user,
            defaults={'student': student, 'notes': request.data.get('notes', '')}
        )
        if not created:
            return Response({'detail': 'You are already registered for this event.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response(EventRegistrationSerializer(reg).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def unregister(self, request, pk=None):
        event = self.get_object()
        deleted, _ = EventRegistration.objects.filter(event=event, user=request.user).delete()
        if not deleted:
            return Response({'detail': 'No registration found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response({'detail': 'Registration cancelled.'})

    @action(detail=True, methods=['get'])
    def registrations(self, request, pk=None):
        if request.user.role != 'PRINCIPAL':
            return Response({'detail': 'Only Principal can view event registration reports.'}, status=status.HTTP_403_FORBIDDEN)
        event = self.get_object()
        regs = event.registrations.select_related('user', 'student').all()
        return Response(EventRegistrationSerializer(regs, many=True).data)
