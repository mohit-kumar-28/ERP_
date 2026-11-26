from decimal import Decimal
from django.db.models import Q
from rest_framework import serializers
from academics.models import TeacherAssignment
from .models import GradeScale, Exam, ExamSubject, Marks, ReportCard


class GradeScaleSerializer(serializers.ModelSerializer):
    class Meta:
        model = GradeScale
        fields = [
            'id', 'name', 'grade', 'min_percentage', 'max_percentage',
            'grade_point', 'is_passing', 'description', 'is_active'
        ]

    def validate(self, attrs):
        min_p = attrs.get('min_percentage', self.instance.min_percentage if self.instance else None)
        max_p = attrs.get('max_percentage', self.instance.max_percentage if self.instance else None)
        is_active = attrs.get('is_active', self.instance.is_active if self.instance else True)

        if min_p is not None and max_p is not None:
            if min_p > max_p:
                raise serializers.ValidationError({'min_percentage': 'Minimum percentage cannot exceed maximum percentage.'})
            if min_p < 0 or max_p > 100:
                raise serializers.ValidationError('Percentages must be between 0 and 100.')
            if is_active:
                qs = GradeScale.objects.filter(
                    is_active=True,
                    min_percentage__lte=max_p,
                    max_percentage__gte=min_p
                )
                if self.instance:
                    qs = qs.exclude(pk=self.instance.pk)
                if qs.exists():
                    raise serializers.ValidationError(
                        f"Grade boundary overlaps with existing active grade '{qs.first().grade}'."
                    )
        return attrs


class ExamSubjectSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    subject_code = serializers.CharField(source='subject.subject_code', read_only=True)
    section_name = serializers.SerializerMethodField()
    exam_name = serializers.CharField(source='exam.name', read_only=True)
    marks_status_display = serializers.CharField(source='get_marks_status_display', read_only=True)

    class Meta:
        model = ExamSubject
        fields = [
            'id', 'exam', 'exam_name', 'subject', 'subject_name', 'subject_code',
            'section', 'section_name', 'maximum_marks', 'passing_marks',
            'theory_marks', 'practical_marks', 'exam_date', 'start_time', 'end_time',
            'room_number', 'marks_status', 'marks_status_display', 'review_remarks', 'locked_at'
        ]
        read_only_fields = ['id', 'marks_status', 'review_remarks', 'locked_at']

    def get_section_name(self, obj):
        return str(obj.section) if obj.section else 'All Exam Sections'

    def validate(self, attrs):
        exam = attrs.get('exam') or (self.instance.exam if self.instance else None)
        subject = attrs.get('subject') or (self.instance.subject if self.instance else None)
        section = attrs.get('section', self.instance.section if self.instance else None)
        max_m = attrs.get('maximum_marks', self.instance.maximum_marks if self.instance else None)
        pass_m = attrs.get('passing_marks', self.instance.passing_marks if self.instance else None)
        theory_m = attrs.get('theory_marks', self.instance.theory_marks if self.instance else Decimal('0.00'))
        prac_m = attrs.get('practical_marks', self.instance.practical_marks if self.instance else Decimal('0.00'))
        exam_date = attrs.get('exam_date', self.instance.exam_date if self.instance else None)
        start_t = attrs.get('start_time', self.instance.start_time if self.instance else None)
        end_t = attrs.get('end_time', self.instance.end_time if self.instance else None)
        room = (attrs.get('room_number') or (self.instance.room_number if self.instance else '') or '').strip()

        if max_m is not None and max_m <= 0:
            raise serializers.ValidationError({'maximum_marks': 'Maximum marks must be positive.'})
        if pass_m is not None and max_m is not None and pass_m > max_m:
            raise serializers.ValidationError({'passing_marks': 'Passing marks cannot exceed maximum marks.'})
        if max_m is not None and (theory_m + prac_m) > max_m:
            raise serializers.ValidationError('Theory and practical marks combined cannot exceed maximum marks.')
        if start_t and end_t and start_t >= end_t:
            raise serializers.ValidationError({'end_time': 'End time must be after start time.'})
        if exam and exam_date and (exam_date < exam.start_date or exam_date > exam.end_date):
            raise serializers.ValidationError({'exam_date': 'Exam subject date must be within the examination schedule range.'})

        # Duplicate check
        if exam and subject:
            dup_qs = ExamSubject.objects.filter(exam=exam, subject=subject, section=section)
            if self.instance:
                dup_qs = dup_qs.exclude(pk=self.instance.pk)
            if dup_qs.exists():
                raise serializers.ValidationError('This subject is already scheduled for this exam and section.')

        # Schedule overlap check (same date + overlapping time + same section or room)
        if exam_date and start_t and end_t:
            overlap_qs = ExamSubject.objects.filter(
                exam_date=exam_date,
                start_time__lt=end_t,
                end_time__gt=start_t
            )
            if self.instance:
                overlap_qs = overlap_qs.exclude(pk=self.instance.pk)
            if section and overlap_qs.filter(Q(section=section) | Q(section__isnull=True, exam=exam)).exists():
                raise serializers.ValidationError({'start_time': 'Schedule conflict: Another exam paper is already scheduled for this section at this time.'})
            if room and overlap_qs.filter(room_number__iexact=room).exists():
                raise serializers.ValidationError({'room_number': f"Room conflict: '{room}' is already booked for another exam paper at this time."})

        return attrs


class ExamSerializer(serializers.ModelSerializer):
    academic_year_name = serializers.CharField(source='academic_year.name', read_only=True)
    section_name = serializers.SerializerMethodField()
    exam_type_display = serializers.CharField(source='get_exam_type_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    exam_subjects = ExamSubjectSerializer(many=True, read_only=True)

    class Meta:
        model = Exam
        fields = [
            'id', 'name', 'exam_type', 'exam_type_display', 'description',
            'academic_year', 'academic_year_name', 'section', 'section_name',
            'target_sections', 'start_date', 'end_date', 'status', 'status_display',
            'results_published', 'published_at', 'enable_rank', 'exam_subjects',
            'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'results_published', 'published_at', 'created_at', 'updated_at']

    def get_section_name(self, obj):
        return str(obj.section) if obj.section else 'Multiple / All Sections'

    def validate(self, attrs):
        start_d = attrs.get('start_date', self.instance.start_date if self.instance else None)
        end_d = attrs.get('end_date', self.instance.end_date if self.instance else None)
        if start_d and end_d and start_d > end_d:
            raise serializers.ValidationError({'end_date': 'Examination end date cannot be earlier than start date.'})
        return attrs


class MarksSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    subject_name = serializers.CharField(source='exam_subject.subject.name', read_only=True)
    maximum_marks = serializers.DecimalField(source='exam_subject.maximum_marks', max_digits=5, decimal_places=2, read_only=True)

    class Meta:
        model = Marks
        fields = [
            'id', 'exam_subject', 'student', 'student_name', 'admission_number',
            'subject_name', 'maximum_marks', 'marks_obtained',
            'theory_marks_obtained', 'practical_marks_obtained',
            'attendance_status', 'remarks', 'entered_by',
            'is_draft', 'is_locked', 'is_published', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'entered_by', 'is_locked', 'is_published', 'created_at', 'updated_at']

    def get_student_name(self, obj):
        return obj.student.user.get_full_name() or obj.student.user.username


class BulkMarksItemSerializer(serializers.Serializer):
    student_id = serializers.IntegerField(required=True)
    attendance_status = serializers.ChoiceField(choices=Marks.AttendanceStatus.choices, default=Marks.AttendanceStatus.PRESENT)
    marks_obtained = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, allow_null=True)
    theory_marks_obtained = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, allow_null=True)
    practical_marks_obtained = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, allow_null=True)
    remarks = serializers.CharField(max_length=255, required=False, allow_blank=True, default='')


class BulkMarksSubmitSerializer(serializers.Serializer):
    exam_subject_id = serializers.IntegerField(required=True)
    is_draft = serializers.BooleanField(default=False)
    records = BulkMarksItemSerializer(many=True, required=True)
