from django.contrib import admin
from .models import Parent, StudentParent


class StudentParentInline(admin.TabularInline):
    model = StudentParent
    extra = 1


@admin.register(Parent)
class ParentAdmin(admin.ModelAdmin):
    list_display = ('get_full_name', 'phone_number', 'occupation')
    search_fields = ('user__first_name', 'user__last_name', 'user__username', 'phone_number', 'occupation')
    inlines = [StudentParentInline]

    @admin.display(description='Full Name')
    def get_full_name(self, obj):
        return obj.user.get_full_name() or obj.user.username


@admin.register(StudentParent)
class StudentParentAdmin(admin.ModelAdmin):
    list_display = ('student', 'parent', 'relationship', 'is_primary_contact')
    list_filter = ('relationship', 'is_primary_contact')
    search_fields = ('student__admission_number', 'student__user__first_name', 'parent__user__first_name')
