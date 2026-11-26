from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import HomeworkViewSet, HomeworkSubmissionViewSet

router = DefaultRouter()
# Register 'submissions' BEFORE root '' so /api/homework/submissions/ matches first
router.register(r'submissions', HomeworkSubmissionViewSet, basename='homework-submission')
router.register(r'', HomeworkViewSet, basename='homework')

urlpatterns = [
    path('', include(router.urls)),
]
