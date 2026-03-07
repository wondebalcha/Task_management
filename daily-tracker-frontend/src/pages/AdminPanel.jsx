import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getTeamTasks,
  getTaskSummary,
  getProfile,
  logout,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from '../services/auth';
import ReportChart from '../components/ReportChart';
import Sidebar from '../components/shared/Sidebar';
import Footer from '../components/shared/Footer';

const AdminPanel = () => {
  const navigate = useNavigate();

  const [teamTasks, setTeamTasks] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [currentUser, setCurrentUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [notificationCount, setNotificationCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setError(null);
        const [profileRes, notificationsRes, tasks, summary] = await Promise.all([
          getProfile(),
          getNotifications(),
          getTeamTasks(),
          getTaskSummary(),
        ]);
        setCurrentUser(profileRes);
        const notificationsList = Array.isArray(notificationsRes) ? notificationsRes : [];
        setNotifications(notificationsList);
        setNotificationCount(notificationsList.filter((n) => !n.is_read).length);
        const taskList = Array.isArray(tasks) ? tasks : tasks?.results || [];
        setTeamTasks(taskList);
        setSummaryData(summary);
      } catch (error) {
        console.error('Error fetching admin data:', error);
        setError('Failed to load admin dashboard data.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const getStatusBadgeClass = (status) => {
    const normalized = String(status || '').toLowerCase();
    if (normalized === 'completed') return 'bg-green-100 text-green-800';
    if (normalized === 'in_progress' || normalized === 'in-progress') return 'bg-blue-100 text-blue-800';
    if (normalized === 'pending' || normalized === 'not_started' || normalized === 'not-started') return 'bg-gray-100 text-gray-800';
    if (normalized === 'overdue' || normalized === 'missed') return 'bg-red-100 text-red-800';
    return 'bg-gray-100 text-gray-800';
  };

  const formatStatusLabel = (status) => {
    const normalized = String(status || '').toLowerCase();
    if (!normalized) return 'Unknown';
    if (normalized === 'in_progress') return 'In Progress';
    if (normalized === 'not_started') return 'Not Started';
    return normalized.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
  };

  const teamSummary = useMemo(() => {
    const byMember = new Map();
    for (const task of teamTasks || []) {
      const username = task?.user?.username || 'Unknown';
      const key = task?.user?.id ?? username;
      if (!byMember.has(key)) {
        byMember.set(key, {
          member: task?.user?.full_name || username,
          total: 0,
          completed: 0,
          missed: 0,
        });
      }

      const row = byMember.get(key);
      row.total += 1;
      const status = String(task?.status || '').toLowerCase();
      if (status === 'completed') row.completed += 1;
      if (status === 'missed' || status === 'overdue') row.missed += 1;
    }

    return Array.from(byMember.values()).sort((a, b) => a.member.localeCompare(b.member));
  }, [teamTasks]);

  if (loading) {
    return (
      <div className="h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-sm text-gray-600">Loading admin dashboard…</div>
      </div>
    );
  }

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
            <div className="max-w-7xl mx-auto space-y-6">
              {/* Page Header */}
              <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-bold text-gray-900">Admin Dashboard</h1>
                    <p className="text-sm text-gray-600">Team activity overview and performance reports</p>
                  </div>
                </div>
              </div>

              {error && (
                <div className="bg-white border border-red-200 rounded-xl shadow-sm p-4 text-sm text-red-700">
                  {error}
                </div>
              )}

              {/* Main content */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Team Tasks */}
                <section className="bg-white border border-gray-200 rounded-xl shadow-sm">
                  <div className="px-5 py-4 border-b border-gray-200">
                    <h2 className="text-base font-semibold text-gray-900">Team Tasks</h2>
                    <p className="text-sm text-gray-600">Latest tasks from your team</p>
                  </div>

                  <div className="p-5">
                    {teamTasks.length === 0 ? (
                      <div className="text-sm text-gray-600">No team tasks found.</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Member</th>
                              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Task</th>
                              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Due</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-100">
                            {teamTasks.map((task) => {
                              const memberName = task?.user?.full_name || task?.user?.username || 'Unknown';
                              const due = task?.date || task?.due_date || task?.dueDate || '-';
                              return (
                                <tr key={task.id} className="hover:bg-gray-50">
                                  <td className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap">{memberName}</td>
                                  <td className="px-4 py-3 text-sm text-gray-900">
                                    <div className="font-medium">{task?.title || 'Untitled task'}</div>
                                    {task?.description && (
                                      <div className="text-xs text-gray-500 line-clamp-1">{task.description}</div>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap">
                                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${getStatusBadgeClass(task?.status)}`}>
                                      {formatStatusLabel(task?.status)}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{due}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </section>

                {/* Reports */}
                <section className="bg-white border border-gray-200 rounded-xl shadow-sm">
                  <div className="px-5 py-4 border-b border-gray-200">
                    <h2 className="text-base font-semibold text-gray-900">Performance Reports</h2>
                    <p className="text-sm text-gray-600">Task completion and trend analysis</p>
                  </div>
                  <div className="p-5">
                    <div className="overflow-x-auto">
                      <ReportChart data={summaryData} />
                    </div>
                  </div>
                </section>
              </div>

              {/* Team Performance Summary */}
              <section className="bg-white border border-gray-200 rounded-xl shadow-sm">
                <div className="px-5 py-4 border-b border-gray-200">
                  <h2 className="text-base font-semibold text-gray-900">Team Performance Summary</h2>
                  <p className="text-sm text-gray-600">Aggregated performance by member</p>
                </div>
                <div className="p-5">
                  {teamSummary.length === 0 ? (
                    <div className="text-sm text-gray-600">No members found.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Member</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Total Tasks</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Completed</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Missed</th>
                            <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Completion Rate</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-100">
                          {teamSummary.map((row) => {
                            const completionRate = row.total ? Math.round((row.completed / row.total) * 100) : 0;
                            return (
                              <tr key={row.member} className="hover:bg-gray-50">
                                <td className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap font-medium">{row.member}</td>
                                <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{row.total}</td>
                                <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{row.completed}</td>
                                <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{row.missed}</td>
                                <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{completionRate}%</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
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

export default AdminPanel;