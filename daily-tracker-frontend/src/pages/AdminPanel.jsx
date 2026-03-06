import React, { useEffect, useMemo, useState } from 'react';
import { getTeamTasks, getTaskSummary } from '../services/auth';
import ReportChart from '../components/ReportChart';
import Sidebar from '../components/shared/Sidebar';
import Footer from '../components/shared/Footer';

const AdminPanel = () => {
  const [teamTasks, setTeamTasks] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setError(null);
        const [tasks, summary] = await Promise.all([
          getTeamTasks(),
          getTaskSummary()
        ]);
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

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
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