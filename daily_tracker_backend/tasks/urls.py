from rest_framework.routers import DefaultRouter
from .views import TaskViewSet, RoutineViewSet, CommentViewSet, UserViewSet, RegisterView, NotificationViewSet, TeamViewSet
from django.urls import path, include
from rest_framework.authtoken.views import obtain_auth_token
from rest_framework.permissions import AllowAny
from rest_framework_simplejwt.views import TokenObtainPairView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

router = DefaultRouter()
router.register('teams', TeamViewSet, basename='team')
router.register('tasks', TaskViewSet, basename='task')
router.register('routines', RoutineViewSet, basename='routine')
router.register('comments', CommentViewSet, basename='comment')
router.register('users', UserViewSet, basename='user')
router.register('notifications', NotificationViewSet, basename='notification')

urlpatterns = [
    path('schema/', SpectacularAPIView.as_view(), name='schema'),
    path('docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
     path('auth/register/', RegisterView.as_view(permission_classes=[AllowAny])),
    path('auth/token/', TokenObtainPairView.as_view(permission_classes=[AllowAny]) ),
    path('', include(router.urls)),
]