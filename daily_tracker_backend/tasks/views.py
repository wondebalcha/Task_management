from rest_framework import viewsets, permissions, generics, status
from django.db.models import Count, Q
from .models import Task, Routine, Comment, User, Notification
from .serializers import (
    TaskSerializer,
    RoutineSerializer,
    CommentSerializer,
    UserSerializer,
    RegisterSerializer,
    UserProfileUpdateSerializer,
    ChangePasswordSerializer,
    NotificationSerializer,
)
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from django.utils import timezone
from datetime import date
from django.core.files.base import ContentFile
import base64

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        if self.action == 'change_password':
            return ChangePasswordSerializer
        elif self.action == 'update_profile':
            return UserProfileUpdateSerializer
        elif self.action == 'upload_photo':
            return UserProfileUpdateSerializer
        return super().get_serializer_class()

    @action(detail=False, methods=['get', 'put'], permission_classes=[permissions.IsAuthenticated])
    def profile(self, request):
        if request.method == 'GET':
            serializer = self.get_serializer(request.user)
            return Response(serializer.data)
        elif request.method == 'PUT':
            serializer = UserProfileUpdateSerializer(request.user, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(serializer.data)

    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def change_password(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        user = request.user
        if not user.check_password(serializer.validated_data['old_password']):
            return Response(
                {"old_password": ["Wrong password."]}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        return Response({"status": "password changed"})

    @action(detail=False, methods=['put'], permission_classes=[permissions.IsAuthenticated], url_path='profile/photo')
    def upload_photo(self, request):
        user = request.user
        if 'photo' not in request.FILES:
            return Response(
                {"photo": ["No photo file provided."]}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        photo_file = request.FILES['photo']
        user.photo.save(photo_file.name, photo_file)
        user.save()
        
        serializer = self.get_serializer(user)
        return Response(serializer.data)
class RoutineViewSet(viewsets.ModelViewSet):
    serializer_class = RoutineSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        role = getattr(user, 'role', 'staff')
        if role in ['admin', 'supervisor']:
            return Routine.objects.all()
        # Only filter if user is authenticated and is a User instance
        if hasattr(user, 'routines'):
            return user.routines.all()
        if user.is_authenticated and isinstance(user, User):
            return Routine.objects.filter(user=user)
        return Routine.objects.none()

    def perform_create(self, serializer):
        user = User.objects.get(pk=self.request.user.pk)
        serializer.save(user=user)

    @action(detail=False, methods=['get'], url_path='due_today')
    def due_today(self, request):
        """Return routines due today for the authenticated user and create notifications.

        Dedupe is enforced per routine per day using Routine.last_notified_on.
        """
        user = request.user
        if not user.is_authenticated:
            return Response({'results': [], 'created_notifications': 0})

        today = timezone.localdate()
        qs = Routine.objects.filter(user=user, is_active=True)

        due_routines = []
        created_count = 0
        for routine in qs:
            if not routine.is_due_on(today):
                continue
            due_routines.append(routine)

            if routine.last_notified_on == today:
                continue

            Notification.objects.create(
                user=user,
                notification_type='routine_due',
                title=f"Routine Due: {routine.name}",
                message=routine.description or f"Your routine '{routine.name}' is due today.",
                related_routine=routine,
            )
            routine.last_notified_on = today
            routine.save(update_fields=['last_notified_on'])
            created_count += 1

        serializer = self.get_serializer(due_routines, many=True)
        return Response({'results': serializer.data, 'created_notifications': created_count})

    @action(detail=False, methods=['get'])
    def report(self, request):
        qs = self.get_queryset().values('date').annotate(count=Count('id')).order_by('date')
        return Response(list(qs))

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        """Use Task manager helper so roles/teams are enforced at model level."""
        user = self.request.user
        if not user.is_authenticated:
            return Task.objects.none()
        return Task.objects.for_user_or_team(user)

    def perform_create(self, serializer):
        """Ensure ownership and assignment metadata are set from the request user."""
        user = User.objects.get(pk=self.request.user.pk)
        serializer.save(user=user, created_by=user, assigned_by=user)

    @action(detail=False, methods=['get'])
    def report(self, request):
        # Example: return number of tasks per day for the user
        qs = self.get_queryset().values('date').annotate(count=Count('id')).order_by('date')
        return Response(list(qs))

    @action(detail=True, methods=['post'])
    def mark_completed(self, request, pk=None):
        task = self.get_object()
        task.status = 'completed'
        task.is_completed = True
        task.completed_at = timezone.now()
        task.save()
        serializer = self.get_serializer(task)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def today(self, request):
        today = date.today()
        qs = self.get_queryset().filter(date=today)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def history(self, request):
        today = date.today()
        qs = self.get_queryset().filter(date__lt=today)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def team(self, request):
        user = self.request.user
        if getattr(user, 'role', 'staff') in ['admin', 'supervisor']:
            qs = Task.objects.for_user_or_team(user)
            serializer = self.get_serializer(qs, many=True)
            return Response(serializer.data)
        return Response([])

    @action(detail=False, methods=['get'])
    def summary(self, request):
        user = self.request.user
        if getattr(user, 'role', 'staff') in ['admin', 'supervisor']:
            qs = Task.objects.for_user_or_team(user).values('user__username').annotate(
                total=Count('id'),
                completed=Count('id', filter=Q(status='completed')),
                missed=Count('id', filter=Q(status='missed')),
            )
            return Response(list(qs))
        return Response([])

# class CommentViewSet(viewsets.ModelViewSet):
#     serializer_class = CommentSerializer
#     permission_classes = [permissions.IsAuthenticated]

#     def get_queryset(self):
#         return Comment.objects.all()

#     def perform_create(self, serializer):
#         serializer.save(user=self.request.user)
#         return Comment.objects.all()
#     def perform_create(self, serializer):
#         user = get_user(self.request)
#         serializer.save(user=user)

class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        # Show comments only for tasks visible to the current user
        user = self.request.user
        if not user.is_authenticated:
            return Comment.objects.none()
        visible_tasks = Task.objects.for_user_or_team(user)
        return Comment.objects.filter(task__in=visible_tasks)

    def perform_create(self, serializer):
        # Simplified and correct version
        serializer.save(user=self.request.user)


class NotificationViewSet(viewsets.ModelViewSet):
    """Notifications for the authenticated user with mark-read helpers."""

    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Notification.objects.none()
        # Manager already optimizes with select_related
        return Notification.objects.filter(user=user)

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save(update_fields=['is_read'])
        serializer = self.get_serializer(notification)
        return Response(serializer.data)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        qs = self.get_queryset()
        updated = qs.update(is_read=True)
        return Response({'updated': updated})