from rest_framework import viewsets, permissions, generics, status, serializers
from django.db.models import Count, Q
from .models import Task, Routine, RoutineHistory, Comment, User, Team, TeamMembership, Notification
from .serializers import (
    TaskSerializer,
    RoutineSerializer,
    RoutineHistorySerializer,
    CommentSerializer,
    UserSerializer,
    RegisterSerializer,
    UserProfileUpdateSerializer,
    ChangePasswordSerializer,
    NotificationSerializer,
    TeamSerializer,
    TeamMemberSerializer,
)
from rest_framework.response import Response
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.exceptions import PermissionDenied
from django.utils import timezone
from datetime import date
from django.core.files.base import ContentFile
import base64


class TeamViewSet(viewsets.ModelViewSet):
    serializer_class = TeamSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Team.objects.none()

        role = getattr(user, 'role', 'staff')
        if role == 'admin':
            return Team.objects.all()
        if role == 'supervisor':
            return Team.objects.filter(supervisor=user)

        return Team.objects.filter(members=user)

    def perform_create(self, serializer):
        actor = self.request.user
        role = getattr(actor, 'role', 'staff')
        if role == 'supervisor':
            serializer.save(supervisor=actor)
        else:
            serializer.save()

    @action(detail=True, methods=['get'])
    def members(self, request, pk=None):
        team = self.get_object()
        members = team.members.all().order_by('username')
        data = TeamMemberSerializer(members, many=True, context={**self.get_serializer_context(), 'team': team}).data
        return Response({'results': data})

    @action(detail=True, methods=['post'], url_path='members/add')
    def add_member(self, request, pk=None):
        team = self.get_object()
        actor = request.user
        role = getattr(actor, 'role', 'staff')
        if role not in ['admin', 'supervisor']:
            return Response({'detail': 'Not allowed.'}, status=status.HTTP_403_FORBIDDEN)
        if role == 'supervisor' and team.supervisor_id != actor.id:
            return Response({'detail': 'Not allowed.'}, status=status.HTTP_403_FORBIDDEN)

        user_id = request.data.get('user_id')
        if not user_id:
            return Response({'user_id': ['user_id is required.']}, status=status.HTTP_400_BAD_REQUEST)

        try:
            member = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return Response({'user_id': ['User not found.']}, status=status.HTTP_400_BAD_REQUEST)

        team.members.add(member)
        role_in_team = (request.data.get('role') or '').strip()
        TeamMembership.objects.update_or_create(team=team, user=member, defaults={'role': role_in_team})

        return self.members(request, pk=pk)

    @action(detail=True, methods=['post'], url_path='members/remove')
    def remove_member(self, request, pk=None):
        team = self.get_object()
        actor = request.user
        role = getattr(actor, 'role', 'staff')
        if role not in ['admin', 'supervisor']:
            return Response({'detail': 'Not allowed.'}, status=status.HTTP_403_FORBIDDEN)
        if role == 'supervisor' and team.supervisor_id != actor.id:
            return Response({'detail': 'Not allowed.'}, status=status.HTTP_403_FORBIDDEN)

        user_id = request.data.get('user_id')
        if not user_id:
            return Response({'user_id': ['user_id is required.']}, status=status.HTTP_400_BAD_REQUEST)

        team.members.remove(user_id)
        TeamMembership.objects.filter(team=team, user_id=user_id).delete()
        return self.members(request, pk=pk)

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

    def _completed_today_ids_for(self, routines):
        today = timezone.localdate()
        routine_ids = [r.id for r in routines]
        if not routine_ids:
            return set()
        return set(
            RoutineHistory.objects.filter(
                routine_id__in=routine_ids,
                due_date=today,
                status='completed',
            ).values_list('routine_id', flat=True)
        )

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())

        page = self.paginate_queryset(queryset)
        routines = page if page is not None else list(queryset)

        completed_today_ids = self._completed_today_ids_for(routines)
        serializer = self.get_serializer(
            routines,
            many=True,
            context={**self.get_serializer_context(), 'completed_today_ids': completed_today_ids},
        )

        if page is not None:
            return self.get_paginated_response(serializer.data)
        return Response(serializer.data)

    def retrieve(self, request, *args, **kwargs):
        routine = self.get_object()
        completed_today_ids = self._completed_today_ids_for([routine])
        serializer = self.get_serializer(
            routine,
            context={**self.get_serializer_context(), 'completed_today_ids': completed_today_ids},
        )
        return Response(serializer.data)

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

        completed_today_ids = self._completed_today_ids_for(due_routines)
        serializer = self.get_serializer(
            due_routines,
            many=True,
            context={**self.get_serializer_context(), 'completed_today_ids': completed_today_ids},
        )
        return Response({'results': serializer.data, 'created_notifications': created_count})

    @action(detail=True, methods=['get'], url_path='history')
    def history(self, request, pk=None):
        routine = self.get_object()
        user = request.user

        role = getattr(user, 'role', 'staff')
        if role not in ['admin', 'supervisor'] and routine.user_id != user.id:
            return Response({'detail': 'Not allowed.'}, status=status.HTTP_403_FORBIDDEN)

        qs = RoutineHistory.objects.filter(routine=routine).order_by('-due_date', '-created_at')
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = RoutineHistorySerializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = RoutineHistorySerializer(qs, many=True)
        return Response({'results': serializer.data})

    @action(detail=False, methods=['get'], url_path='history')
    def history_all(self, request):
        """Return routine history across all routines visible to the requester."""
        routines_qs = self.get_queryset()
        qs = (
            RoutineHistory.objects
            .filter(routine__in=routines_qs)
            .select_related('routine')
            .order_by('-due_date', '-created_at')
        )
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = RoutineHistorySerializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = RoutineHistorySerializer(qs, many=True)
        return Response({'results': serializer.data})

    @action(detail=True, methods=['post'], url_path='complete')
    def complete(self, request, pk=None):
        routine = self.get_object()
        user = request.user

        role = getattr(user, 'role', 'staff')
        if role not in ['admin', 'supervisor'] and routine.user_id != user.id:
            return Response({'detail': 'Not allowed.'}, status=status.HTTP_403_FORBIDDEN)

        due_date_str = request.data.get('date') or request.query_params.get('date')
        due_date = timezone.localdate() if not due_date_str else None

        if due_date_str:
            try:
                due_date = date.fromisoformat(str(due_date_str))
            except Exception:
                return Response({'date': ['Invalid date. Use YYYY-MM-DD.']}, status=status.HTTP_400_BAD_REQUEST)

        today = timezone.localdate()
        if due_date > today:
            return Response({'date': ['Cannot complete a future occurrence.']}, status=status.HTTP_400_BAD_REQUEST)

        if not routine.is_due_on(due_date):
            return Response({'date': ['This routine is not due on that date.']}, status=status.HTTP_400_BAD_REQUEST)

        history, _created = RoutineHistory.objects.update_or_create(
            routine=routine,
            due_date=due_date,
            defaults={
                'user': routine.user,
                'status': 'completed',
                'completed_at': timezone.now(),
                'completed_by': user,
            },
        )

        # Return updated routine including computed completion flag
        completed_today_ids = self._completed_today_ids_for([routine])
        routine_data = RoutineSerializer(
            routine,
            context={**self.get_serializer_context(), 'completed_today_ids': completed_today_ids},
        ).data
        history_data = RoutineHistorySerializer(history).data
        return Response({'routine': routine_data, 'history': history_data}, status=status.HTTP_200_OK)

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
        qs = (
            Task.objects.for_user_or_team(user)
            .select_related('user', 'created_by', 'assigned_by', 'team', 'parent_task')
            .prefetch_related('subtasks', 'subtasks__user')
        )

        team_id = self.request.query_params.get('team') or self.request.query_params.get('team_id')
        if team_id:
            qs = qs.filter(team_id=team_id)

        user_id = self.request.query_params.get('user') or self.request.query_params.get('user_id')
        if user_id:
            qs = qs.filter(user_id=user_id)

        parent_id = self.request.query_params.get('parent_task')
        if parent_id is not None and parent_id != '':
            qs = qs.filter(parent_task_id=parent_id)

        main_only = self.request.query_params.get('main_only')
        if str(main_only).lower() in ['1', 'true', 'yes']:
            qs = qs.filter(parent_task__isnull=True)

        # Automatically mark overdue, incomplete tasks as missed.
        # This is server-controlled; clients are not allowed to set status='missed'.
        now = timezone.now()
        qs.overdue().update(
            status='missed',
            missed_at=now,
            is_completed=False,
            updated_at=now,
        )

        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        actor = request.user
        actor_role = getattr(actor, 'role', 'staff')

        assignee = serializer.validated_data.get('user')
        if actor_role not in ['admin', 'supervisor'] or assignee is None:
            assignee = actor
        elif actor_role == 'supervisor':
            # supervisors can assign only within their org scope; enforced by team membership checks below
            pass

        team = serializer.validated_data.get('team')
        parent_task = serializer.validated_data.get('parent_task')

        if parent_task:
            # Derive team from parent when not explicitly provided
            if team is None:
                team = parent_task.team
            elif parent_task.team_id and team.id != parent_task.team_id:
                raise serializers.ValidationError({'team': ['Team must match parent task team.']})

        if team:
            # Enforce membership for subtasks and for assigning to someone else.
            must_be_team_member = bool(parent_task) or assignee.id != actor.id
            if must_be_team_member and not team.members.filter(id=assignee.id).exists():
                raise serializers.ValidationError({'user': ['Assignee must be a member of the selected team.']})
            if actor_role == 'supervisor' and team.supervisor_id != actor.id:
                return Response({'team': ['Not allowed for this team.']}, status=status.HTTP_403_FORBIDDEN)

        task = serializer.save(user=assignee, team=team, created_by=actor, assigned_by=actor)
        headers = self.get_success_headers(serializer.data)
        return Response(self.get_serializer(task).data, status=status.HTTP_201_CREATED, headers=headers)

    def perform_update(self, serializer):
        actor = self.request.user
        actor_role = getattr(actor, 'role', 'staff')
        instance = serializer.instance

        assignee = serializer.validated_data.get('user', instance.user)
        if actor_role not in ['admin', 'supervisor'] and assignee.id != actor.id:
            raise PermissionDenied('Not allowed.')

        team = serializer.validated_data.get('team', instance.team)
        parent_task = serializer.validated_data.get('parent_task', instance.parent_task)

        if parent_task:
            if team is None:
                team = parent_task.team
            elif parent_task.team_id and team and team.id != parent_task.team_id:
                raise serializers.ValidationError({'team': ['Team must match parent task team.']})

        if team:
            must_be_team_member = bool(parent_task) or assignee.id != actor.id
            if must_be_team_member and not team.members.filter(id=assignee.id).exists():
                raise serializers.ValidationError({'user': ['Assignee must be a member of the selected team.']})
            if actor_role == 'supervisor' and team.supervisor_id != actor.id:
                raise PermissionDenied('Not allowed.')

        user_changed = 'user' in serializer.validated_data and assignee.id != instance.user_id
        serializer.save(team=team, assigned_by=(actor if user_changed else instance.assigned_by))

    @action(detail=False, methods=['get'], url_path='main')
    def main_tasks(self, request):
        qs = self.get_queryset().filter(parent_task__isnull=True)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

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
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(qs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def history(self, request):
        today = date.today()
        qs = self.get_queryset().filter(date__lt=today)
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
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

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Return simple aggregate counts for dashboard stat cards.

        Uses `get_queryset()` so role/team visibility and auto-missed logic apply.
        """
        qs = self.get_queryset()
        data = qs.aggregate(
            total=Count('id'),
            completed=Count('id', filter=Q(status='completed')),
            in_progress=Count('id', filter=Q(status='in_progress')),
            overdue=Count('id', filter=Q(status='missed')),
        )
        return Response(data)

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