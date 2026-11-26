from django.utils import timezone
from rest_framework import serializers
from accounts.models import User
from academics.models import Section, TeacherAssignment
from .models import Notice


class NoticeSerializer(serializers.ModelSerializer):
    posted_by_name = serializers.SerializerMethodField()
    posted_by_role = serializers.CharField(source='posted_by.role', read_only=True)
    audience_display = serializers.CharField(source='get_audience_type_display', read_only=True)
    category_display = serializers.CharField(source='get_category_display', read_only=True)
    priority_display = serializers.CharField(source='get_priority_display', read_only=True)
    target_section_name = serializers.SerializerMethodField()
    target_sections_names = serializers.SerializerMethodField()
    is_expired = serializers.SerializerMethodField()

    class Meta:
        model = Notice
        fields = [
            'id',
            'title',
            'description',
            'category',
            'category_display',
            'priority',
            'priority_display',
            'posted_by',
            'posted_by_name',
            'posted_by_role',
            'audience_type',
            'audience_display',
            'target_section',
            'target_section_name',
            'target_sections',
            'target_sections_names',
            'attachment',
            'is_pinned',
            'is_published',
            'scheduled_for',
            'published_at',
            'expiry_date',
            'is_expired',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'posted_by', 'created_at', 'updated_at']

    def get_posted_by_name(self, obj):
        return obj.posted_by.get_full_name() or obj.posted_by.username

    def get_target_section_name(self, obj):
        return str(obj.target_section) if obj.target_section else None

    def get_target_sections_names(self, obj):
        names = [str(s) for s in obj.target_sections.all()]
        if obj.target_section and str(obj.target_section) not in names:
            names.insert(0, str(obj.target_section))
        return names

    def get_is_expired(self, obj):
        if obj.expiry_date:
            return timezone.now() > obj.expiry_date
        return False

    def validate(self, attrs):
        request = self.context.get('request')
        audience_type = attrs.get('audience_type', self.instance.audience_type if self.instance else Notice.AudienceType.ALL_SCHOOL)
        target_section = attrs.get('target_section', self.instance.target_section if self.instance else None)
        target_sections = attrs.get('target_sections', None)
        scheduled_for = attrs.get('scheduled_for', self.instance.scheduled_for if self.instance else None)
        expiry_date = attrs.get('expiry_date', self.instance.expiry_date if self.instance else None)

        if expiry_date and scheduled_for and expiry_date <= scheduled_for:
            raise serializers.ValidationError({'expiry_date': 'Expiry date must be later than scheduled publication time.'})

        if audience_type == Notice.AudienceType.SPECIFIC_CLASS:
            has_sections = bool(target_section) or (target_sections is not None and len(target_sections) > 0) or (
                self.instance and self.instance.target_sections.exists()
            )
            if not has_sections:
                raise serializers.ValidationError({
                    'target_sections': 'At least one target class section is required when audience is Specific Class.'
                })

        # Teacher RBAC validation
        if request and request.user.role == User.Role.TEACHER:
            if audience_type != Notice.AudienceType.SPECIFIC_CLASS:
                raise serializers.ValidationError({
                    'audience_type': 'Teachers can only publish notices for their assigned class sections.'
                })

            teacher = getattr(request.user, 'teacher_profile', None)
            if not teacher:
                raise serializers.ValidationError('Teacher profile not found.')

            allowed_section_ids = set(
                Section.objects.filter(academic_class__class_teacher=teacher).values_list('id', flat=True)
            ) | set(
                TeacherAssignment.objects.filter(teacher=teacher).values_list('section_id', flat=True)
            )

            requested_ids = set()
            if target_section:
                requested_ids.add(target_section.id)
            if target_sections:
                requested_ids.update(s.id for s in target_sections)

            unauthorized = requested_ids - allowed_section_ids
            if unauthorized:
                raise serializers.ValidationError({
                    'target_sections': 'You are not authorized to publish notices for unassigned class sections.'
                })

        return attrs
