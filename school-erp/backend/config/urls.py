"""
URL configuration for School ERP config project.
"""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path('admin/', admin.site.urls),

    # Authentication & Accounts API
    path('api/auth/', include('accounts.urls')),
    path('api/accounts/', include('accounts.urls')),

    # Phase 6 Core Academic & Entity Management APIs
    path('api/academics/', include('academics.urls')),
    path('api/teachers/', include('teachers.urls')),
    path('api/students/', include('students.urls')),
    path('api/parents/', include('parents.urls')),

    # Phase 7 Attendance Management API
    path('api/attendance/', include('attendance.urls')),

    # Phase 8 Timetable Management API
    path('api/timetable/', include('timetable.urls')),

    # Phase 9 Homework & Assignment Management API
    path('api/homework/', include('homework.urls')),

    # Phase 10 Notice Board & Notification Center APIs
    path('api/notices/', include('notices.urls')),
    path('api/notifications/', include('notifications.urls')),

    # Phase 11 Fee Management API
    path('api/fees/', include('fees.urls')),

    # Phase 12 Examination & Results API
    path('api/examinations/', include('examinations.urls')),

    # Phase 13 Transport Management API
    path('api/transport/', include('transport.urls')),

    # Phase 14 Events & Reports Management APIs
    path('api/events/', include('events.urls')),
    path('api/reports/', include('reports.urls')),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
