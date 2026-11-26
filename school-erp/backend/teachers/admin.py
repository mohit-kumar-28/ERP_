from django.contrib import admin
from .models import Teacher


@admin.register(Teacher)
class TeacherAdmin(admin.ModelAdmin):
    list_display = ('employee_id', 'get_full_name', 'designation', 'qualification', 'joining_date')
    search_fields = ('employee_id', 'user__first_name', 'user__last_name', 'user__username', 'phone_number')
    list_filter = ('designation', 'joining_date')

    @admin.display(description='Full Name')
    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.username
