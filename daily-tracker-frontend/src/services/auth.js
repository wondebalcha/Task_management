import api from './api';

// Auth Services
export const login = async (username, password) => {
  try {
    const response = await api.post('auth/token/', { username, password });
    
    if (response.data.access) {
      localStorage.setItem('access_token', response.data.access);
      localStorage.setItem('refresh_token', response.data.refresh);
      
      // Get user profile immediately after login
      const profile = await getProfile();
      return { ...response.data, user: profile };
    }
    
    return response.data;
  } catch (error) {
    throw new Error(error.response?.data?.detail || 'Login failed. Please check your credentials.');
  }
};

export const refreshToken = async () => {
  const refresh = localStorage.getItem('refresh_token');
  if (!refresh) {
    throw new Error('No refresh token available');
  }
  
  try {
    const response = await api.post('token/refresh/', { refresh });
    localStorage.setItem('access_token', response.data.access);
    // If backend rotates refresh tokens, persist the new refresh token.
    if (response.data.refresh) {
      localStorage.setItem('refresh_token', response.data.refresh);
    }
    return response.data;
  } catch (error) {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    throw new Error('Session expired. Please login again.');
  }
};

export const register = async (userData) => {
  try {
    const response = await api.post('auth/register/', userData, {
      headers: { Authorization: undefined }
    });
    return response.data;
  } catch (error) {
    const data = error.response?.data;
    throw new Error(
      data?.username?.[0] ||
      data?.email?.[0] ||
      data?.first_name?.[0] ||
      data?.last_name?.[0] ||
      data?.password?.[0] ||
      'Registration failed. Please check your information.'
    );
  }
};

// User Services
export const getProfile = async () => {
  try {
    const response = await api.get('users/profile/');
    return response.data;
  } catch (error) {
    const detail = error?.data?.detail || error?.message || 'Please login again.';
    const err = new Error('Failed to fetch profile: ' + detail);
    err.status = error?.status;
    err.data = error?.data;
    throw err;
  }
};

export const updateProfile = async (profileData) => {
  try {
    const response = await api.put('users/profile/', profileData);
    return response.data;
  } catch (error) {
    const data = error.response?.data;
    let details = 'Invalid data';

    if (typeof data === 'string') {
      details = data;
    } else if (data?.detail) {
      details = data.detail;
    } else if (data && typeof data === 'object') {
      details = Object.entries(data)
        .map(([key, value]) => {
          if (Array.isArray(value)) return `${key}: ${value.join(', ')}`;
          return `${key}: ${String(value)}`;
        })
        .join(' | ');
    }

    throw new Error('Failed to update profile: ' + details);
  }
};
// Add this to your existing auth services file
export const uploadProfilePhoto = async (photoFile) => {
  try {
    const formData = new FormData();
    formData.append('photo', photoFile);
    
    const response = await api.put('users/profile/photo/', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  } catch (error) {
    throw new Error('Failed to upload profile photo: ' + (error.response?.data?.detail || 'Server error'));
  }
};

// Task Services
export const getTasks = async (params = {}) => {
  try {
    const response = await api.get('tasks/', { params });
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch tasks: ' + (error.response?.data?.detail || 'Server error'));
  }
};

export const getTaskById = async (id) => {
  try {
    const response = await api.get(`tasks/${id}/`);
    return response.data;
  } catch (error) {
    throw new Error('Task not found: ' + (error.response?.data?.detail || 'Invalid task ID'));
  }
};

export const createTask = async (taskData) => {
  try {
    const response = await api.post('tasks/', taskData);
    return response.data;
  } catch (error) {
    const data = error.response?.data;
    let details = data?.detail || 'Invalid data';
    if (data && typeof data === 'object' && !data.detail) {
      details = Object.entries(data)
        .map(([key, value]) => {
          if (Array.isArray(value)) return `${key}: ${value.join(', ')}`;
          return `${key}: ${String(value)}`;
        })
        .join(' | ');
    }
    throw new Error('Failed to create task: ' + details);
  }
};

export const updateTask = async (id, taskData) => {
  try {
    const response = await api.patch(`tasks/${id}/`, taskData);
    return response.data;
  } catch (error) {
    const data = error.response?.data;
    let details = data?.detail || 'Invalid data';
    if (data && typeof data === 'object' && !data.detail) {
      details = Object.entries(data)
        .map(([key, value]) => {
          if (Array.isArray(value)) return `${key}: ${value.join(', ')}`;
          return `${key}: ${String(value)}`;
        })
        .join(' | ');
    }
    throw new Error('Failed to update task: ' + details);
  }
};

export const markTaskCompleted = async (id) => {
  try {
    const response = await api.post(`tasks/${id}/mark_completed/`);
    return response.data;
  } catch (error) {
    throw new Error('Failed to mark task complete: ' + (error.response?.data?.detail || 'Server error'));
  }
};

export const deleteTask = async (id) => {
  try {
    await api.delete(`tasks/${id}/`);
    return { success: true };
  } catch (error) {
    throw new Error('Failed to delete task: ' + (error.response?.data?.detail || 'Server error'));
  }
};

// Special Task Endpoints
export const getTodayTasks = async (page = 1) => {
  try {
    const response = await api.get('tasks/today/', { params: { page } });
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch today\'s tasks');
  }
};

export const getTaskHistory = async (page = 1) => {
  try {
    const response = await api.get('tasks/history/', { params: { page } });
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch task history');
  }
};

export const getTaskSummary = async () => {
  try {
    const response = await api.get('tasks/summary/');
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch task summary');
  }
};

export const getTaskStats = async () => {
  try {
    const response = await api.get('tasks/stats/');
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch task stats');
  }
};

export const getTeamTasks = async () => {
  try {
    const response = await api.get('tasks/team/');
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch team tasks');
  }
};

export const getTaskReport = async () => {
  try {
    const response = await api.get('tasks/report/');
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch task report');
  }
};

export const getRoutineReport = async () => {
  try {
    const response = await api.get('routines/report/');
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch routine report');
  }
};

export const checkRoutinesDueToday = async () => {
  try {
    const response = await api.get('routines/due_today/');
    return response.data;
  } catch (error) {
    // Non-fatal: app can still function without this pre-check
    return { results: [], created_notifications: 0 };
  }
};

// Routine Services
// export const getRoutines = async () => {
//   try {
//     const response = await api.get('routines/');
//     return response.data;
//   } catch (error) {
//     throw new Error('Failed to fetch routines');
//   }
// };

// export const createRoutine = async (routineData) => {
//   try {
//     const response = await api.post('routines/', routineData);
//     return response.data;
//   } catch (error) {
//     throw new Error('Failed to create routine: ' + (error.response?.data?.detail || 'Invalid data'));
//   }
// };

// export const updateRoutine = async (id, routineData) => {
//   try {
//     const response = await api.patch(`routines/${id}/`, routineData);
//     return response.data;
//   } catch (error) {
//     throw new Error('Failed to update routine: ' + (error.response?.data?.detail || 'Invalid data'));
//   }
// };

// export const deleteRoutine = async (id) => {
//   try {
//     await api.delete(`routines/${id}/`);
//     return { success: true };
//   } catch (error) {
//     throw new Error('Failed to delete routine');
//   }
// };

// Routine Services
export const getRoutines = async (page = 1) => {
  try {
    const response = await api.get('routines/', { params: { page } });
    return response.data; // Returns paginated response with results array
  } catch (error) {
    console.error('Error fetching routines:', error);
    throw new Error('Failed to fetch routines');
  }
};

export const createRoutine = async (routineData) => {
  try {
    const response = await api.post('routines/', routineData);
    return response.data;
  } catch (error) {
    console.error('Error creating routine:', error);
    throw new Error('Failed to create routine: ' + (error.response?.data?.detail || 'Invalid data'));
  }
};

export const updateRoutine = async (id, routineData) => {
  try {
    const response = await api.patch(`routines/${id}/`, routineData);
    return response.data;
  } catch (error) {
    console.error('Error updating routine:', error);
    throw new Error('Failed to update routine: ' + (error.response?.data?.detail || 'Invalid data'));
  }
};

export const deleteRoutine = async (id) => {
  try {
    await api.delete(`routines/${id}/`);
    return { success: true };
  } catch (error) {
    console.error('Error deleting routine:', error);
    throw new Error('Failed to delete routine');
  }
};

export const completeRoutine = async (id, date = null) => {
  try {
    const payload = date ? { date } : {};
    const response = await api.post(`routines/${id}/complete/`, payload);
    return response.data;
  } catch (error) {
    const data = error.response?.data;
    const msg =
      data?.date?.[0] ||
      data?.detail ||
      error.response?.data?.detail ||
      'Server error';
    throw new Error('Failed to complete routine: ' + msg);
  }
};

export const getRoutineHistory = async (id, page = 1) => {
  try {
    const response = await api.get(`routines/${id}/history/`, { params: { page } });
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch routine history');
  }
};

export const getAllRoutineHistory = async (page = 1) => {
  try {
    const response = await api.get('routines/history/', { params: { page } });
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch routine history');
  }
};

// Comment Services
export const getComments = async (taskId = null) => {
  try {
    const params = taskId ? { task: taskId } : {};
    const response = await api.get('comments/', { params });
    const data = response.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.results)) return data.results;
    return [];
  } catch (error) {
    throw new Error('Failed to fetch comments');
  }
};

export const createComment = async (commentData) => {
  try {
    const response = await api.post('comments/', commentData);
    return response.data;
  } catch (error) {
    throw new Error('Failed to create comment: ' + (error.response?.data?.detail || 'Invalid data'));
  }
};

export const deleteComment = async (id) => {
  try {
    await api.delete(`comments/${id}/`);
    return { success: true };
  } catch (error) {
    throw new Error('Failed to delete comment');
  }
};

// Notifications
export const getNotifications = async () => {
  try {
    const response = await api.get('notifications/');
    const data = response.data;
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.results)) return data.results;
    return [];
  } catch (error) {
    throw new Error('Failed to fetch notifications');
  }
};

export const markNotificationRead = async (id) => {
  try {
    const response = await api.post(`notifications/${id}/mark_read/`);
    return response.data;
  } catch (error) {
    throw new Error('Failed to mark notification as read');
  }
};

export const markAllNotificationsRead = async () => {
  try {
    const response = await api.post('notifications/mark_all_read/');
    return response.data;
  } catch (error) {
    throw new Error('Failed to mark all notifications as read');
  }
};
export const logout = () => {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  // Optional: Clear any other user-related data
  localStorage.removeItem('user');
  window.location.href = '/login'; // Force full page reload to clear state
};
export const changePassword = async (passwordData) => {
  try {
    const response = await api.post('users/change_password/', passwordData);
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.old_password?.[0] ||
      error.response?.data?.new_password?.[0] ||
      'Failed to change password. Please check your current password and try again.'
    );
  }
};

export const getUsers = async (params = {}) => {
  try {
    const response = await api.get('users/', { params });
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch users: ' + (error.response?.data?.detail || 'Server error'));
  }
};

// Team Services
export const getTeams = async (params = {}) => {
  try {
    const response = await api.get('teams/', { params });
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch teams: ' + (error.response?.data?.detail || 'Server error'));
  }
};

export const createTeam = async (teamData) => {
  try {
    const response = await api.post('teams/', teamData);
    return response.data;
  } catch (error) {
    throw new Error('Failed to create team: ' + (error.response?.data?.detail || 'Invalid data'));
  }
};

export const updateTeam = async (id, teamData) => {
  try {
    const response = await api.patch(`teams/${id}/`, teamData);
    return response.data;
  } catch (error) {
    throw new Error('Failed to update team: ' + (error.response?.data?.detail || 'Invalid data'));
  }
};

export const deleteTeam = async (id) => {
  try {
    await api.delete(`teams/${id}/`);
    return { success: true };
  } catch (error) {
    throw new Error('Failed to delete team: ' + (error.response?.data?.detail || 'Server error'));
  }
};

export const getTeamMembers = async (teamId) => {
  try {
    const response = await api.get(`teams/${teamId}/members/`);
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch team members: ' + (error.response?.data?.detail || 'Server error'));
  }
};

export const addTeamMember = async (teamId, payload) => {
  try {
    const response = await api.post(`teams/${teamId}/members/add/`, payload);
    return response.data;
  } catch (error) {
    throw new Error('Failed to add member: ' + (error.response?.data?.detail || 'Invalid data'));
  }
};

export const removeTeamMember = async (teamId, payload) => {
  try {
    const response = await api.post(`teams/${teamId}/members/remove/`, payload);
    return response.data;
  } catch (error) {
    throw new Error('Failed to remove member: ' + (error.response?.data?.detail || 'Invalid data'));
  }
};

export const getMainTasks = async (params = {}) => {
  try {
    const response = await api.get('tasks/main/', { params });
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch main tasks: ' + (error.response?.data?.detail || 'Server error'));
  }
};

export default {
  // Auth
  login,
  logout,
  register,
  refreshToken,

  // User
  getProfile,
  updateProfile,
  getUsers,
  changePassword,

  // Teams
  getTeams,
  createTeam,
  updateTeam,
  deleteTeam,
  getTeamMembers,
  addTeamMember,
  removeTeamMember,

  // Tasks
  getTasks,
  getMainTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
  markTaskCompleted,
  getTodayTasks,
  getTaskHistory,
  getTaskSummary,
  getTaskStats,
  getTeamTasks,
  getTaskReport,
  getRoutineReport,

  // Routines
  getRoutines,
  createRoutine,
  updateRoutine,
  deleteRoutine,
  checkRoutinesDueToday,
  completeRoutine,
  getRoutineHistory,
  getAllRoutineHistory,

  // Comments
  getComments,
  createComment,
  deleteComment,

  // Notifications
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};