from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    VehicleViewSet,
    DriverViewSet,
    TransportRouteViewSet,
    TransportStopViewSet,
    StudentTransportViewSet,
    TransportReportViewSet,
)

router = DefaultRouter()
router.register(r'vehicles', VehicleViewSet, basename='vehicle')
router.register(r'drivers', DriverViewSet, basename='driver')
router.register(r'routes', TransportRouteViewSet, basename='transport-route')
router.register(r'stops', TransportStopViewSet, basename='transport-stop')
router.register(r'allocations', StudentTransportViewSet, basename='student-transport')
router.register(r'reports', TransportReportViewSet, basename='transport-report')

urlpatterns = [
    path('', include(router.urls)),
]
