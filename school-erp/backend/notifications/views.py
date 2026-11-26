from django.utils import timezone
from rest_framework import viewsets, permissions, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Notification
from .serializers import NotificationSerializer


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    """
    User-isolated Notification Center API.
    Each authenticated user can only access and mark their own notifications.
    """
    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Notification.objects.filter(user=self.request.user)

        notif_type = self.request.query_params.get('notification_type') or self.request.query_params.get('type')
        if notif_type:
            qs = qs.filter(notification_type=notif_type.upper())

        is_read = self.request.query_params.get('is_read')
        if is_read is not None and is_read != '':
            read_bool = is_read.lower() in ['true', '1', 'yes']
            qs = qs.filter(is_read=read_bool)

        return qs

    @action(detail=False, methods=['get'], url_path='unread-count')
    def unread_count(self, request):
        count = Notification.objects.filter(user=request.user, is_read=False).count()
        return Response({'unread_count': count}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['patch', 'post'], url_path='read')
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        if not notification.is_read:
            notification.is_read = True
            notification.read_at = timezone.now()
            notification.save(update_fields=['is_read', 'read_at'])
        return Response(NotificationSerializer(notification).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=['post'], url_path='mark-all-read')
    def mark_all_read(self, request):
        now = timezone.now()
        updated = Notification.objects.filter(user=request.user, is_read=False).update(
            is_read=True,
            read_at=now
        )
        return Response({
            'detail': f'Marked {updated} notifications as read.',
            'updated_count': updated
        }, status=status.HTTP_200_OK)
