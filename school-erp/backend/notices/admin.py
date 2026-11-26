from django.contrib import admin
from .models import Notice


@admin.register(Notice)
class NoticeAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'priority', 'audience_type', 'is_published', 'is_pinned', 'published_at')
    list_filter = ('category', 'priority', 'audience_type', 'is_published', 'is_pinned')
    search_fields = ('title', 'description', 'posted_by__username')
    date_hierarchy = 'published_at'
