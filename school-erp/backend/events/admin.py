from django.contrib import admin
from .models import Event, EventRegistration


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'status', 'audience_type', 'start_datetime', 'end_datetime', 'venue', 'is_active', 'created_by')
    list_filter = ('category', 'status', 'audience_type', 'is_active', 'start_datetime')
    search_fields = ('title', 'description', 'venue', 'organizer', 'created_by__username')
    date_hierarchy = 'start_datetime'


@admin.register(EventRegistration)
class EventRegistrationAdmin(admin.ModelAdmin):
    list_display = ('event', 'user', 'student', 'registered_at')
    list_filter = ('registered_at',)
    search_fields = ('event__title', 'user__username', 'student__admission_number')
