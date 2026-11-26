from django.utils import timezone
from rest_framework import serializers
from academics.models import TeacherAssignment
from .models import Homework, HomeworkSubmission


class SafeDateField(serializers.DateField):
    def to_representation(self, value):
        if hasattr(value, 'date') and callable(getattr(value, 'date')):
            value = value.date()
        return super().to_representation(value)


class HomeworkSubmissionSerializer(serializers.ModelSerializer):
    student_name = serializers.SerializerMethodField()
    admission_number = serializers.CharField(source='student.admission_number', read_only=True)
    roll_number = serializers.CharField(source='student.roll_number', read_only=True)
    homework_title = serializers.CharField(source='homework.title', read_only=True)
    homework_max_marks = serializers.IntegerField(source='homework.max_marks', read_only=True)
    homework_due_date = SafeDateField(source='homework.due_date', read_only=True)
    subject_name = serializers.CharField(source='homework.subject.name', read_only=True)
    reviewed_by_name = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = HomeworkSubmission
        fields = [
            'id',
            'homework',
            'homework_title',
            'homework_max_marks',
            'homework_due_date',
            'subject_name',
            'student',
            'student_name',
            'admission_number',
            'roll_number',
            'text_response',
            'attachment',
            'status',
            'status_display',
            'marks_obtained',
            'teacher_feedback',
            'reviewed_by',
            'reviewed_by_name',
            'reviewed_at',
            'resubmission_requested',
            'submission_count',
            'previous_response_note',
            'submitted_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'student',
            'status',
            'marks_obtained',
            'teacher_feedback',
            'reviewed_by',
            'reviewed_at',
            'resubmission_requested',
            'submission_count',
            'previous_response_note',
            'submitted_at',
            'updated_at',
        ]

    def get_student_name(self, obj):
        return obj.student.user.get_full_name() or obj.student.user.username

    def get_reviewed_by_name(self, obj):
        if obj.reviewed_by:
            return obj.reviewed_by.get_full_name() or obj.reviewed_by.username
        return None

    def validate(self, attrs):
        request = self.context.get('request')
        homework = attrs.get('homework') or (self.instance.homework if self.instance else None)
        text_response = attrs.get('text_response', self.instance.text_response if self.instance else None)
        attachment = attrs.get('attachment', self.instance.attachment if self.instance else None)

        if homework:
            if not homework.is_published:
                raise serializers.ValidationError({"homework": "Cannot submit to an unpublished assignment."})

            if not homework.allow_text_submission and text_response:
                raise serializers.ValidationError({"text_response": "Text submissions are disabled for this assignment."})

            if not homework.allow_file_submission and 'attachment' in attrs and attrs['attachment']:
                raise serializers.ValidationError({"attachment": "File uploads are disabled for this assignment."})

            if not text_response and not attachment:
                raise serializers.ValidationError("Please provide either a text response or an attachment file.")

        # Check student membership and duplicate prevention on create
        if not self.instance and request and hasattr(request.user, 'student_profile'):
            student = request.user.student_profile
            if homework.section != student.class_section:
                raise serializers.ValidationError({"homework": "This assignment does not belong to your class section."})

            if HomeworkSubmission.objects.filter(homework=homework, student=student).exists():
                raise serializers.ValidationError({
                    "non_field_errors": ["You have already submitted this assignment. Use update/resubmit if permitted."]
                })

        # Check resubmission rules on update
        if self.instance and request and hasattr(request.user, 'student_profile'):
            hw = self.instance.homework
            today = timezone.localdate()
            can_resubmit = hw.allow_resubmission or self.instance.resubmission_requested
            if today > hw.due_date and not can_resubmit:
                raise serializers.ValidationError(
                    "The deadline has passed and resubmissions are not enabled for this assignment."
                )
            if self.instance.status == HomeworkSubmission.Status.REVIEWED and not can_resubmit:
                raise serializers.ValidationError(
                    "This submission has already been reviewed and locked by the teacher."
                )

        return attrs


class HomeworkReviewSerializer(serializers.Serializer):
    marks_obtained = serializers.DecimalField(max_digits=6, decimal_places=2, required=True)
    teacher_feedback = serializers.CharField(required=False, allow_blank=True, default='')


class ResubmissionRequestSerializer(serializers.Serializer):
    teacher_feedback = serializers.CharField(required=True, min_length=3)


class HomeworkSerializer(serializers.ModelSerializer):
    assigned_date = SafeDateField(required=False)
    due_date = SafeDateField()
    teacher_name = serializers.SerializerMethodField()
    subject_name = serializers.CharField(source='subject.name', read_only=True)
    subject_code = serializers.CharField(source='subject.subject_code', read_only=True)
    class_section_name = serializers.SerializerMethodField()
    submission_stats = serializers.SerializerMethodField()
    my_submission = serializers.SerializerMethodField()

    class Meta:
        model = Homework
        fields = [
            'id',
            'teacher',
            'teacher_name',
            'section',
            'class_section_name',
            'subject',
            'subject_name',
            'subject_code',
            'title',
            'description',
            'instructions',
            'assigned_date',
            'due_date',
            'max_marks',
            'allow_file_submission',
            'allow_text_submission',
            'allow_resubmission',
            'is_published',
            'attachment',
            'submission_stats',
            'my_submission',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'teacher', 'created_at', 'updated_at']

    def get_teacher_name(self, obj):
        return obj.teacher.user.get_full_name() or obj.teacher.employee_id

    def get_class_section_name(self, obj):
        return str(obj.section) if obj.section else "N/A"

    def get_submission_stats(self, obj):
        total_students = obj.section.students.filter(status='ACTIVE').count()
        submissions = obj.submissions.all()
        submitted = submissions.filter(status=HomeworkSubmission.Status.SUBMITTED).count()
        late = submissions.filter(status=HomeworkSubmission.Status.LATE).count()
        reviewed = submissions.filter(status=HomeworkSubmission.Status.REVIEWED).count()
        total_turned_in = submitted + late + reviewed
        pending = max(0, total_students - total_turned_in)
        return {
            'total_students': total_students,
            'submitted': submitted,
            'late': late,
            'reviewed': reviewed,
            'pending': pending,
            'turned_in': total_turned_in,
        }

    def get_my_submission(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None

        student = None
        if hasattr(request.user, 'student_profile'):
            student = request.user.student_profile
        elif request.query_params.get('student_id') and request.user.role == 'PARENT':
            stu_id = request.query_params.get('student_id')
            link = request.user.parent_profile.parent_students.filter(student_id=stu_id).first()
            student = link.student if link else None

        if not student:
            return None

        sub = obj.submissions.filter(student=student).first()
        if not sub:
            return {
                'status': 'PENDING',
                'status_display': 'Pending',
                'marks_obtained': None,
                'teacher_feedback': None,
            }
        return HomeworkSubmissionSerializer(sub, context=self.context).data

    def validate(self, attrs):
        assigned_date = attrs.get('assigned_date') or (self.instance.assigned_date if self.instance else timezone.localdate())
        due_date = attrs.get('due_date') or (self.instance.due_date if self.instance else None)
        max_marks = attrs.get('max_marks') or (self.instance.max_marks if self.instance else 100)

        if assigned_date and due_date and due_date < assigned_date:
            raise serializers.ValidationError({'due_date': 'Due date cannot be earlier than assigned date.'})
        if max_marks <= 0:
            raise serializers.ValidationError({'max_marks': 'Maximum marks must be greater than zero.'})

        request = self.context.get('request')
        section = attrs.get('section') or (self.instance.section if self.instance else None)
        subject = attrs.get('subject') or (self.instance.subject if self.instance else None)

        if request and request.user.role == 'TEACHER':
            teacher = getattr(request.user, 'teacher_profile', None)
            if not teacher:
                raise serializers.ValidationError("Teacher profile not found.")
            is_assigned = TeacherAssignment.objects.filter(
                teacher=teacher,
                section=section,
                subject=subject
            ).exists()
            is_class_teacher = section and section.academic_class.class_teacher == teacher
            if not is_assigned and not is_class_teacher:
                raise serializers.ValidationError(
                    "You are not authorized to assign homework for this subject and class section."
                )

        return attrs
