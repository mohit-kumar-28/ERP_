from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import GradeScaleViewSet, ExamViewSet, ExamSubjectViewSet, MarksViewSet, ResultViewSet

router = DefaultRouter()
router.register(r'grades', GradeScaleViewSet, basename='grade-scale')
router.register(r'subjects', ExamSubjectViewSet, basename='exam-subject')
router.register(r'marks', MarksViewSet, basename='exam-marks')
router.register(r'results', ResultViewSet, basename='exam-results')
router.register(r'', ExamViewSet, basename='exam')

urlpatterns = [
    path('', include(router.urls)),
]
