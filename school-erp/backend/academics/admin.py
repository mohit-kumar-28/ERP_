from django.contrib import admin
from .models import AcademicYear, Class, Section, Subject, TeacherAssignment


@admin.register(AcademicYear)
class AcademicYearAdmin(admin.ModelAdmin):
    list_display = ('name', 'start_date', 'end_date', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('name',)


@admin.register(Class)
class ClassAdmin(admin.ModelAdmin):
    list_display = ('name', 'academic_year', 'class_teacher')
    list_filter = ('academic_year',)
    search_fields = ('name',)


@admin.register(Section)
class SectionAdmin(admin.ModelAdmin):
    list_display = ('name', 'academic_class')
    list_filter = ('academic_class__academic_year', 'academic_class')
    search_fields = ('name', 'academic_class__name')


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ('name', 'subject_code')
    search_fields = ('name', 'subject_code')


@admin.register(TeacherAssignment)
class TeacherAssignmentAdmin(admin.ModelAdmin):
    list_display = ('teacher', 'subject', 'section', 'academic_year')
    list_filter = ('academic_year', 'subject')
    search_fields = ('teacher__user__first_name', 'teacher__user__last_name', 'subject__name', 'section__name')
