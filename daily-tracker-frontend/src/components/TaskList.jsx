import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  getTasks, 
  getTodayTasks, 
  getTaskHistory,
  getMainTasks,
  createTask,
  updateTask,
  markTaskCompleted,
  deleteTask,
  getComments,
  createComment,
  deleteComment
} from '../services/auth';
import TaskForm from './TaskForm';
import { 
  FaCheckCircle, 
  FaEdit, 
  FaTrash, 
  FaClock,
  FaSearch,
  FaPlus,
  FaTasks,
  FaCalendarDay,
  FaHistory,
  FaList,
  FaEye,
  FaChevronLeft,
  FaChevronRight,
  FaChevronUp,
  FaChevronDown,
  FaSort,
  FaFilter,
  FaEllipsisV,
  FaRegCalendarAlt,
  FaRegClock,
  FaTimes,
  FaSitemap
} from 'react-icons/fa';

const TaskList = ({ showFormInitially = false }) => {
  const [tasks, setTasks] = useState([]);
  const [view, setView] = useState('all');
  const [loading, setLoading] = useState(true);
  const [editingTask, setEditingTask] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPriority, setFilterPriority] = useState('all');
  const [error, setError] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [showTaskForm, setShowTaskForm] = useState(showFormInitially);
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'asc' });
  const [showFilters, setShowFilters] = useState(false);
  const [comments, setComments] = useState({});
  const [newComment, setNewComment] = useState('');
  const [mainTaskOptions, setMainTaskOptions] = useState([]);
  const [expandedMainTasks, setExpandedMainTasks] = useState(() => new Set());
  const [pagination, setPagination] = useState({
    count: 0,
    next: null,
    previous: null,
    currentPage: 1,
  });

  const formatUserName = (user) => {
    if (!user) return 'Unknown';
    const first = (user.first_name || '').trim();
    const last = (user.last_name || '').trim();
    const full = `${first} ${last}`.trim();
    return full || user.username || user.email || 'Unknown';
  };

  // Status badge component
  const StatusBadge = ({ status }) => {
    const statusMap = {
      'completed': { color: 'bg-green-100 text-green-800', icon: <FaCheckCircle className="mr-1 text-green-500" /> },
      'not_started': { color: 'bg-yellow-100 text-yellow-800', icon: <FaClock className="mr-1 text-yellow-500" /> },
      'pending': { color: 'bg-yellow-100 text-yellow-800', icon: <FaClock className="mr-1 text-yellow-500" /> },
      'in_progress': { color: 'bg-blue-100 text-blue-800', icon: <FaClock className="mr-1 text-blue-500" /> },
      'in-progress': { color: 'bg-blue-100 text-blue-800', icon: <FaClock className="mr-1 text-blue-500" /> },
      'missed': { color: 'bg-red-100 text-red-800', icon: <FaClock className="mr-1 text-red-500" /> },
    };
    
    const normalized = (status || '').toString();
    const statusText = normalized === 'in-progress' || normalized === 'in_progress'
      ? 'In Progress'
      : normalized === 'not_started'
      ? 'Not Started'
      : normalized.charAt(0).toUpperCase() + normalized.slice(1);
    
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${statusMap[status]?.color || 'bg-gray-100 text-gray-800'}`}>
        {statusMap[status]?.icon}
        {statusText}
      </span>
    );
  };

  // Priority badge component
  const PriorityBadge = ({ priority }) => {
    const priorityMap = {
      'high': { color: 'bg-red-100 text-red-800', text: 'High' },
      'medium': { color: 'bg-yellow-100 text-yellow-800', text: 'Medium' },
      'low': { color: 'bg-green-100 text-green-800', text: 'Low' }
    };
    
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${priorityMap[priority]?.color || 'bg-gray-100 text-gray-800'}`}>
        {priorityMap[priority]?.text || priority}
      </span>
    );
  };

  // Type badge component
  const TypeBadge = ({ type }) => {
    const typeMap = {
      'work': { color: 'bg-purple-100 text-purple-800', text: 'Work' },
      'personal': { color: 'bg-indigo-100 text-indigo-800', text: 'Personal' },
      'health': { color: 'bg-pink-100 text-pink-800', text: 'Health' },
      'education': { color: 'bg-blue-100 text-blue-800', text: 'Education' }
    };
    
    return (
      <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${typeMap[type]?.color || 'bg-gray-100 text-gray-800'}`}>
        {typeMap[type]?.text || type}
      </span>
    );
  };

  // Fetch tasks
  const fetchTasks = async () => {
    try {
      setLoading(true);
      setError(null);
      let taskData;
      let mainTasksData;
      
      const page = pagination.currentPage || 1;

      if (view === 'today') {
        [taskData, mainTasksData] = await Promise.all([getTodayTasks(page), getMainTasks()]);
      } else if (view === 'history') {
        [taskData, mainTasksData] = await Promise.all([getTaskHistory(page), getMainTasks()]);
      } else {
        [taskData, mainTasksData] = await Promise.all([getTasks({ page }), getMainTasks()]);
      }

      if (Array.isArray(taskData)) {
        setTasks(taskData);
        setPagination((prev) => ({
          ...prev,
          count: taskData.length,
          next: null,
          previous: null,
        }));
      } else {
        const results = taskData?.results || [];
        setTasks(Array.isArray(results) ? results : []);
        setPagination((prev) => ({
          ...prev,
          count: taskData?.count ?? results.length,
          next: taskData?.next ?? null,
          previous: taskData?.previous ?? null,
        }));
      }

      const mains = Array.isArray(mainTasksData) ? mainTasksData : mainTasksData?.results || [];
      setMainTaskOptions(mains);
    } catch (err) {
      console.error('Error fetching tasks:', err);
      setError('Failed to load tasks. Please try again.');
      setTasks([]);
      setMainTaskOptions([]);
      setPagination((prev) => ({ ...prev, count: 0, next: null, previous: null }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, [view, pagination.currentPage]);

  const handlePageChange = (newPage) => {
    setPagination((prev) => ({ ...prev, currentPage: Math.max(1, Number(newPage) || 1) }));
  };

  // Task operations
  const handleCreateTask = async (taskData) => {
    try {
      await createTask(taskData);
      await fetchTasks();
      setShowTaskForm(false);
    } catch (err) {
      console.error('Error creating task:', err);
      setError(err?.message || 'Failed to create task. Please try again.');
    }
  };

  const handleUpdateTask = async (taskData) => {
    const ok = window.confirm('Save changes to this task?');
    if (!ok) return;
    try {
      await updateTask(editingTask.id, taskData);
      await fetchTasks();
      setEditingTask(null);
      setShowTaskForm(false);
    } catch (err) {
      console.error('Error updating task:', err);
      setError(err?.message || 'Failed to update task. Please try again.');
    }
  };

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      const ok = window.confirm(`Change task status to "${String(newStatus).replace(/_/g, ' ')}"?`);
      if (!ok) return false;
      if (newStatus === 'completed') {
        await markTaskCompleted(taskId);
      } else {
        await updateTask(taskId, { status: newStatus });
      }
      await fetchTasks();
      return true;
    } catch (err) {
      console.error('Error changing status:', err);
      setError('Failed to update status. Please try again.');
      return false;
    }
  };

  const handleDeleteTask = async (id) => {
    const ok = window.confirm('Delete this task? This action cannot be undone.');
    if (!ok) return;
    try {
      await deleteTask(id);
      await fetchTasks();
    } catch (err) {
      console.error('Error deleting task:', err);
      setError('Failed to delete task. Please try again.');
    }
  };

  const toggleExpandedMainTask = (taskId) => {
    setExpandedMainTasks((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  // Sorting functionality
  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedTasks = React.useMemo(() => {
    let sortableTasks = [...tasks];
    if (sortConfig.key) {
      sortableTasks.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    return sortableTasks;
  }, [tasks, sortConfig]);

  // Filter tasks
  const filteredTasks = sortedTasks.filter(task => {
    const titleMatch = task.title?.toLowerCase().includes(searchTerm.toLowerCase());
    const descMatch = task.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const priorityMatch = filterPriority === 'all' || task.priority === filterPriority;
    
    return (titleMatch || descMatch) && priorityMatch;
  });

  const visibleTaskRows = React.useMemo(() => {
    const allTasksById = new Map(filteredTasks.map((task) => [task.id, task]));
    const rows = [];
    const renderedIds = new Set();

    for (const task of filteredTasks) {
      if (task.parent_task) continue;

      const nested = Array.isArray(task.subtasks) ? task.subtasks : [];
      const normalizedNested = nested
        .map((st) => allTasksById.get(st.id) || st)
        .filter((st) => {
          if (!searchTerm && filterPriority === 'all') return true;
          const titleMatch = st?.title?.toLowerCase().includes(searchTerm.toLowerCase());
          const descMatch = st?.description?.toLowerCase().includes(searchTerm.toLowerCase());
          const priorityMatch = filterPriority === 'all' || st?.priority === filterPriority;
          return (titleMatch || descMatch) && priorityMatch;
        });

      const mainHasMatch = (() => {
        const titleMatch = task.title?.toLowerCase().includes(searchTerm.toLowerCase());
        const descMatch = task.description?.toLowerCase().includes(searchTerm.toLowerCase());
        const priorityMatch = filterPriority === 'all' || task.priority === filterPriority;
        return (titleMatch || descMatch) && priorityMatch;
      })();

      if (!mainHasMatch && normalizedNested.length === 0) continue;

      rows.push({ task, level: 0 });
      renderedIds.add(task.id);

      if (expandedMainTasks.has(task.id)) {
        for (const subtask of normalizedNested) {
          rows.push({ task: subtask, level: 1, parentId: task.id, parentTitle: task.title });
          renderedIds.add(subtask.id);
        }
      }
    }

    for (const task of filteredTasks) {
      if (!task.parent_task || renderedIds.has(task.id)) continue;
      const parent = allTasksById.get(task.parent_task);
      rows.push({
        task,
        level: 1,
        parentId: task.parent_task,
        parentTitle: parent?.title || `Parent #${task.parent_task}`,
      });
    }

    return rows;
  }, [filteredTasks, expandedMainTasks, searchTerm, filterPriority]);

  const openTaskModal = async (task) => {
    setSelectedTask(task);
    setNewComment('');

    if (!task?.id) return;
    if (comments[task.id]) return;

    try {
      const taskComments = await getComments(task.id);
      const normalizedComments = Array.isArray(taskComments) ? taskComments : taskComments?.results || [];
      setComments(prev => ({ ...prev, [task.id]: normalizedComments }));
    } catch (error) {
      console.error('Failed to fetch comments:', error);
      setComments(prev => ({ ...prev, [task.id]: [] }));
    }
  };

  // Comment handlers
  const handleAddComment = async (taskId) => {
    if (!newComment.trim()) return;
    
    try {
      const comment = await createComment({ task: taskId, comment_text: newComment });
      setComments(prev => ({
        ...prev,
        [taskId]: [...(prev[taskId] || []), comment]
      }));
      setNewComment('');
    } catch (error) {
      console.error('Failed to add comment:', error);
    }
  };

  const handleDeleteComment = async (commentId, taskId) => {
    try {
      await deleteComment(commentId);
      setComments(prev => ({
        ...prev,
        [taskId]: (prev[taskId] || []).filter(comment => comment.id !== commentId)
      }));
    } catch (error) {
      console.error('Failed to delete comment:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <div className="text-red-500 mb-4">{error}</div>
        <button
          onClick={fetchTasks}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header and controls */}
      <div className="bg-white p-4 rounded-xl shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
            <h3 className="text-2xl font-bold text-gray-800 whitespace-nowrap">
              My Tasks
            </h3>

            {/* View selector (tags) */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                className={`px-4 py-2 text-sm rounded-lg border flex items-center transition-colors ${
                  view === 'today'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
                onClick={() => {
                  setPagination((prev) => ({ ...prev, currentPage: 1 }));
                  setView('today');
                }}
                type="button"
              >
                <FaCalendarDay className="mr-2" /> Today
              </button>
              <button
                className={`px-4 py-2 text-sm rounded-lg border flex items-center transition-colors ${
                  view === 'history'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
                onClick={() => {
                  setPagination((prev) => ({ ...prev, currentPage: 1 }));
                  setView('history');
                }}
                type="button"
              >
                <FaHistory className="mr-2" /> History
              </button>
              <button
                className={`px-4 py-2 text-sm rounded-lg border flex items-center transition-colors ${
                  view === 'all'
                    ? 'bg-blue-50 border-blue-500 text-blue-700'
                    : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                }`}
                onClick={() => {
                  setPagination((prev) => ({ ...prev, currentPage: 1 }));
                  setView('all');
                }}
                type="button"
              >
                <FaList className="mr-2" /> All Tasks
              </button>
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-500 text-white text-sm font-medium rounded-lg hover:from-blue-700 hover:to-blue-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 flex items-center shadow-md whitespace-nowrap"
            onClick={() => {
              setEditingTask(null);
              setShowTaskForm(true);
            }}
            type="button"
          >
            <FaPlus className="mr-2" />
            Add Task
          </motion.button>
        </div>
      </div>

      {/* Search and Filter Controls */}
      <div className="bg-white p-4 rounded-xl shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="search" className="sr-only">Search tasks</label>
            <div className="relative rounded-lg shadow-sm">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                <FaSearch className="h-4 w-4" />
              </div>
              <input
                type="text"
                id="search"
                className="block w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 sm:text-sm transition-all"
                placeholder="Search tasks by title or description..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="flex space-x-2">
            <div className="flex-1">
              <label htmlFor="priority-filter" className="sr-only">Filter by priority</label>
              <select
                id="priority-filter"
                className="block w-full pl-3 pr-10 py-2.5 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm transition-all"
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
              >
                <option value="all">All Priorities</option>
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`px-3 py-2.5 border rounded-lg flex items-center ${
                showFilters ? 'bg-blue-50 border-blue-500 text-blue-600' : 'border-gray-300 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <FaFilter className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Additional Filters */}
        {showFilters && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="mt-4 pt-4 border-t border-gray-200"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <div className="flex space-x-2">
                  <button className="px-3 py-1.5 text-xs rounded-full bg-gray-100 text-gray-800">All</button>
                  <button className="px-3 py-1.5 text-xs rounded-full bg-green-100 text-green-800">Completed</button>
                  <button className="px-3 py-1.5 text-xs rounded-full bg-yellow-100 text-yellow-800">Pending</button>
                  <button className="px-3 py-1.5 text-xs rounded-full bg-blue-100 text-blue-800">In Progress</button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <div className="flex space-x-2">
                  <button className="px-3 py-1.5 text-xs rounded-full bg-gray-100 text-gray-800">All</button>
                  <button className="px-3 py-1.5 text-xs rounded-full bg-purple-100 text-purple-800">Work</button>
                  <button className="px-3 py-1.5 text-xs rounded-full bg-indigo-100 text-indigo-800">Personal</button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date Range</label>
                <div className="flex space-x-2">
                  <button className="px-3 py-1.5 text-xs rounded-full bg-gray-100 text-gray-800">Today</button>
                  <button className="px-3 py-1.5 text-xs rounded-full bg-gray-100 text-gray-800">Week</button>
                  <button className="px-3 py-1.5 text-xs rounded-full bg-gray-100 text-gray-800">Month</button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Tasks List */}
      {visibleTaskRows.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl shadow-sm">
          <div className="mx-auto h-24 w-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
            <FaTasks className="h-12 w-12 text-gray-400" />
          </div>
          <h3 className="text-lg font-medium text-gray-900">No tasks found</h3>
          <p className="mt-2 text-sm text-gray-500">
            {searchTerm || filterPriority !== 'all' 
              ? "Try adjusting your search or filter criteria" 
              : "Get started by creating a new task"}
          </p>
          <div className="mt-6">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
              onClick={() => setShowTaskForm(true)}
            >
              <FaPlus className="-ml-1 mr-2 h-4 w-4" />
              New Task
            </motion.button>
          </div>
        </div>
      ) : (
        <div className="bg-white shadow overflow-hidden rounded-xl">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button 
                      onClick={() => requestSort('title')}
                      className="flex items-center group"
                    >
                      Title
                      <span className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {sortConfig.key === 'title' ? (
                          sortConfig.direction === 'asc' ? <FaChevronUp className="h-3 w-3" /> : <FaChevronDown className="h-3 w-3" />
                        ) : <FaSort className="h-3 w-3 text-gray-300" />}
                      </span>
                    </button>
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button 
                      onClick={() => requestSort('date')}
                      className="flex items-center group"
                    >
                      Date & Time
                      <span className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {sortConfig.key === 'date' ? (
                          sortConfig.direction === 'asc' ? <FaChevronUp className="h-3 w-3" /> : <FaChevronDown className="h-3 w-3" />
                        ) : <FaSort className="h-3 w-3 text-gray-300" />}
                      </span>
                    </button>
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button 
                      onClick={() => requestSort('priority')}
                      className="flex items-center group"
                    >
                      Priority
                      <span className="ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {sortConfig.key === 'priority' ? (
                          sortConfig.direction === 'asc' ? <FaChevronUp className="h-3 w-3" /> : <FaChevronDown className="h-3 w-3" />
                        ) : <FaSort className="h-3 w-3 text-gray-300" />}
                      </span>
                    </button>
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {visibleTaskRows.map((row) => {
                  const task = row.task;
                  const level = row.level;
                  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
                  const isMain = !task.parent_task;
                  const hasSubtasks = isMain && subtasks.length > 0;
                  const isExpanded = expandedMainTasks.has(task.id);

                  return (
                  <React.Fragment key={`${task.id}-${level}`}>
                    <tr className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className={`flex items-center ${level === 1 ? 'pl-6' : ''}`}>
                          {hasSubtasks && (
                            <button
                              type="button"
                              onClick={() => toggleExpandedMainTask(task.id)}
                              className="mr-2 text-gray-500 hover:text-gray-700"
                              title={isExpanded ? 'Collapse subtasks' : 'Expand subtasks'}
                            >
                              {isExpanded ? <FaChevronDown className="h-3 w-3" /> : <FaChevronUp className="h-3 w-3" />}
                            </button>
                          )}
                          {!hasSubtasks && level === 1 && <FaSitemap className="mr-2 h-3 w-3 text-gray-400" />}
                          <div className="text-sm font-medium text-gray-900">{task.title}</div>
                          {level === 1 && (
                            <span className="ml-2 text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
                              Subtask
                            </span>
                          )}
                        </div>
                        {level === 1 && row.parentTitle && (
                          <div className="text-xs text-gray-500 pl-6 mt-1">Parent: {row.parentTitle}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <FaRegCalendarAlt className="flex-shrink-0 mr-2 text-gray-400" />
                          <div className="text-sm text-gray-900">
                            {new Date(task.date).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric'
                            })}
                          </div>
                          {task.start_time && (
                            <>
                              <FaRegClock className="flex-shrink-0 ml-3 mr-1 text-gray-400" />
                              <div className="text-sm text-gray-500">
                                {task.start_time}
                                {task.end_time && ` - ${task.end_time}`}
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <StatusBadge status={task.status} />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <TypeBadge type={task.type} />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-2">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openTaskModal(task);
                            }}
                            className="text-gray-700 hover:text-gray-900 p-1 rounded-full hover:bg-gray-50 transition-colors"
                            title="View"
                            type="button"
                          >
                            <FaEye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingTask(task);
                              setShowTaskForm(true);
                            }}
                            className="text-blue-600 hover:text-blue-900 p-1 rounded-full hover:bg-blue-50 transition-colors"
                            title="Edit"
                            type="button"
                          >
                            <FaEdit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTask(task.id);
                            }}
                            className="text-red-600 hover:text-red-900 p-1 rounded-full hover:bg-red-50 transition-colors"
                            title="Delete"
                            type="button"
                          >
                            <FaTrash className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  </React.Fragment>
                )})}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(pagination.next || pagination.previous) && (
        <div className="flex justify-between items-center bg-white rounded-lg border border-gray-200 shadow-sm p-4">
          <button
            type="button"
            onClick={() => handlePageChange(pagination.currentPage - 1)}
            disabled={!pagination.previous}
            className={`px-4 py-2 rounded-lg flex items-center ${!pagination.previous ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'} transition-colors`}
          >
            <FaChevronLeft className="mr-1" /> Previous
          </button>
          <span className="text-sm text-gray-600">
            Page {pagination.currentPage}
          </span>
          <button
            type="button"
            onClick={() => handlePageChange(pagination.currentPage + 1)}
            disabled={!pagination.next}
            className={`px-4 py-2 rounded-lg flex items-center ${!pagination.next ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'} transition-colors`}
          >
            Next <FaChevronRight className="ml-1" />
          </button>
        </div>
      )}

      {/* Task Details Modal */}
      <AnimatePresence>
        {selectedTask && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
            onClick={() => setSelectedTask(null)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6">
                <div className="flex justify-between items-start">
                  <h3 className="text-2xl font-bold text-gray-800">{selectedTask.title}</h3>
                  <button 
                    onClick={() => setSelectedTask(null)}
                    className="text-gray-400 hover:text-gray-500 transition-colors"
                    type="button"
                  >
                    <FaTimes className="w-5 h-5" />
                  </button>
                </div>
                
                <div className="mt-6 space-y-6">
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 mb-2">Description</h4>
                    <p className="text-gray-600 bg-gray-50 p-3 rounded-lg">
                      {selectedTask.description || 'No description provided'}
                    </p>
                  </div>

                  {(selectedTask.parent_task || (Array.isArray(selectedTask.subtasks) && selectedTask.subtasks.length > 0)) && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-2">Hierarchy</h4>
                      <div className="bg-gray-50 p-3 rounded-lg space-y-2">
                        {selectedTask.parent_task && (
                          <div className="text-sm text-gray-700">
                            Parent Task: {tasks.find((t) => t.id === selectedTask.parent_task)?.title || `#${selectedTask.parent_task}`}
                          </div>
                        )}
                        {Array.isArray(selectedTask.subtasks) && selectedTask.subtasks.length > 0 && (
                          <div>
                            <div className="text-xs text-gray-500 mb-1">Subtasks</div>
                            <ul className="space-y-1">
                              {selectedTask.subtasks.map((subtask) => (
                                <li key={subtask.id} className="text-sm text-gray-700">
                                  • {subtask.title}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-2">Status</h4>
                      <select
                        value={selectedTask.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value;
                          (async () => {
                            const applied = await handleStatusChange(selectedTask.id, nextStatus);
                            if (applied) {
                              setSelectedTask({ ...selectedTask, status: nextStatus });
                            }
                          })();
                        }}
                        className="block w-full rounded-lg border border-gray-300 shadow-sm py-2 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                      >
                        <option value="not_started">Not Started</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="missed" disabled>Missed (auto)</option>
                      </select>
                    </div>
                    
                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-2">Priority</h4>
                      <PriorityBadge priority={selectedTask.priority} />
                    </div>
                    
                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-2">Date</h4>
                      <div className="flex items-center text-gray-600">
                        <FaRegCalendarAlt className="mr-2 text-gray-400" />
                        {new Date(selectedTask.date).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </div>
                    </div>
                    
                    {selectedTask.start_time && (
                      <div>
                        <h4 className="text-sm font-medium text-gray-500 mb-2">Time</h4>
                        <div className="flex items-center text-gray-600">
                          <FaRegClock className="mr-2 text-gray-400" />
                          {selectedTask.start_time}
                          {selectedTask.end_time && ` - ${selectedTask.end_time}`}
                        </div>
                      </div>
                    )}
                    
                    {selectedTask.type && (
                      <div>
                        <h4 className="text-sm font-medium text-gray-500 mb-2">Type</h4>
                        <TypeBadge type={selectedTask.type} />
                      </div>
                    )}

                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-2">Created</h4>
                      <div className="flex items-center text-gray-600">
                        <FaRegCalendarAlt className="mr-2 text-gray-400" />
                        {selectedTask.created_at ? new Date(selectedTask.created_at).toLocaleString() : '—'}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-medium text-gray-500 mb-2">Completed</h4>
                      <div className="flex items-center text-gray-600">
                        <FaCheckCircle className="mr-2 text-green-500" />
                        {selectedTask.completed_at ? new Date(selectedTask.completed_at).toLocaleString() : '—'}
                      </div>
                    </div>
                  </div>

                  {/* Comments */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-medium text-gray-500">Comments</h4>
                      <span className="text-xs text-gray-400">
                        {(Array.isArray(comments[selectedTask.id]) ? comments[selectedTask.id].length : 0)} total
                      </span>
                    </div>

                    <div className="space-y-3">
                      {(Array.isArray(comments[selectedTask.id]) ? comments[selectedTask.id] : []).length === 0 ? (
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-sm text-gray-600">
                          No comments yet.
                        </div>
                      ) : (
                        (Array.isArray(comments[selectedTask.id]) ? comments[selectedTask.id] : []).map((comment) => (
                          <div key={comment.id} className="bg-white p-4 rounded-lg border border-gray-200">
                            <div className="flex justify-between items-start gap-3">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm text-gray-900 break-words">{comment.comment_text}</p>
                                <p className="text-xs text-gray-500 mt-2">
                                  {formatUserName(comment.user)} • {comment.timestamp ? new Date(comment.timestamp).toLocaleString() : ''}
                                </p>
                              </div>
                              <button
                                onClick={() => handleDeleteComment(comment.id, selectedTask.id)}
                                className="text-red-500 hover:text-red-700"
                                title="Delete comment"
                                type="button"
                              >
                                <FaTrash className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={newComment}
                          onChange={(e) => setNewComment(e.target.value)}
                          placeholder="Add a comment..."
                          className="flex-1 border rounded-lg px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleAddComment(selectedTask.id);
                            }
                          }}
                        />
                        <button
                          onClick={() => handleAddComment(selectedTask.id)}
                          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
                          type="button"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="mt-8 flex justify-end space-x-3">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setEditingTask(selectedTask);
                      setShowTaskForm(true);
                      setSelectedTask(null);
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    type="button"
                  >
                    Edit Task
                  </motion.button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setSelectedTask(null)}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                    type="button"
                  >
                    Close
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Task Form Modal */}
      <AnimatePresence>
        {showTaskForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          >
            <TaskForm 
              task={editingTask}
              mainTaskOptions={mainTaskOptions}
              onSubmit={editingTask ? handleUpdateTask : handleCreateTask}
              onCancel={() => {
                setShowTaskForm(false);
                setEditingTask(null);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TaskList;