import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getTeams,
  createTeam,
  getUsers,
  getProfile,
  logout,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getTeamMembers,
  addTeamMember,
  removeTeamMember,
  getMainTasks,
  createTask,
  updateTask,
} from '../services/auth';
import Sidebar from '../components/shared/Sidebar';
import Footer from '../components/shared/Footer';

const SupervisorPanel = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [currentUser, setCurrentUser] = useState(null);

  const [notifications, setNotifications] = useState([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const [teams, setTeams] = useState([]);
  const [selectedTeamId, setSelectedTeamId] = useState('');
  const [teamMembers, setTeamMembers] = useState([]);
  const [users, setUsers] = useState([]);

  const [newTeam, setNewTeam] = useState({ name: '', department: '' });
  const [memberToAdd, setMemberToAdd] = useState('');
  const [memberRole, setMemberRole] = useState('');

  const [mainTasks, setMainTasks] = useState([]);
  const [expanded, setExpanded] = useState(() => new Set());
  const [filterMemberId, setFilterMemberId] = useState('');

  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    start_time: '',
    end_time: '',
    priority: 'medium',
    type: 'work',
    parent_task: '',
    user: '',
  });

  const normalizeList = (data) => {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.results)) return data.results;
    return [];
  };

  const selectedTeam = useMemo(
    () => teams.find((t) => String(t.id) === String(selectedTeamId)) || null,
    [teams, selectedTeamId]
  );

  useEffect(() => {
    const boot = async () => {
      try {
        setLoading(true);
        setError(null);
        const [profileRes, teamsRes, usersRes, notificationsRes] = await Promise.all([
          getProfile(),
          getTeams(),
          getUsers(),
          getNotifications(),
        ]);
        setCurrentUser(profileRes);
        const notificationsList = Array.isArray(notificationsRes) ? notificationsRes : [];
        setNotifications(notificationsList);
        setNotificationCount(notificationsList.filter((n) => !n.is_read).length);
        const teamsList = normalizeList(teamsRes);
        setTeams(teamsList);
        setUsers(normalizeList(usersRes));
        if (teamsList.length > 0) {
          setSelectedTeamId(String(teamsList[0].id));
        }
      } catch (e) {
        console.error(e);
        setError(e?.message || 'Failed to load supervisor data.');
      } finally {
        setLoading(false);
      }
    };
    boot();
  }, []);

  const refreshTeamMembers = async (teamId) => {
    if (!teamId) {
      setTeamMembers([]);
      return;
    }
    const res = await getTeamMembers(teamId);
    setTeamMembers(normalizeList(res));
  };

  const refreshMainTasks = async (teamId) => {
    if (!teamId) {
      setMainTasks([]);
      return;
    }
    const res = await getMainTasks({ team: teamId });
    setMainTasks(normalizeList(res));
  };

  useEffect(() => {
    const loadTeamData = async () => {
      try {
        setError(null);
        await Promise.all([refreshTeamMembers(selectedTeamId), refreshMainTasks(selectedTeamId)]);
      } catch (e) {
        console.error(e);
        setError(e?.message || 'Failed to load team data.');
      }
    };
    loadTeamData();
    // Reset filters/forms when switching teams
    setFilterMemberId('');
    setMemberToAdd('');
    setMemberRole('');
    setTaskForm((prev) => ({ ...prev, parent_task: '', user: '' }));
  }, [selectedTeamId]);

  const availableUsersToAdd = useMemo(() => {
    const memberIds = new Set(teamMembers.map((m) => String(m.id)));
    return users.filter((u) => !memberIds.has(String(u.id)));
  }, [users, teamMembers]);

  const displayedMainTasks = useMemo(() => {
    if (!filterMemberId) return mainTasks;
    return mainTasks
      .map((mt) => {
        const subtasks = Array.isArray(mt.subtasks) ? mt.subtasks : [];
        const filteredSubtasks = subtasks.filter((st) => String(st.user) === String(filterMemberId));
        return { ...mt, subtasks: filteredSubtasks };
      })
      .filter((mt) => (mt.subtasks || []).length > 0);
  }, [mainTasks, filterMemberId]);

  const formatName = (u) => {
    if (!u) return 'Unknown';
    const first = (u.first_name || '').trim();
    const last = (u.last_name || '').trim();
    const full = `${first} ${last}`.trim();
    return full || u.username || u.email || 'Unknown';
  };

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    try {
      setError(null);
      const created = await createTeam({
        name: newTeam.name,
        department: newTeam.department || null,
      });
      setTeams((prev) => [created, ...prev]);
      setSelectedTeamId(String(created.id));
      setNewTeam({ name: '', department: '' });
    } catch (e2) {
      setError(e2?.message || 'Failed to create team.');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!selectedTeamId || !memberToAdd) return;
    try {
      setError(null);
      await addTeamMember(selectedTeamId, { user_id: memberToAdd, role: memberRole });
      await refreshTeamMembers(selectedTeamId);
      setMemberToAdd('');
      setMemberRole('');
    } catch (e2) {
      setError(e2?.message || 'Failed to add member.');
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!selectedTeamId) return;
    try {
      setError(null);
      await removeTeamMember(selectedTeamId, { user_id: userId });
      await refreshTeamMembers(selectedTeamId);
      await refreshMainTasks(selectedTeamId);
    } catch (e2) {
      setError(e2?.message || 'Failed to remove member.');
    }
  };

  const toggleExpanded = (taskId) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleCreateSupervisorTask = async (e) => {
    e.preventDefault();
    if (!selectedTeamId) {
      setError('Select a team first.');
      return;
    }

    const payload = {
      title: taskForm.title,
      description: taskForm.description,
      date: taskForm.date,
      start_time: taskForm.start_time || null,
      end_time: taskForm.end_time || null,
      priority: taskForm.priority,
      type: taskForm.type,
      team: Number(selectedTeamId),
      parent_task: taskForm.parent_task ? Number(taskForm.parent_task) : null,
    };

    if (payload.parent_task) {
      if (!taskForm.user) {
        setError('Select an assignee for the subtask.');
        return;
      }
      payload.user = Number(taskForm.user);
    }

    try {
      setError(null);
      await createTask(payload);
      await refreshMainTasks(selectedTeamId);
      setTaskForm((prev) => ({
        ...prev,
        title: '',
        description: '',
        start_time: '',
        end_time: '',
        parent_task: '',
        user: '',
      }));
    } catch (e2) {
      setError(e2?.message || 'Failed to create task.');
    }
  };

  const handleReassignSubtask = async (subtaskId, newUserId) => {
    try {
      setError(null);
      const updated = await updateTask(subtaskId, { user: Number(newUserId) });
      setMainTasks((prev) =>
        prev.map((mt) => {
          const subtasks = Array.isArray(mt.subtasks) ? mt.subtasks : [];
          return {
            ...mt,
            subtasks: subtasks.map((st) => (st.id === updated.id ? { ...st, ...updated } : st)),
          };
        })
      );
    } catch (e2) {
      setError(e2?.message || 'Failed to reassign subtask.');
    }
  };

  if (loading) return <div className="p-6">Loading team data...</div>;

  const displayName = currentUser?.full_name || currentUser?.username || '';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      <header className="bg-white shadow-sm z-20 shrink-0">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex items-center">
                <svg
                  className="h-8 w-8 text-blue-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fillRule="evenodd"
                    d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"
                    clipRule="evenodd"
                  />
                </svg>
                <span className="ml-2 text-xl font-semibold text-gray-800">TaskFlow</span>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <div className="relative">
                <button
                  onClick={() => setShowNotifications((p) => !p)}
                  className="p-2 relative rounded-full text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors duration-200"
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                    />
                  </svg>
                  {notificationCount > 0 && (
                    <span className="absolute top-0 right-0 h-4 w-4 bg-red-500 text-white text-xs flex items-center justify-center rounded-full">
                      {notificationCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
                    <div className="p-4 border-b border-gray-200">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-gray-900">Notifications</h3>
                        {notificationCount > 0 && (
                          <button
                            onClick={async () => {
                              try {
                                await markAllNotificationsRead();
                                setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                                setNotificationCount(0);
                              } catch (e) {
                                console.error('Failed to mark all as read:', e);
                              }
                            }}
                            className="text-xs text-blue-600 hover:text-blue-800"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length > 0 ? (
                        notifications.map((notification) => (
                          <div
                            key={notification.id}
                            className={`p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer ${
                              !notification.is_read ? 'bg-blue-50' : ''
                            }`}
                            onClick={async () => {
                              if (!notification.is_read) {
                                try {
                                  await markNotificationRead(notification.id);
                                  setNotifications((prev) =>
                                    prev.map((n) =>
                                      n.id === notification.id ? { ...n, is_read: true } : n
                                    )
                                  );
                                  setNotificationCount((prev) => Math.max(0, prev - 1));
                                } catch (e) {
                                  console.error('Failed to mark as read:', e);
                                }
                              }
                            }}
                          >
                            <div className="flex items-start">
                              <div className="flex-1">
                                <p className="text-sm font-medium text-gray-900">{notification.title}</p>
                                <p className="text-sm text-gray-600 mt-1">{notification.message}</p>
                                <p className="text-xs text-gray-400 mt-2">
                                  {new Date(notification.created_at).toLocaleString()}
                                </p>
                              </div>
                              {!notification.is_read && (
                                <div className="w-2 h-2 bg-blue-500 rounded-full ml-2 mt-2"></div>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-center text-gray-500">No notifications</div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  onClick={() => setIsMenuOpen((p) => !p)}
                  className="flex items-center space-x-2 focus:outline-none"
                >
                  <div className="h-8 w-8 rounded-full bg-gradient-to-r from-blue-500 to-blue-300 flex items-center justify-center text-white font-medium">
                    {(displayName || 'U').charAt(0).toUpperCase()}
                  </div>
                  <span className="hidden lg:inline-block font-medium text-gray-700">{displayName}</span>
                  <svg
                    className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${
                      isMenuOpen ? 'transform rotate-180' : ''
                    }`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {isMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg py-1 z-20">
                    <button
                      onClick={() => {
                        setIsMenuOpen(false);
                        navigate('/dashboard?tab=profile');
                      }}
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    >
                      Your Profile
                    </button>
                    <button
                      onClick={handleLogout}
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    >
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="shrink-0 h-full overflow-y-auto">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-y-auto">
          <div className="p-6">
            <div className="space-y-6">
              <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 sm:px-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center">
                    <h1 className="text-xl font-bold text-gray-900">
                      {displayName ? `Welcome back, ${displayName}!` : 'Welcome back!'}
                    </h1>
                    {currentUser && (
                      <div className="ml-3 flex items-center">
                        <span
                          className={`px-2 py-1 text-xs font-semibold rounded-full ${
                            currentUser.role === 'admin'
                              ? 'bg-purple-100 text-purple-800'
                              : currentUser.role === 'supervisor'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-green-100 text-green-800'
                          }`}
                        >
                          {currentUser.role}
                        </span>
                        {currentUser.department && (
                          <span className="ml-2 flex items-center text-sm bg-gray-100 text-gray-700 px-2 py-1 rounded">
                            <svg
                              className="w-4 h-4 mr-1"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                              />
                            </svg>
                            {currentUser.department}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="mt-2 sm:mt-0 text-sm text-gray-600">
                    <svg
                      className="w-4 h-4 inline mr-1"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    {new Date().toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-700">Team</label>
                  <select
                    className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                    value={selectedTeamId}
                    onChange={(e) => setSelectedTeamId(e.target.value)}
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-md px-4 py-3 text-sm">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="bg-white rounded-lg border border-gray-200 p-5">
                  <h3 className="text-lg font-medium text-gray-900">Create Team</h3>
                  <form className="mt-4 space-y-3" onSubmit={handleCreateTeam}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                        placeholder="Team name"
                        value={newTeam.name}
                        onChange={(e) => setNewTeam((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                      <input
                        className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                        placeholder="Department (optional)"
                        value={newTeam.department}
                        onChange={(e) => setNewTeam((p) => ({ ...p, department: e.target.value }))}
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700"
                    >
                      Create
                    </button>
                  </form>
                </section>

                <section className="bg-white rounded-lg border border-gray-200 p-5">
                  <h3 className="text-lg font-medium text-gray-900">Team Members</h3>
                  <div className="mt-3 text-sm text-gray-600">
                    {selectedTeam ? (
                      <span>
                        {selectedTeam.name}
                        {selectedTeam.department ? ` • ${selectedTeam.department}` : ''}
                      </span>
                    ) : (
                      <span>Select a team to manage members.</span>
                    )}
                  </div>

                  <form className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end" onSubmit={handleAddMember}>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-gray-600 mb-1">Add member</label>
                      <select
                        className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                        value={memberToAdd}
                        onChange={(e) => setMemberToAdd(e.target.value)}
                        disabled={!selectedTeamId}
                      >
                        <option value="">Select user</option>
                        {availableUsersToAdd.map((u) => (
                          <option key={u.id} value={u.id}>
                            {formatName(u)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Role (optional)</label>
                      <input
                        className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                        placeholder="e.g., Lead"
                        value={memberRole}
                        onChange={(e) => setMemberRole(e.target.value)}
                        disabled={!selectedTeamId}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <button
                        type="submit"
                        className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                        disabled={!selectedTeamId || !memberToAdd}
                      >
                        Add Member
                      </button>
                    </div>
                  </form>

                  <div className="mt-4 divide-y">
                    {teamMembers.length === 0 ? (
                      <div className="py-4 text-sm text-gray-500">No members in this team yet.</div>
                    ) : (
                      teamMembers.map((m) => (
                        <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                          <div>
                            <div className="text-sm font-medium text-gray-900">{formatName(m)}</div>
                            <div className="text-xs text-gray-600">
                              {m.email || ''}{m.role_in_team ? ` • ${m.role_in_team}` : ''}
                            </div>
                          </div>
                          <button
                            className="px-3 py-1.5 text-xs rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50"
                            onClick={() => handleRemoveMember(m.id)}
                            type="button"
                          >
                            Remove
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>

              <section className="bg-white rounded-lg border border-gray-200 p-5">
                <div className="flex items-center justify-between gap-4 flex-wrap">
                  <h3 className="text-lg font-medium text-gray-900">Main Tasks & Subtasks</h3>
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-gray-700">View by member</label>
                    <select
                      className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                      value={filterMemberId}
                      onChange={(e) => setFilterMemberId(e.target.value)}
                      disabled={!selectedTeamId}
                    >
                      <option value="">All</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {formatName(m)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <form className="mt-5 grid grid-cols-1 md:grid-cols-6 gap-3 items-end" onSubmit={handleCreateSupervisorTask}>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-gray-600 mb-1">Title</label>
                    <input
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                      value={taskForm.title}
                      onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))}
                      required
                      disabled={!selectedTeamId}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-gray-600 mb-1">Description</label>
                    <input
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                      value={taskForm.description}
                      onChange={(e) => setTaskForm((p) => ({ ...p, description: e.target.value }))}
                      disabled={!selectedTeamId}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Date</label>
                    <input
                      type="date"
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                      value={taskForm.date}
                      onChange={(e) => setTaskForm((p) => ({ ...p, date: e.target.value }))}
                      disabled={!selectedTeamId}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Priority</label>
                    <select
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                      value={taskForm.priority}
                      onChange={(e) => setTaskForm((p) => ({ ...p, priority: e.target.value }))}
                      disabled={!selectedTeamId}
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-600 mb-1">Type</label>
                    <select
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                      value={taskForm.type}
                      onChange={(e) => setTaskForm((p) => ({ ...p, type: e.target.value }))}
                      disabled={!selectedTeamId}
                    >
                      <option value="work">Work</option>
                      <option value="personal">Personal</option>
                      <option value="health">Health</option>
                      <option value="education">Education</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-xs text-gray-600 mb-1">Parent (leave empty for Main Task)</label>
                    <select
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                      value={taskForm.parent_task}
                      onChange={(e) => setTaskForm((p) => ({ ...p, parent_task: e.target.value, user: '' }))}
                      disabled={!selectedTeamId}
                    >
                      <option value="">Main Task</option>
                      {mainTasks.map((mt) => (
                        <option key={mt.id} value={mt.id}>
                          {mt.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-gray-600 mb-1">Assignee (Subtask only)</label>
                    <select
                      className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm bg-white"
                      value={taskForm.user}
                      onChange={(e) => setTaskForm((p) => ({ ...p, user: e.target.value }))}
                      disabled={!selectedTeamId || !taskForm.parent_task}
                    >
                      <option value="">Select member</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {formatName(m)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-1">
                    <button
                      type="submit"
                      className="w-full px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                      disabled={!selectedTeamId}
                    >
                      Create
                    </button>
                  </div>
                </form>

                <div className="mt-5 space-y-3">
                  {displayedMainTasks.length === 0 ? (
                    <div className="text-sm text-gray-500">No tasks found for this view.</div>
                  ) : (
                    displayedMainTasks.map((mt) => {
                      const isOpen = expanded.has(mt.id);
                      const subtasks = Array.isArray(mt.subtasks) ? mt.subtasks : [];
                      return (
                        <div key={mt.id} className="border border-gray-200 rounded-lg overflow-hidden">
                          <div className="flex items-center justify-between px-4 py-3 bg-gray-50">
                            <div>
                              <div className="text-sm font-semibold text-gray-900">{mt.title}</div>
                              <div className="text-xs text-gray-600">
                                Due: {mt.date}{mt.team_detail?.name ? ` • ${mt.team_detail.name}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleExpanded(mt.id)}
                              className="px-3 py-1.5 text-xs rounded-md border border-gray-300 text-gray-700 hover:bg-white"
                            >
                              {isOpen ? 'Collapse' : 'Expand'}
                            </button>
                          </div>

                          {isOpen && (
                            <div className="px-4 py-3">
                              {subtasks.length === 0 ? (
                                <div className="text-sm text-gray-500">No subtasks.</div>
                              ) : (
                                <div className="space-y-2">
                                  {subtasks.map((st) => (
                                    <div key={st.id} className="flex items-center justify-between gap-3 border border-gray-200 rounded-md px-3 py-2">
                                      <div className="min-w-0">
                                        <div className="text-sm font-medium text-gray-900 truncate">{st.title}</div>
                                        <div className="text-xs text-gray-600">
                                          {st.date}{st.status ? ` • ${st.status}` : ''}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <select
                                          className="border border-gray-300 rounded-md px-2 py-1 text-xs bg-white"
                                          value={st.user || ''}
                                          onChange={(e) => handleReassignSubtask(st.id, e.target.value)}
                                        >
                                          {teamMembers.map((m) => (
                                            <option key={m.id} value={m.id}>
                                              {formatName(m)}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
};

export default SupervisorPanel;