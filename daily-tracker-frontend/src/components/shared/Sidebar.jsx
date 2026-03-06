import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FaBars,
  FaChevronLeft,
  FaChevronRight,
  FaCog,
  FaRegCalendarAlt,
  FaTasks,
  FaTachometerAlt,
  FaUsers,
} from 'react-icons/fa';

const getUserRoleFromStorage = () => {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.role || null;
  } catch {
    return null;
  }
};

const Sidebar = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);

  const role = useMemo(() => getUserRoleFromStorage(), []);

  const activeKey = useMemo(() => {
    if (location.pathname === '/admin' || location.pathname === '/supervisor') return 'teams';

    if (location.pathname === '/dashboard') {
      const tab = new URLSearchParams(location.search).get('tab') || 'dashboard';
      if (tab === 'tasks') return 'tasks';
      if (tab === 'routines') return 'routines';
      if (tab === 'profile') return 'setting';
      return 'dashboard';
    }

    return null;
  }, [location.pathname, location.search]);

  const teamsDisabled = !['admin', 'supervisor'].includes(role);

  const items = [
    { key: 'dashboard', label: 'Dashboard', icon: FaTachometerAlt },
    { key: 'tasks', label: 'Tasks', icon: FaTasks },
    { key: 'routines', label: 'Routines', icon: FaRegCalendarAlt },
    { key: 'teams', label: 'Teams', icon: FaUsers, disabled: teamsDisabled },
    { key: 'setting', label: 'Setting', icon: FaCog },
  ];

  const handleSelect = (key) => {
    if (key === 'dashboard') navigate('/dashboard?tab=dashboard');
    else if (key === 'tasks') navigate('/dashboard?tab=tasks');
    else if (key === 'routines') navigate('/dashboard?tab=routines');
    else if (key === 'setting') navigate('/dashboard?tab=profile');
    else if (key === 'teams') {
      if (teamsDisabled) return;
      if (role === 'admin') navigate('/admin');
      else navigate('/supervisor');
    }
  };

  return (
    <aside className={`h-full bg-white border-r border-gray-200 ${collapsed ? 'w-16' : 'w-64'}`}>
      <div className="p-4">
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center justify-center h-9 w-9 rounded-md text-gray-700" title="Menu" aria-hidden="true">
            <FaBars className="h-4 w-4" />
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="ml-auto inline-flex items-center justify-center h-9 w-9 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <FaChevronRight className="h-4 w-4" /> : <FaChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className={`mt-4 space-y-1 ${collapsed ? 'flex flex-col items-center' : ''}`}>
          {items.map((item) => {
            const isActive = item.key === activeKey;
            const isDisabled = Boolean(item.disabled);
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelect(item.key)}
                disabled={isDisabled}
                title={collapsed ? item.label : undefined}
                className={`${collapsed ? 'w-10 justify-center' : 'w-full text-left'} px-3 py-2 rounded-md text-sm font-medium transition-colors duration-200 flex items-center ${
                  isDisabled
                    ? 'text-gray-400 cursor-not-allowed'
                    : isActive
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Icon className={collapsed ? 'h-4 w-4' : 'h-4 w-4 mr-2'} />
                {!collapsed && item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};

export default Sidebar;
