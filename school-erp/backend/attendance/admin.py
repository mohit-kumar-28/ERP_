from django.contrib import admin
from .models import Attendance


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    list_display = ('student', 'date', 'status', 'marked_by', 'created_at')
    list_filter = ('status', 'date', 'student__class_section')
    search_fields = ('student__admission_number', 'student__user__first_name', 'student__user__last_name', 'remarks')
    date_hierarchy = 'date'
