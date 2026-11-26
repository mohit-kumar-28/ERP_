from django.contrib import admin
from .models import GradeScale, Exam, ExamSubject, Marks, ReportCard


class ExamSubjectInline(admin.TabularInline):
    model = ExamSubject
    extra = 1


@admin.register(GradeScale)
class GradeScaleAdmin(admin.ModelAdmin):
    list_display = ('grade', 'min_percentage', 'max_percentage', 'grade_point', 'is_passing', 'is_active')
    list_filter = ('is_active', 'is_passing')


@admin.register(Exam)
class ExamAdmin(admin.ModelAdmin):
    list_display = ('name', 'exam_type', 'academic_year', 'section', 'start_date', 'end_date', 'status', 'results_published')
    list_filter = ('academic_year', 'exam_type', 'status', 'results_published')
    search_fields = ('name',)
    inlines = [ExamSubjectInline]


@admin.register(ExamSubject)
class ExamSubjectAdmin(admin.ModelAdmin):
    list_display = ('exam', 'subject', 'section', 'maximum_marks', 'passing_marks', 'exam_date', 'marks_status')
    list_filter = ('exam__academic_year', 'subject', 'marks_status')
    search_fields = ('exam__name', 'subject__name')


@admin.register(Marks)
class MarksAdmin(admin.ModelAdmin):
    list_display = ('student', 'exam_subject', 'attendance_status', 'marks_obtained', 'entered_by', 'is_locked', 'is_published')
    list_filter = ('attendance_status', 'is_locked', 'is_published', 'exam_subject__exam')
    search_fields = ('student__admission_number', 'student__user__first_name', 'student__user__last_name')


@admin.register(ReportCard)
class ReportCardAdmin(admin.ModelAdmin):
    list_display = ('exam', 'student', 'is_published', 'published_at')
    list_filter = ('is_published', 'exam')
