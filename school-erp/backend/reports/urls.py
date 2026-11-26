from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ReportsViewSet, AuditLogViewSet, DashboardSummaryViewSet

router = DefaultRouter()
router.register(r'analytics', ReportsViewSet, basename='reports-analytics')
router.register(r'audit-logs', AuditLogViewSet, basename='audit-log')
router.register(r'dashboard', DashboardSummaryViewSet, basename='dashboard-summary')

urlpatterns = [
    path('', include(router.urls)),
]
