from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from .models import TimetableEntry
from academics.models import Section, Subject, AcademicYear, TeacherAssignment
from teachers.models import Teacher


class SafeTimeField(serializers.TimeField):
    def to_representation(self, value):
        if hasattr(value, 'strftime'):
            return value.strftime('%H:%M')
        return super().to_representation(value)


def validate_timetable_conflicts(data, instance_id=None):
    """
    Validates:
    1. Time interval (end_time > start_time)
    2. Lecture requires subject and teacher
    3. Teacher assignment existence (TeacherAssignment model)
    4. Class-section overlapping time conflict
    5. Teacher overlapping time conflict
    6. Room overlapping time conflict
    """
    errors = {}

    start_time = data.get('start_time')
    end_time = data.get('end_time')
    day_of_week = data.get('day_of_week')
    academic_year = data.get('academic_year')
    section = data.get('section')
    teacher = data.get('teacher')
    subject = data.get('subject')
    room_number = (data.get('room_number') or '').strip()
    entry_type = data.get('entry_type', TimetableEntry.EntryType.LECTURE)

    # 1. Time range check
    if start_time and end_time and start_time >= end_time:
        errors['end_time'] = ["Period end time must be later than start time."]

    # 2. Lecture period validation
    if entry_type == TimetableEntry.EntryType.LECTURE:
        if not subject:
            errors['subject'] = ["Subject is required for regular lecture periods."]
        if not teacher:
            errors['teacher'] = ["Assigned teacher is required for regular lecture periods."]

        # 3. Teacher assignment validation
        if teacher and subject and section and academic_year:
            t_id = teacher.id if hasattr(teacher, 'id') else teacher
            s_id = subject.id if hasattr(subject, 'id') else subject
            sec_id = section.id if hasattr(section, 'id') else section
            ay_id = academic_year.id if hasattr(academic_year, 'id') else academic_year

            has_assignment = TeacherAssignment.objects.filter(
                teacher_id=t_id,
                subject_id=s_id,
                section_id=sec_id,
                academic_year_id=ay_id
            ).exists()
            if not has_assignment:
                errors['teacher'] = [
                    f"Teacher is not officially assigned to teach this subject for {section.name if hasattr(section, 'name') else 'this section'} in the selected academic cycle. "
                    "Please create a Teacher Assignment record first."
                ]

    # Check time overlap
    # overlap condition: existing.start_time < new.end_time AND existing.end_time > new.start_time
    from django.db.models import Q
    overlap_filter = Q(
        day_of_week=day_of_week,
        academic_year=academic_year,
        start_time__lt=end_time,
        end_time__gt=start_time
    )

    # 4. Class-section conflict
    if section and day_of_week and start_time and end_time and academic_year:
        sec_overlap_qs = TimetableEntry.objects.filter(overlap_filter, section=section)
        if instance_id:
            sec_overlap_qs = sec_overlap_qs.exclude(id=instance_id)
        if sec_overlap_qs.exists():
            conflict = sec_overlap_qs.first()
            subject_title = conflict.subject.name if conflict.subject else (conflict.title or conflict.get_entry_type_display())
            errors['section'] = [
                f"Class conflict: Section {conflict.section} already has '{subject_title}' "
                f"scheduled during {conflict.start_time.strftime('%H:%M')}–{conflict.end_time.strftime('%H:%M')}."
            ]

    # 5. Teacher conflict
    if teacher and day_of_week and start_time and end_time and academic_year:
        t_id = teacher.id if hasattr(teacher, 'id') else teacher
        t_overlap_qs = TimetableEntry.objects.filter(overlap_filter, teacher_id=t_id)
        if instance_id:
            t_overlap_qs = t_overlap_qs.exclude(id=instance_id)
        if t_overlap_qs.exists():
            conflict = t_overlap_qs.first()
            errors['teacher'] = [
                f"Teacher conflict: {conflict.teacher} is already teaching {conflict.section} "
                f"during {conflict.start_time.strftime('%H:%M')}–{conflict.end_time.strftime('%H:%M')}."
            ]

    # 6. Room conflict
    if room_number and day_of_week and start_time and end_time and academic_year:
        room_overlap_qs = TimetableEntry.objects.filter(overlap_filter, room_number__iexact=room_number)
        if instance_id:
            room_overlap_qs = room_overlap_qs.exclude(id=instance_id)
        if room_overlap_qs.exists():
            conflict = room_overlap_qs.first()
            errors['room_number'] = [
                f"Room conflict: Room '{room_number}' is already allocated to {conflict.section} "
                f"during {conflict.start_time.strftime('%H:%M')}–{conflict.end_time.strftime('%H:%M')}."
            ]

    if errors:
        raise ValidationError(errors)


class TimetableEntrySerializer(serializers.ModelSerializer):
    start_time = SafeTimeField()
    end_time = SafeTimeField()

    # Nested display helpers
    subject_name = serializers.SerializerMethodField()
    subject_code = serializers.CharField(source='subject.subject_code', read_only=True)
    teacher_name = serializers.SerializerMethodField()
    teacher_employee_id = serializers.CharField(source='teacher.employee_id', read_only=True)
    section_name = serializers.CharField(source='section.name', read_only=True)
    class_name = serializers.CharField(source='section.academic_class.name', read_only=True)
    class_section_name = serializers.SerializerMethodField()
    academic_year_name = serializers.CharField(source='academic_year.name', read_only=True)
    day_name = serializers.CharField(source='get_day_of_week_display', read_only=True)
    entry_type_display = serializers.CharField(source='get_entry_type_display', read_only=True)

    class Meta:
        model = TimetableEntry
        fields = [
            'id',
            'academic_year',
            'academic_year_name',
            'section',
            'section_name',
            'class_name',
            'class_section_name',
            'subject',
            'subject_name',
            'subject_code',
            'teacher',
            'teacher_name',
            'teacher_employee_id',
            'entry_type',
            'entry_type_display',
            'title',
            'day_of_week',
            'day_name',
            'period_number',
            'start_time',
            'end_time',
            'room_number',
            'is_published',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_subject_name(self, obj):
        if obj.subject:
            return obj.subject.name
        return obj.title or obj.get_entry_type_display()

    def get_teacher_name(self, obj):
        if obj.teacher:
            return obj.teacher.user.get_full_name() or obj.teacher.employee_id
        return None

    def get_class_section_name(self, obj):
        if obj.section:
            return f"{obj.section.academic_class.name} - {obj.section.name}"
        return "N/A"

    def validate(self, attrs):
        # Merge with existing instance data for partial updates
        data = dict(attrs)
        if self.instance:
            for field in ['section', 'subject', 'teacher', 'day_of_week', 'start_time', 'end_time', 'room_number', 'academic_year', 'entry_type']:
                if field not in data:
                    data[field] = getattr(self.instance, field)

        validate_timetable_conflicts(data, instance_id=self.instance.id if self.instance else None)
        return attrs


class TimetableValidationSerializer(serializers.Serializer):
    """
    Used by /api/timetable/validate/ to perform pre-flight conflict checks.
    """
    id = serializers.IntegerField(required=False, allow_null=True)
    section_id = serializers.IntegerField(required=True)
    academic_year_id = serializers.IntegerField(required=True)
    day_of_week = serializers.ChoiceField(choices=TimetableEntry.DayOfWeek.choices, required=True)
    period_number = serializers.IntegerField(required=True)
    start_time = serializers.TimeField(required=True)
    end_time = serializers.TimeField(required=True)
    subject_id = serializers.IntegerField(required=False, allow_null=True)
    teacher_id = serializers.IntegerField(required=False, allow_null=True)
    room_number = serializers.CharField(required=False, allow_blank=True, max_length=50)
    entry_type = serializers.ChoiceField(choices=TimetableEntry.EntryType.choices, default=TimetableEntry.EntryType.LECTURE)
    title = serializers.CharField(required=False, allow_blank=True, max_length=100)


class CopyTimetableSerializer(serializers.Serializer):
    """
    Used by /api/timetable/copy-section/
    """
    source_section_id = serializers.IntegerField(required=True)
    target_section_id = serializers.IntegerField(required=True)
    academic_year_id = serializers.IntegerField(required=True)
    overwrite = serializers.BooleanField(default=False)
