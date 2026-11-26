from django.contrib import admin
from .models import TimetableEntry


@admin.register(TimetableEntry)
class TimetableEntryAdmin(admin.ModelAdmin):
    list_display = ('section', 'day_of_week', 'period_number', 'subject', 'teacher', 'start_time', 'end_time', 'academic_year')
    list_filter = ('day_of_week', 'academic_year', 'section__academic_class', 'section')
    search_fields = ('section__name', 'subject__name', 'teacher__user__first_name', 'teacher__user__last_name')
    ordering = ('day_of_week', 'period_number')
