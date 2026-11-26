from rest_framework import serializers
from .models import Attendance
from students.models import Student
from academics.models import Section, Class


class SafeDateField(serializers.DateField):
    def to_representation(self, value):
        if hasattr(value, 'date') and callable(getattr(value, 'date')):
            value = value.date()
        return super().to_representation(value)


class AttendanceSerializer(serializers.ModelSerializer):
    date = SafeDateField(required=False)
    student_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    roll_number = serializers.CharField(source='student.roll_number', read_only=True)
    class_section_name = serializers.SerializerMethodField()
    marked_by_name = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = Attendance
        fields = [
            'id',
            'student',
            'student_name',
            'admission_number',
            'roll_number',
            'class_section_name',
            'date',
            'status',
            'status_display',
            'marked_by',
            'marked_by_name',
            'remarks',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_student_name(self, obj):
        return obj.student.user.get_full_name() or obj.student.user.username

    def get_class_section_name(self, obj):
        if obj.student and obj.student.class_section:
            return str(obj.student.class_section)
        return "Unassigned"

    def get_marked_by_name(self, obj):
        if obj.marked_by:
            return obj.marked_by.user.get_full_name() or obj.marked_by.employee_id
        return "Administration"

    def validate(self, attrs):
        student = attrs.get('student') or (self.instance.student if self.instance else None)
        date = attrs.get('date') or (self.instance.date if self.instance else None)

        if not self.instance and student and date:
            if Attendance.objects.filter(student=student, date=date).exists():
                raise serializers.ValidationError({
                    "non_field_errors": [
                        f"Attendance for student {student.admission_number} on {date} already exists."
                    ]
                })
        return attrs


class BulkStudentAttendanceItemSerializer(serializers.Serializer):
    student_id = serializers.IntegerField(required=True)
    status = serializers.ChoiceField(choices=Attendance.Status.choices, default=Attendance.Status.PRESENT)
    remarks = serializers.CharField(required=False, allow_blank=True, max_length=255, default='')


class BulkAttendanceSerializer(serializers.Serializer):
    section_id = serializers.IntegerField(required=True)
    date = serializers.DateField(required=True)
    records = BulkStudentAttendanceItemSerializer(many=True, required=True)

    def validate_section_id(self, value):
        if not Section.objects.filter(id=value).exists():
            raise serializers.ValidationError("Class section does not exist.")
        return value

    def validate(self, attrs):
        records = attrs.get('records', [])
        if not records:
            raise serializers.ValidationError({"records": "At least one student record is required."})

        # Ensure student IDs are unique in payload
        student_ids = [r['student_id'] for r in records]
        if len(student_ids) != len(set(student_ids)):
            raise serializers.ValidationError({"records": "Duplicate student IDs detected in bulk submission."})

        return attrs
