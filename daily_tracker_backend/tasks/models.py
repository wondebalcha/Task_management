from django.db import models
from django.contrib.auth.models import AbstractUser, Group, Permission
from django.utils import timezone
from django.core.exceptions import ValidationError
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
import datetime
from typing import Optional


# ----------------------------
# Custom QuerySets / Managers
# ----------------------------

class TaskQuerySet(models.QuerySet):
    """Reusable helpers for task queries (active/overdue/visibility).

    Keeping this logic here keeps views/serializers thin and encourages reuse.
    """

    def active(self):
        # Tasks that are not finished or explicitly missed
        return self.exclude(status__in=["completed", "missed"])

    def overdue(self):
        """Tasks that should have been finished already but are still active."""
        today = timezone.localdate()
        now = timezone.now().time()
        return self.active().filter(
            models.Q(date__lt=today)
            | models.Q(date=today, end_time__lt=now)
        )

    def for_user_or_team(self, user):
        """Tasks visible to the given user based on hierarchy/team.

        - Staff: only their own tasks.
        - Supervisors: their own + direct reports + team members.
        - Admins: all tasks.
        """
        role = getattr(user, "role", "staff")
        if role == "admin":
            # Admins see all tasks
            return self.all()
        if role == "supervisor":
            # Supervisors see their own + direct reports + team members
            return self.filter(
                models.Q(user=user)
                | models.Q(user__supervisor=user)
                | models.Q(user__teams__supervisor=user)
            ).distinct()

        # Staff: only their own tasks
        return self.filter(user=user)


class TaskManager(models.Manager):
    """Default manager that uses TaskQuerySet and select_related for speed."""

    def get_queryset(self):
        return (
            TaskQuerySet(self.model, using=self._db)
            .select_related("user", "assigned_by", "created_by", "routine")
        )

    def active(self):
        return self.get_queryset().active()

    def overdue(self):
        return self.get_queryset().overdue()

    def for_user_or_team(self, user):
        return self.get_queryset().for_user_or_team(user)


class NotificationQuerySet(models.QuerySet):
    """Query helpers for notifications (unread / by user)."""

    def unread(self):
        return self.filter(is_read=False)

    def for_user(self, user):
        return self.filter(user=user)


class NotificationManager(models.Manager):
    """Manager that exposes NotificationQuerySet helpers with select_related."""

    def get_queryset(self):
        return (
            NotificationQuerySet(self.model, using=self._db)
            .select_related("user", "related_task", "related_routine")
        )

    def unread_for_user(self, user):
        return self.get_queryset().for_user(user).unread()


class User(AbstractUser):
    """Custom user model with role and optional supervisor for hierarchy."""

    ROLE_CHOICES = (
        ('admin', 'Admin'),
        ('supervisor', 'Supervisor'),
        ('staff', 'Staff'),
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='staff')
    department = models.CharField(max_length=255, blank=True, null=True)
    photo = models.ImageField(upload_to='user_photos/', blank=True, null=True)

    # Explicit related_name overrides to avoid clashes with AbstractUser defaults
    groups = models.ManyToManyField(
        Group,
        related_name='custom_user_set',
        blank=True,
        help_text='The groups this user belongs to.',
        verbose_name='groups'
    )
    user_permissions = models.ManyToManyField(
        Permission,
        related_name='custom_user_set',
        blank=True,
        help_text='Specific permissions for this user.',
        verbose_name='user permissions'
    )

    # Optional supervisor link so supervisors can manage staff tasks
    supervisor = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='subordinates',
        help_text='Optional direct supervisor of this user.',
    )

    def __str__(self):
        return self.username

    @property
    def full_name(self):
        """Convenience/computed full name based on first_name + last_name.

        This replaces the old full_name database field so we only store
        first_name/last_name but can still expose a full_name value
        to APIs and templates for backward compatibility.
        """
        name = f"{self.first_name} {self.last_name}".strip()
        return name or self.username


class Team(models.Model):
    """Optional team structure for grouping users within departments."""

    name = models.CharField(max_length=255)
    department = models.CharField(max_length=255, blank=True, null=True)
    supervisor = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='supervised_teams',
        help_text='Primary supervisor of this team.',
    )
    members = models.ManyToManyField(
        User,
        related_name='teams',
        blank=True,
        help_text='Users that belong to this team.',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Team'
        verbose_name_plural = 'Teams'
        indexes = [
            models.Index(fields=['department']),
        ]

    def __str__(self):
        return self.name


class TeamMembership(models.Model):
    """Optional metadata for a team member (e.g., role inside the team).

    Membership itself is defined by Team.members; this model stores extra fields.
    """

    team = models.ForeignKey('Team', on_delete=models.CASCADE, related_name='member_roles')
    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='team_roles')
    role = models.CharField(max_length=50, blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['team', 'user'], name='uniq_team_membership_user'),
        ]
        indexes = [
            models.Index(fields=['team', 'user']),
        ]

    def __str__(self):
        return f"{self.team.name}: {self.user.username}"


class Routine(models.Model):
    RECURRENCE_CHOICES = (
        ('once', 'Once'),
        ('daily', 'Daily'),
        ('weekly', 'Weekly'),
        ('monthly', 'Monthly'),
        ('yearly', 'Yearly'),
    )

    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='routines')
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    # Start date / anchor date (kept as `date` for backward compatibility)
    date = models.DateField()

    recurrence = models.CharField(
        max_length=10,
        choices=RECURRENCE_CHOICES,
        default='once',
        help_text='How this routine repeats over time.',
    )

    # For daily/weekly recurrence: list of weekdays (0=Mon ... 6=Sun). Empty means "every day" for daily.
    days_of_week = models.JSONField(default=list, blank=True)

    # For monthly recurrence: which day of month (1..31). When null, uses anchor date's day.
    day_of_month = models.PositiveSmallIntegerField(null=True, blank=True)

    # For yearly recurrence: month/day (e.g. birthday). When null, uses anchor date's month/day.
    yearly_month = models.PositiveSmallIntegerField(null=True, blank=True)
    yearly_day = models.PositiveSmallIntegerField(null=True, blank=True)

    is_active = models.BooleanField(default=True)
    last_notified_on = models.DateField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-date', '-created_at']
        indexes = [
            models.Index(fields=['user', 'date']),
        ]

    def __str__(self):
        return f"{self.name} ({self.date})"

    def clean(self):
        super().clean()

        if self.recurrence in ['daily', 'weekly']:
            if self.days_of_week is None:
                self.days_of_week = []
            if not isinstance(self.days_of_week, list):
                raise ValidationError({'days_of_week': 'days_of_week must be a list.'})
            for v in self.days_of_week:
                if not isinstance(v, int) or v < 0 or v > 6:
                    raise ValidationError({'days_of_week': 'Weekdays must be integers 0..6 (Mon..Sun).'})
            if self.recurrence == 'weekly' and len(self.days_of_week) == 0:
                raise ValidationError({'days_of_week': 'Select at least one weekday for weekly routines.'})

        if self.recurrence == 'monthly':
            dom = self.day_of_month or (self.date.day if self.date else None)
            if dom is None or dom < 1 or dom > 31:
                raise ValidationError({'day_of_month': 'day_of_month must be between 1 and 31.'})

        if self.recurrence == 'yearly':
            month = self.yearly_month or (self.date.month if self.date else None)
            day = self.yearly_day or (self.date.day if self.date else None)
            if month is None or month < 1 or month > 12:
                raise ValidationError({'yearly_month': 'yearly_month must be between 1 and 12.'})
            if day is None or day < 1 or day > 31:
                raise ValidationError({'yearly_day': 'yearly_day must be between 1 and 31.'})

            # Validate actual calendar day (e.g., Feb 30 invalid)
            try:
                datetime.date(2000, month, day)
            except ValueError:
                raise ValidationError({'yearly_day': 'Invalid month/day combination.'})

    def is_due_on(self, on_date: datetime.date) -> bool:
        """Return True if this routine occurs on the given date."""
        if not self.is_active:
            return False
        if not self.date:
            return False
        if on_date < self.date:
            return False

        if self.recurrence == 'once':
            return on_date == self.date

        if self.recurrence == 'daily':
            if not self.days_of_week:
                return True
            return on_date.weekday() in self.days_of_week

        if self.recurrence == 'weekly':
            return on_date.weekday() in (self.days_of_week or [])

        if self.recurrence == 'monthly':
            dom = self.day_of_month or self.date.day
            return on_date.day == dom

        if self.recurrence == 'yearly':
            month = self.yearly_month or self.date.month
            day = self.yearly_day or self.date.day
            return on_date.month == month and on_date.day == day

        return False

    def next_due_after(self, after_date: datetime.date) -> Optional[datetime.date]:
        """Return the next due date strictly after `after_date` (bounded search)."""
        if not self.is_active or not self.date:
            return None

        start = max(self.date, after_date + datetime.timedelta(days=1))
        # Bound search to 370 days to avoid infinite loops.
        for i in range(0, 370):
            candidate = start + datetime.timedelta(days=i)
            if self.is_due_on(candidate):
                return candidate
        return None


class RoutineHistory(models.Model):
    """Tracks routine completion (and future statuses) per occurrence date."""

    STATUS_CHOICES = (
        ('completed', 'Completed'),
        ('missed', 'Missed'),
    )

    routine = models.ForeignKey('Routine', on_delete=models.CASCADE, related_name='history')
    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='routine_history')
    due_date = models.DateField(help_text='The occurrence date this history entry refers to.')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='completed')
    completed_at = models.DateTimeField(null=True, blank=True)
    completed_by = models.ForeignKey(
        'User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='routine_history_actions',
        help_text='Who marked this occurrence (optional).',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-due_date', '-created_at']
        constraints = [
            models.UniqueConstraint(fields=['routine', 'due_date'], name='uniq_routine_due_date'),
        ]
        indexes = [
            models.Index(fields=['user', 'due_date']),
            models.Index(fields=['routine', 'due_date']),
        ]

    def __str__(self):
        return f"{self.routine.name} - {self.due_date} ({self.status})"


class Task(models.Model):
    """Core task model with full lifecycle and assignment support."""

    PRIORITY_CHOICES = (
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
    )
    STATUS_CHOICES = (
        ('not_started', 'Not Started'),
        ('in_progress', 'In Progress'),
        ('completed', 'Completed'),
        ('missed', 'Missed'),
    )
    TYPE_CHOICES = (
        ('work', 'Work'),
        ('personal', 'Personal'),
        ('health', 'Health'),
        ('education', 'Education'),
    )

    # Assignee / owner
    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='tasks')

    # Optional team context for supervisor/team assignment workflows
    team = models.ForeignKey('Team', on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')

    # Subtask hierarchy (main tasks have parent_task = null)
    parent_task = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='subtasks',
    )

    # Who created the task (may differ from assignee); optional for existing rows
    created_by = models.ForeignKey(
        'User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_tasks',
        help_text='User who initially created the task.',
    )

    # Who assigned the task to the assignee
    assigned_by = models.ForeignKey(
        'User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_tasks',
        help_text='User who assigned this task to the assignee.',
    )

    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    date = models.DateField(default=timezone.now)
    start_time = models.TimeField(null=True, blank=True)
    end_time = models.TimeField(null=True, blank=True)
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='medium')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='not_started')
    type = models.CharField(max_length=10, choices=TYPE_CHOICES, default='work')

    # Lifecycle tracking
    is_completed = models.BooleanField(
        default=False,
        help_text="Derived flag that mirrors status == 'completed'.",
    )
    completed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text='When the task was marked completed.',
    )
    started_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text='When the task first entered in_progress.',
    )
    missed_at = models.DateTimeField(
        null=True,
        blank=True,
        help_text='When the task was marked as missed.',
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    routine = models.ForeignKey('Routine', on_delete=models.CASCADE, related_name='tasks', null=True, blank=True)

    objects = TaskManager()

    class Meta:
        ordering = ['-date', '-created_at']
        indexes = [
            models.Index(fields=['user', 'date']),
            models.Index(fields=['team', 'date']),
            models.Index(fields=['parent_task', 'date']),
            models.Index(fields=['status', 'date']),
            models.Index(fields=['priority', 'date']),
        ]

    def __str__(self):
        return self.title

    @property
    def due_datetime(self):
        """Combine date/end_time into a single due datetime for comparisons."""
        if not self.date:
            return None

        tz = timezone.get_current_timezone()
        if self.end_time:
            naive = datetime.datetime.combine(self.date, self.end_time)
        else:
            naive = datetime.datetime.combine(self.date, datetime.time.max)

        return timezone.make_aware(naive, tz)

    @property
    def is_overdue(self):
        """True when task is not finished/missed and due time is passed."""
        if self.status in ['completed', 'missed']:
            return False
        due = self.due_datetime
        if not due:
            return False
        return timezone.now() > due

    def save(self, *args, **kwargs):
        """Keep lifecycle fields in sync with status (backward compatible)."""
        now = timezone.now()

        # Keep is_completed in sync
        self.is_completed = self.status == 'completed'

        # Set started_at first time we enter in_progress
        if self.status == 'in_progress' and self.started_at is None:
            self.started_at = now

        # Set completed_at first time we enter completed
        if self.status == 'completed' and self.completed_at is None:
            self.completed_at = now

        # Set missed_at first time we enter missed
        if self.status == 'missed' and self.missed_at is None:
            self.missed_at = now

        super().save(*args, **kwargs)


class Comment(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='comments')
    comment_text = models.TextField()
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['timestamp']
        indexes = [
            models.Index(fields=['task', 'timestamp']),
        ]

    def __str__(self):
        return f"Comment by {self.user.username} on {self.task.title}"


class Notification(models.Model):
    NOTIFICATION_TYPES = (
        ('task_due', 'Task Due Soon'),
        ('task_overdue', 'Task Overdue'),
        ('task_completed', 'Task Completed'),
        ('comment_added', 'Comment Added'),
        ('task_assigned', 'Task Assigned'),
        ('status_changed', 'Task Status Changed'),
        ('routine_due', 'Routine Due'),
    )

    user = models.ForeignKey('User', on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=255)
    message = models.TextField()
    notification_type = models.CharField(max_length=20, choices=NOTIFICATION_TYPES)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    related_task = models.ForeignKey(Task, on_delete=models.CASCADE, null=True, blank=True, related_name='notifications')
    related_routine = models.ForeignKey('Routine', on_delete=models.CASCADE, null=True, blank=True, related_name='notifications')

    objects = NotificationManager()

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_read', 'created_at']),
            models.Index(fields=['notification_type', 'created_at']),
        ]

    def __str__(self):
        return f"{self.title} for {self.user.username}"


class ActivityLog(models.Model):
    """Audit log for key actions (task lifecycle, comments, notifications)."""

    ACTION_CHOICES = (
        ('task_created', 'Task created'),
        ('task_updated', 'Task updated'),
        ('status_changed', 'Task status changed'),
        ('comment_added', 'Comment added'),
        ('notification_sent', 'Notification sent'),
    )

    user = models.ForeignKey(
        'User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='activity_logs',
        help_text='Actor responsible for this action, if known.',
    )
    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='activity_logs',
    )
    comment = models.ForeignKey(
        'Comment',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='activity_logs',
    )
    action = models.CharField(max_length=50, choices=ACTION_CHOICES)
    description = models.TextField(blank=True)
    metadata = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['action', 'created_at']),
            models.Index(fields=['user', 'created_at']),
        ]

    def __str__(self):
        return f"{self.action} at {self.created_at}"


@receiver(pre_save, sender=Task)
def cache_previous_task_status(sender, instance, **kwargs):
    """Cache previous status so post_save can detect lifecycle transitions."""
    if not instance.pk:
        instance._previous_status = None
        return

    # IMPORTANT:
    # `Task.objects` uses a manager with `select_related(...)`. Combining that with
    # `only('status')` can raise: "Field Task.user cannot be both deferred and traversed
    # using select_related at the same time." Reading the scalar value avoids the issue.
    instance._previous_status = (
        sender.objects.filter(pk=instance.pk).values_list('status', flat=True).first()
    )


@receiver(post_save, sender=Task)
def create_task_activity_and_notifications(sender, instance, created, **kwargs):
    """Log activity and create task-related notifications without duplicates."""
    prev_status = getattr(instance, '_previous_status', None)

    # Activity logging
    if created:
        ActivityLog.objects.create(
            user=instance.created_by or instance.assigned_by or instance.user,
            task=instance,
            action='task_created',
            description=f"Task '{instance.title}' created with status '{instance.status}'.",
            metadata={'status': instance.status},
        )
    else:
        if prev_status and prev_status != instance.status:
            ActivityLog.objects.create(
                user=instance.assigned_by or instance.user,
                task=instance,
                action='status_changed',
                description=f"Task status changed from '{prev_status}' to '{instance.status}'.",
                metadata={'from': prev_status, 'to': instance.status},
            )
        else:
            ActivityLog.objects.create(
                user=instance.assigned_by or instance.user,
                task=instance,
                action='task_updated',
                description=f"Task '{instance.title}' updated.",
                metadata={'status': instance.status},
            )

    # Creation: one unread task_due notification per task/user
    if created:
        notification, created_notif = Notification.objects.get_or_create(
            user=instance.user,
            notification_type='task_due',
            related_task=instance,
            is_read=False,
            defaults={
                'title': f"New Task: {instance.title}",
                'message': f"You have a new task due on {instance.date}",
            },
        )
        if created_notif:
            ActivityLog.objects.create(
                user=None,
                task=instance,
                action='notification_sent',
                description=f"Notification sent: {notification.title}",
                metadata={'type': notification.notification_type},
            )

    # Status-based notifications (completed etc.)
    if instance.status == 'completed':
        notification, created_notif = Notification.objects.get_or_create(
            user=instance.user,
            notification_type='task_completed',
            related_task=instance,
            is_read=False,
            defaults={
                'title': f"Task Completed: {instance.title}",
                'message': f"Congratulations! You completed '{instance.title}'",
            },
        )
        if created_notif:
            ActivityLog.objects.create(
                user=None,
                task=instance,
                action='notification_sent',
                description=f"Notification sent: {notification.title}",
                metadata={'type': notification.notification_type},
            )


@receiver(post_save, sender=Comment)
def create_comment_notifications_and_activity(sender, instance, created, **kwargs):
    """Log comment activity and notify task owner if needed."""
    if not created:
        return

    # Activity log for comments
    ActivityLog.objects.create(
        user=instance.user,
        task=instance.task,
        comment=instance,
        action='comment_added',
        description=f"Comment added by {instance.user.username} on task '{instance.task.title}'.",
        metadata={'comment_id': instance.pk},
    )

    # Notification to task owner when someone else comments
    if instance.task.user != instance.user:
        notification, created_notif = Notification.objects.get_or_create(
            user=instance.task.user,
            notification_type='comment_added',
            related_task=instance.task,
            is_read=False,
            defaults={
                'title': f"New Comment on: {instance.task.title}",
                'message': f"{instance.user.username} commented: {instance.comment_text[:50]}...",
            },
        )
        if created_notif:
            ActivityLog.objects.create(
                user=None,
                task=instance.task,
                action='notification_sent',
                description=f"Notification sent: {notification.title}",
                metadata={'type': notification.notification_type},
            )

# Additional periodic reminders (e.g. overdue) should be implemented using
# Task.objects.overdue() in a Celery beat task or management command.
