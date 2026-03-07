from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Task, Routine, RoutineHistory, Comment, User, Team, TeamMembership, Notification
from django.utils import timezone
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError


class UserSerializer(serializers.ModelSerializer):
    # Computed full_name so APIs can still show a single display name
    full_name = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = User
        # Use first_name/last_name as primary name fields; full_name is derived
        fields = ['id', 'username', 'first_name', 'last_name', 'full_name', 'email', 'role', 'department', 'photo']
        read_only_fields = ['role', 'full_name']

    def get_full_name(self, obj):
        # Uses the User.full_name property which falls back to username
        return obj.full_name

class UserProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['first_name', 'last_name', 'email', 'department', 'photo']

class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True)
    confirm_password = serializers.CharField(required=True)

    def validate(self, data):
        if data['new_password'] != data['confirm_password']:
            raise serializers.ValidationError("The new passwords don't match")
        try:
            validate_password(data['new_password'])
        except DjangoValidationError as e:
            raise serializers.ValidationError(list(e.messages))
        return data

class RoutineSerializer(serializers.ModelSerializer):
    is_due_today = serializers.SerializerMethodField(read_only=True)
    next_due_date = serializers.SerializerMethodField(read_only=True)
    is_completed_today = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Routine
        fields = [
            'id',
            'user',
            'name',
            'description',
            'date',
            'recurrence',
            'days_of_week',
            'day_of_month',
            'yearly_month',
            'yearly_day',
            'is_active',
            'last_notified_on',
            'created_at',
            'updated_at',
            'is_due_today',
            'next_due_date',
            'is_completed_today',
        ]
        read_only_fields = ['user', 'created_at', 'updated_at', 'last_notified_on', 'is_due_today', 'next_due_date', 'is_completed_today']

    def get_is_due_today(self, obj):
        try:
            return obj.is_due_on(timezone.localdate())
        except Exception:
            return False

    def get_next_due_date(self, obj):
        try:
            nxt = obj.next_due_after(timezone.localdate())
            return nxt.isoformat() if nxt else None
        except Exception:
            return None

    def get_is_completed_today(self, obj):
        today = timezone.localdate()
        completed_today_ids = self.context.get('completed_today_ids')
        if isinstance(completed_today_ids, set):
            return obj.id in completed_today_ids

        try:
            return RoutineHistory.objects.filter(
                routine=obj,
                due_date=today,
                status='completed',
            ).exists()
        except Exception:
            return False


class RoutineHistorySerializer(serializers.ModelSerializer):
    routine_name = serializers.CharField(source='routine.name', read_only=True)

    class Meta:
        model = RoutineHistory
        fields = [
            'id',
            'routine',
            'routine_name',
            'user',
            'due_date',
            'status',
            'completed_at',
            'completed_by',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'routine',
            'routine_name',
            'user',
            'completed_at',
            'completed_by',
            'created_at',
            'updated_at',
        ]


class TeamMemberSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField(read_only=True)
    role_in_team = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'full_name', 'email', 'role', 'department', 'photo', 'role_in_team']

    def get_full_name(self, obj):
        return obj.full_name

    def get_role_in_team(self, obj):
        team = self.context.get('team')
        if not team:
            return ''
        try:
            tm = TeamMembership.objects.filter(team=team, user=obj).only('role').first()
            return tm.role if tm else ''
        except Exception:
            return ''


class TeamSerializer(serializers.ModelSerializer):
    supervisor_detail = UserSerializer(source='supervisor', read_only=True)
    members_detail = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Team
        fields = ['id', 'name', 'department', 'supervisor', 'supervisor_detail', 'members', 'members_detail', 'created_at', 'updated_at']
        read_only_fields = ['created_at', 'updated_at']

    def get_members_detail(self, obj):
        members = obj.members.all()
        return TeamMemberSerializer(members, many=True, context={**self.context, 'team': obj}).data


class TeamLiteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Team
        fields = ['id', 'name', 'department', 'supervisor']

class TaskSerializer(serializers.ModelSerializer):
    user_detail = UserSerializer(source='user', read_only=True)
    created_by_detail = UserSerializer(source='created_by', read_only=True)
    assigned_by_detail = UserSerializer(source='assigned_by', read_only=True)
    team_detail = TeamLiteSerializer(source='team', read_only=True)
    subtasks = serializers.SerializerMethodField(read_only=True)

    def validate_status(self, value):
        # "missed" is reserved for automatic server-side updates when a task becomes overdue.
        if value == 'missed':
            raise serializers.ValidationError('Status "missed" is set automatically by the system.')
        return value

    def get_subtasks(self, obj):
        subtasks_qs = getattr(obj, 'subtasks', None)
        if subtasks_qs is None:
            return []

        # Keep subtask payload small; include assignee details for UI.
        return [
            {
                'id': st.id,
                'title': st.title,
                'description': st.description,
                'date': st.date,
                'start_time': st.start_time,
                'end_time': st.end_time,
                'priority': st.priority,
                'status': st.status,
                'type': st.type,
                'is_completed': st.is_completed,
                'completed_at': st.completed_at,
                'created_at': st.created_at,
                'updated_at': st.updated_at,
                'team': st.team_id,
                'parent_task': st.parent_task_id,
                'user': st.user_id,
                'user_detail': UserSerializer(st.user, context=self.context).data if st.user_id else None,
            }
            for st in subtasks_qs.all().order_by('created_at')
        ]

    class Meta:
        model = Task
        fields = [
            'id',
            'title',
            'description',
            'date',
            'start_time',
            'end_time',
            'priority',
            'status',
            'type',
            'is_completed',
            'completed_at',
            'started_at',
            'missed_at',
            'created_at',
            'updated_at',
            'routine',
            'team',
            'team_detail',
            'parent_task',
            'subtasks',
            'user',
            'created_by',
            'assigned_by',
            'user_detail',
            'created_by_detail',
            'assigned_by_detail',
        ]

        extra_kwargs = {
            # Allow supervisors/admins to create main tasks without specifying assignee;
            # TaskViewSet will assign the final user.
            'user': {'required': False, 'allow_null': True},
        }

        # These fields are managed by backend lifecycle logic
        read_only_fields = [
            'created_at',
            'updated_at',
            'is_completed',
            'started_at',
            'completed_at',
            'missed_at',
            'created_by',
            'assigned_by',
        ]

class CommentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ['id', 'task', 'user', 'comment_text', 'timestamp']
        read_only_fields = ['user', 'timestamp']

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    # Optional full_name input for convenience; will be split into first/last
    full_name = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'first_name', 'last_name', 'full_name', 'email', 'password', 'role', 'department', 'photo']

    def create(self, validated_data):
        full_name = validated_data.pop('full_name', '').strip()
        first_name = validated_data.get('first_name') or ''
        last_name = validated_data.get('last_name') or ''

        # If first_name/last_name not provided but full_name is, split it
        if full_name and not (first_name or last_name):
            parts = full_name.split(' ', 1)
            first_name = parts[0]
            if len(parts) > 1:
                last_name = parts[1]

        validated_data['first_name'] = first_name
        validated_data['last_name'] = last_name

        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            role=validated_data.get('role', 'staff'),
            department=validated_data.get('department', ''),
            photo=validated_data.get('photo', None),
            password=validated_data['password'],
        )
        return user

class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ['id', 'title', 'message', 'notification_type', 'is_read', 'created_at', 'related_task', 'related_routine']
        # Notifications are created by backend logic; API can only flip is_read
        read_only_fields = ['id', 'title', 'message', 'notification_type', 'created_at', 'related_task', 'related_routine', 'user']
