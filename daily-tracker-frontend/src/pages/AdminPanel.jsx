import React, { useEffect, useState } from 'react';
import { getTeamTasks, getTaskSummary } from '../services/api';
import ReportChart from '../components/ReportChart';

const AdminPanel = () => {
  const [teamTasks, setTeamTasks] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tasks, summary] = await Promise.all([
          getTeamTasks(),
          getTaskSummary()
        ]);
        setTeamTasks(tasks);
        setSummaryData(summary);
      } catch (error) {
        console.error('Error fetching admin data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) return <div>Loading admin data...</div>;

  return (
    <div className="admin-panel">
      <h2>Admin Dashboard</h2>
      
      <div className="team-tasks">
        <h3>Team Tasks</h3>
        {teamTasks.length > 0 ? (
          <ul>
            {teamTasks.map(task => (
              <li key={task.id}>
                <span>{task.user.username}: {task.title}</span>
                <span>Status: {task.status}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>No team tasks found</p>
        )}
      </div>

      <div className="reports-section">
        <h3>Performance Reports</h3>
        <ReportChart data={summaryData} />
      </div>
    </div>
  );
};

export default AdminPanel;