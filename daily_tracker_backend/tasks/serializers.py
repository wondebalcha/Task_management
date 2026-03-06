from django.contrib.auth import get_user_model
from rest_framework import serializers
from .models import Task, Routine, Comment, User, Notification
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
        ]
        read_only_fields = ['user', 'created_at', 'updated_at', 'last_notified_on', 'is_due_today', 'next_due_date']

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

    def validate(self, attrs):
        recurrence = attrs.get('recurrence', getattr(self.instance, 'recurrence', 'once'))

        if recurrence == 'weekly':
            days = attrs.get('days_of_week', getattr(self.instance, 'days_of_week', []))
            if not isinstance(days, list) or len(days) == 0:
                raise serializers.ValidationError({'days_of_week': 'Select at least one weekday for weekly routines.'})

        return attrs

    def create(self, validated_data):
        instance = Routine(**validated_data)
        instance.full_clean()
        instance.save()
        return instance

    def update(self, instance, validated_data):
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.full_clean()
        instance.save()
        return instance

class TaskSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = '__all__'
        # These fields are managed by the backend via signals/model logic
        read_only_fields = [
            'user',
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
