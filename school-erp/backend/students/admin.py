from django.contrib import admin
from .models import Student


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ('admission_number', 'get_full_name', 'class_section', 'roll_number', 'gender', 'status')
    list_filter = ('status', 'class_section__academic_class', 'class_section', 'gender')
    search_fields = ('admission_number', 'roll_number', 'user__first_name', 'user__last_name', 'user__username')
    ordering = ('admission_number',)

    @admin.display(description='Full Name')
    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.username
