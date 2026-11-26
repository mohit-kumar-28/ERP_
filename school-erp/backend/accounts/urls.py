from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    LoginView,
    LogoutView,
    UserProfileView,
    ChangePasswordView,
    ParentChildrenView,
    PrincipalUserManagementViewSet,
)

router = DefaultRouter()
router.register(r'users', PrincipalUserManagementViewSet, basename='principal-users')

urlpatterns = [
    path('login/', LoginView.as_view(), name='auth_login'),
    path('logout/', LogoutView.as_view(), name='auth_logout'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('me/', UserProfileView.as_view(), name='user_profile'),
    path('change-password/', ChangePasswordView.as_view(), name='change_password'),
    path('parent/children/', ParentChildrenView.as_view(), name='parent_children'),
    path('', include(router.urls)),
]
