from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import FeeStructureViewSet, StudentInvoiceViewSet, PaymentViewSet, FeeReportViewSet

router = DefaultRouter()
router.register(r'structures', FeeStructureViewSet, basename='fee-structure')
router.register(r'invoices', StudentInvoiceViewSet, basename='student-invoice')
router.register(r'payments', PaymentViewSet, basename='fee-payment')
router.register(r'reports', FeeReportViewSet, basename='fee-report')

urlpatterns = [
    path('', include(router.urls)),
]
