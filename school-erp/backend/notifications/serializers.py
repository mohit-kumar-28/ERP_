from rest_framework import serializers
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    type_display = serializers.CharField(source='get_notification_type_display', read_only=True)

    class Meta:
        model = Notification
        fields = [
            'id',
            'title',
            'message',
            'notification_type',
            'type_display',
            'related_object_id',
            'target_url',
            'is_read',
            'read_at',
            'created_at',
        ]
        read_only_fields = ['id', 'title', 'message', 'notification_type', 'related_object_id', 'target_url', 'created_at']
