from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin
from django.utils.translation import gettext_lazy as _
from .models import Task, Routine, RoutineHistory, Comment, User, Team, TeamMembership, Notification, ActivityLog


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
	"""Admin configuration for the custom User model.

	Extends Django's built-in UserAdmin so you keep all core behaviour
	(password management, permissions, important dates) while adding
	role/department/supervisor/photo and full_name.
	"""

	list_display = ('username', 'first_name', 'last_name', 'email', 'role', 'department', 'supervisor', 'is_staff', 'is_superuser')
	list_filter = ('role', 'department', 'is_staff', 'is_superuser', 'is_active', 'groups')
	search_fields = ('username', 'first_name', 'last_name', 'email')
	ordering = ('username',)
	filter_horizontal = ('groups', 'user_permissions')
	readonly_fields = ()

	fieldsets = (
		(None, {'fields': ('username', 'password')}),
		(_('Personal info'), {'fields': ('first_name', 'last_name', 'email', 'photo')}),
		(_('Organization'), {'fields': ('role', 'department', 'supervisor')}),
		(_('Permissions'), {'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions')}),
		(_('Important dates'), {'fields': ('last_login', 'date_joined')}),
	)

	add_fieldsets = (
		(None, {
			'classes': ('wide',),
			'fields': (
				'username', 'password1', 'password2',
				'first_name', 'last_name', 'email',
				'role', 'department', 'supervisor', 'photo',
				'is_staff', 'is_superuser', 'is_active', 'groups', 'user_permissions',
			),
		}),
	)


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
	list_display = ('title', 'user', 'team', 'parent_task', 'status', 'priority', 'date', 'is_completed')
	list_filter = ('status', 'priority', 'type', 'date')
	search_fields = ('title', 'description', 'user__username', 'user__first_name', 'user__last_name')
	autocomplete_fields = ('user', 'created_by', 'assigned_by', 'routine')


@admin.register(Routine)
class RoutineAdmin(admin.ModelAdmin):
	list_display = ('name', 'user', 'date', 'created_at')
	list_filter = ('date',)
	search_fields = ('name', 'user__username', 'user__first_name', 'user__last_name')


@admin.register(RoutineHistory)
class RoutineHistoryAdmin(admin.ModelAdmin):
	list_display = ('routine', 'user', 'due_date', 'status', 'completed_at')
	list_filter = ('status', 'due_date')
	search_fields = ('routine__name', 'user__username', 'user__first_name', 'user__last_name')
	autocomplete_fields = ('routine', 'user', 'completed_by')


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
	list_display = ('task', 'user', 'timestamp')
	list_filter = ('timestamp',)
	search_fields = ('comment_text', 'task__title', 'user__username')


@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
	list_display = ('name', 'department', 'supervisor')
	list_filter = ('department',)
	search_fields = ('name',)
	filter_horizontal = ('members',)


@admin.register(TeamMembership)
class TeamMembershipAdmin(admin.ModelAdmin):
	list_display = ('team', 'user', 'role', 'created_at')
	list_filter = ('team',)
	search_fields = ('team__name', 'user__username', 'user__first_name', 'user__last_name', 'role')
	autocomplete_fields = ('team', 'user')


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
	list_display = ('title', 'user', 'notification_type', 'is_read', 'created_at')
	list_filter = ('notification_type', 'is_read', 'created_at')
	search_fields = ('title', 'message', 'user__username')


@admin.register(ActivityLog)
class ActivityLogAdmin(admin.ModelAdmin):
	list_display = ('action', 'user', 'task', 'comment', 'created_at')
	list_filter = ('action', 'created_at')
	search_fields = ('description', 'task__title', 'user__username')
