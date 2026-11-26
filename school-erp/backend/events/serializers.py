from django.utils import timezone
from rest_framework import serializers
from academics.models import Section, TeacherAssignment
from .models import Event, EventRegistration


class EventRegistrationSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    full_name = serializers.SerializerMethodField()
    role = serializers.CharField(source='user.role', read_only=True)
    student_admission_number = serializers.CharField(source='student.admission_number', read_only=True, default=None)

    class Meta:
        model = EventRegistration
        fields = [
            'id', 'event', 'user', 'username', 'full_name', 'role',
            'student', 'student_admission_number', 'notes', 'registered_at'
        ]
        read_only_fields = ['id', 'user', 'registered_at']

    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.username


class EventSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    audience_display = serializers.CharField(source='get_audience_type_display', read_only=True)
    created_by_name = serializers.SerializerMethodField()
    updated_by_name = serializers.SerializerMethodField()
    target_section_name = serializers.SerializerMethodField()
    target_section_ids = serializers.PrimaryKeyRelatedField(
        source='target_sections',
        queryset=Section.objects.all(),
        many=True,
        required=False
    )
    target_section_names = serializers.SerializerMethodField()
    registration_count = serializers.SerializerMethodField()
    is_registered = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = [
            'id', 'title', 'description', 'category', 'category_display',
            'start_datetime', 'end_datetime', 'venue', 'organizer',
            'audience_type', 'audience_display',
            'target_section', 'target_section_name',
            'target_section_ids', 'target_section_names',
            'attachment', 'requires_registration', 'registration_deadline',
            'status', 'status_display', 'cancellation_reason',
            'published_at', 'reminder_sent',
            'created_by', 'created_by_name', 'updated_by', 'updated_by_name',
            'is_active', 'created_at', 'updated_at',
            'registration_count', 'is_registered',
        ]
        read_only_fields = ['id', 'created_by', 'updated_by', 'published_at', 'reminder_sent', 'created_at', 'updated_at']

    def get_created_by_name(self, obj):
        return obj.created_by.get_full_name() or obj.created_by.username if obj.created_by else None

    def get_updated_by_name(self, obj):
        return obj.updated_by.get_full_name() or obj.updated_by.username if obj.updated_by else None

    def get_target_section_name(self, obj):
        return str(obj.target_section) if obj.target_section else None

    def get_target_section_names(self, obj):
        names = [str(s) for s in obj.target_sections.all()]
        if obj.target_section and str(obj.target_section) not in names:
            names.insert(0, str(obj.target_section))
        return names

    def get_registration_count(self, obj):
        return obj.registrations.count()

    def get_is_registered(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.registrations.filter(user=request.user).exists()

    def validate(self, attrs):
        start_dt = attrs.get('start_datetime', getattr(self.instance, 'start_datetime', None))
        end_dt = attrs.get('end_datetime', getattr(self.instance, 'end_datetime', None))
        req_reg = attrs.get('requires_registration', getattr(self.instance, 'requires_registration', False))
        reg_deadline = attrs.get('registration_deadline', getattr(self.instance, 'registration_deadline', None))
        audience = attrs.get('audience_type', getattr(self.instance, 'audience_type', Event.AudienceType.ALL_SCHOOL))
        target_section = attrs.get('target_section', getattr(self.instance, 'target_section', None))
        target_sections = attrs.get('target_sections', None)

        if start_dt and end_dt and end_dt <= start_dt:
            raise serializers.ValidationError({'end_datetime': 'Event end date and time must be after start date and time.'})

        if req_reg and reg_deadline and start_dt and reg_deadline > start_dt:
            raise serializers.ValidationError({'registration_deadline': 'Registration deadline cannot be after event start time.'})

        if audience == Event.AudienceType.SPECIFIC_CLASS:
            existing_multi = self.instance.target_sections.exists() if (self.instance and target_sections is None) else False
            if not target_section and not target_sections and not existing_multi:
                raise serializers.ValidationError({
                    'target_section': 'At least one target class section is required for class-specific events.'
                })

        request = self.context.get('request')
        if request and request.user.is_authenticated and request.user.role == 'TEACHER':
            if audience != Event.AudienceType.SPECIFIC_CLASS:
                raise serializers.ValidationError({
                    'audience_type': 'Teachers can only create class-specific events for their assigned sections.'
                })
            # Verify assigned sections
            assigned_ids = set(
                TeacherAssignment.objects.filter(teacher__user=request.user).values_list('section_id', flat=True)
            )
            requested_ids = set()
            if target_section:
                requested_ids.add(target_section.id)
            if target_sections:
                requested_ids.update(s.id for s in target_sections)
            if not requested_ids or not requested_ids.issubset(assigned_ids):
                raise serializers.ValidationError({
                    'target_section': 'You can only target class sections assigned to you.'
                })

        return attrs
