import React from 'react';
import Dashboard from '../components/Dashboard';

const DashboardPage = ({ user }) => {
  return (
    <div className="dashboard-page">
      <Dashboard user={user} />
    </div>
  );
};

export default DashboardPage;