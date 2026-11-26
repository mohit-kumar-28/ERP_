from django.contrib import admin
from .models import Homework, HomeworkSubmission


@admin.register(Homework)
class HomeworkAdmin(admin.ModelAdmin):
    list_display = ('title', 'subject', 'section', 'teacher', 'assigned_date', 'due_date', 'max_marks', 'is_published')
    list_filter = ('subject', 'section__academic_class', 'due_date', 'is_published')
    search_fields = ('title', 'description', 'teacher__user__first_name', 'subject__name')
    date_hierarchy = 'due_date'


@admin.register(HomeworkSubmission)
class HomeworkSubmissionAdmin(admin.ModelAdmin):
    list_display = ('homework', 'student', 'status', 'marks_obtained', 'submitted_at', 'reviewed_at')
    list_filter = ('status', 'homework__subject')
    search_fields = ('homework__title', 'student__admission_number', 'student__user__first_name')
