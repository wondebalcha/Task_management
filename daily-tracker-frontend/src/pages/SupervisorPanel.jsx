import React, { useEffect, useState } from 'react';
import { getTeamTasks } from '../services/auth';
import Sidebar from '../components/shared/Sidebar';
import Footer from '../components/shared/Footer';

const SupervisorPanel = () => {
  const [teamTasks, setTeamTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTeamTasks = async () => {
      try {
        const tasks = await getTeamTasks();
        setTeamTasks(tasks);
      } catch (error) {
        console.error('Error fetching team tasks:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchTeamTasks();
  }, []);

  if (loading) return <div>Loading team data...</div>;

  return (
    <div className="h-screen bg-gray-50 flex flex-col overflow-hidden">
      <div className="flex flex-1 overflow-hidden">
        <div className="shrink-0 h-full overflow-y-auto">
          <Sidebar />
        </div>
        <main className="flex-1 overflow-y-auto">
          <div className="p-6">
            <div className="supervisor-panel">
              <h2>Supervisor Dashboard</h2>
              
              <div className="team-overview">
                <h3>Team Tasks Overview</h3>
                {teamTasks.length > 0 ? (
                  <table>
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Task</th>
                        <th>Status</th>
                        <th>Due Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamTasks.map(task => (
                        <tr key={task.id}>
                          <td>{task.user.full_name || task.user.username}</td>
                          <td>{task.title}</td>
                          <td className={`status-${task.status}`}>
                            {task.status}
                          </td>
                          <td>{task.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p>No team tasks found</p>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
};

export default SupervisorPanel;