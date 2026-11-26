from rest_framework import serializers
from .models import AcademicYear, Class, Section, Subject, TeacherAssignment


class AcademicYearSerializer(serializers.ModelSerializer):
    class Meta:
        model = AcademicYear
        fields = ['id', 'name', 'start_date', 'end_date', 'is_active']

    def validate(self, attrs):
        start_date = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end_date = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        if start_date and end_date and start_date >= end_date:
            raise serializers.ValidationError({"end_date": "Academic year end date must be after start date."})
        return attrs


class SectionSerializer(serializers.ModelSerializer):
    class_name = serializers.CharField(source='academic_class.name', read_only=True)
    academic_year_name = serializers.CharField(source='academic_class.academic_year.name', read_only=True)
    student_count = serializers.IntegerField(source='students.count', read_only=True)
    class_teacher_name = serializers.SerializerMethodField()

    class Meta:
        model = Section
        fields = [
            'id',
            'academic_class',
            'class_name',
            'academic_year_name',
            'name',
            'student_count',
            'class_teacher_name',
        ]

    def get_class_teacher_name(self, obj):
        teacher = obj.academic_class.class_teacher
        if teacher:
            return teacher.user.get_full_name() or teacher.user.username
        return "Unassigned"


class ClassSerializer(serializers.ModelSerializer):
    academic_year_name = serializers.CharField(source='academic_year.name', read_only=True)
    class_teacher_name = serializers.SerializerMethodField()
    sections = serializers.SerializerMethodField()
    total_students = serializers.SerializerMethodField()

    class Meta:
        model = Class
        fields = [
            'id',
            'name',
            'academic_year',
            'academic_year_name',
            'class_teacher',
            'class_teacher_name',
            'sections',
            'total_students',
        ]

    def get_class_teacher_name(self, obj):
        if obj.class_teacher:
            return obj.class_teacher.user.get_full_name() or obj.class_teacher.user.username
        return "Not Assigned"

    def get_sections(self, obj):
        return [
            {
                'id': s.id,
                'name': s.name,
                'student_count': s.students.count()
            }
            for s in obj.sections.all()
        ]

    def get_total_students(self, obj):
        return sum(s.students.count() for s in obj.sections.all())


class SubjectSerializer(serializers.ModelSerializer):
    assigned_teachers_count = serializers.SerializerMethodField()

    class Meta:
        model = Subject
        fields = ['id', 'name', 'subject_code', 'assigned_teachers_count']

    def get_assigned_teachers_count(self, obj):
        return obj.teacher_assignments.values('teacher').distinct().count()

    def validate_subject_code(self, value):
        code = value.strip().upper()
        qs = Subject.objects.filter(subject_code__iexact=code)
        if self.instance:
            qs = qs.exclude(id=self.instance.id)
        if qs.exists():
            raise serializers.ValidationError("A subject with this subject code already exists.")
        return code


class TeacherAssignmentSerializer(serializers.ModelSerializer):
    teacher_name = serializers.SerializerMethodField()
    teacher_employee_id = serializers.CharField(source='teacher.employee_id', read_only=True)
    section_name = serializers.CharField(source='section.name', read_only=True)
    class_name = serializers.CharField(source='section.academic_class.name', read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    subject_code = serializers.CharField(source='subject.subject_code', read_only=True)
    academic_year_name = serializers.CharField(source='academic_year.name', read_only=True)

    class Meta:
        model = TeacherAssignment
        fields = [
            'id',
            'teacher',
            'teacher_name',
            'teacher_employee_id',
            'section',
            'section_name',
            'class_name',
            'subject',
            'subject_name',
            'subject_code',
            'academic_year',
            'academic_year_name',
        ]

    def get_teacher_name(self, obj):
        return obj.teacher.user.get_full_name() or obj.teacher.user.username

    def validate(self, attrs):
        teacher = attrs.get('teacher', getattr(self.instance, 'teacher', None))
        section = attrs.get('section', getattr(self.instance, 'section', None))
        subject = attrs.get('subject', getattr(self.instance, 'subject', None))
        academic_year = attrs.get('academic_year', getattr(self.instance, 'academic_year', None))

        qs = TeacherAssignment.objects.filter(
            teacher=teacher,
            section=section,
            subject=subject,
            academic_year=academic_year
        )
        if self.instance:
            qs = qs.exclude(id=self.instance.id)
        if qs.exists():
            raise serializers.ValidationError("This teacher is already assigned to this subject and section for this academic year.")
        return attrs
