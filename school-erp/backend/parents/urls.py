from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import ParentViewSet, StudentParentViewSet

router = DefaultRouter()
router.register(r'relations', StudentParentViewSet, basename='student-parent-relation')
router.register(r'', ParentViewSet, basename='parent')

urlpatterns = [
    path('', include(router.urls)),
]
