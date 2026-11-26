from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ('username', 'email', 'first_name', 'last_name', 'role', 'phone_number', 'is_active', 'date_joined')
    list_filter = ('role', 'is_active', 'is_staff', 'date_joined')
    search_fields = ('username', 'first_name', 'last_name', 'email', 'phone_number')
    ordering = ('-date_joined',)
    fieldsets = UserAdmin.fieldsets + (
        ('School ERP Role & Profile', {
            'fields': ('role', 'phone_number'),
        }),
    )
    add_fieldsets = UserAdmin.add_fieldsets + (
        ('School ERP Role & Profile', {
            'fields': ('role', 'phone_number'),
        }),
    )
