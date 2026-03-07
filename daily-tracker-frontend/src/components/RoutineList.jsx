import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  getRoutines, 
  createRoutine, 
  updateRoutine, 
  deleteRoutine,
  completeRoutine,
  getRoutineHistory,
  getAllRoutineHistory,
} from '../services/auth';
import RoutineForm from './RoutineForm';
import { FaPlus, FaCalendarAlt, FaEdit, FaTrash, FaChevronLeft, FaChevronRight, FaCheckCircle, FaRegCircle, FaHistory } from 'react-icons/fa';
import { FiLoader } from 'react-icons/fi';

const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const parseDateOnlyLocal = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return null;
  // Force local-time parsing for date-only values to avoid timezone shifts.
  return new Date(`${dateStr}T00:00:00`);
};

const formatRecurrence = (routine) => {
  const recurrence = routine?.recurrence || 'once';
  if (recurrence === 'once') return 'Once';

  if (recurrence === 'daily') {
    const days = Array.isArray(routine?.days_of_week) ? routine.days_of_week : [];
    if (!days.length) return 'Daily (Every day)';
    const labels = days
      .slice()
      .sort((a, b) => a - b)
      .map((d) => weekdayLabels[d])
      .filter(Boolean)
      .join(', ');
    return `Daily (${labels})`;
  }

  if (recurrence === 'weekly') {
    const days = Array.isArray(routine?.days_of_week) ? routine.days_of_week : [];
    const labels = days
      .slice()
      .sort((a, b) => a - b)
      .map((d) => weekdayLabels[d])
      .filter(Boolean)
      .join(', ');
    return labels ? `Weekly (${labels})` : 'Weekly';
  }

  if (recurrence === 'monthly') {
    const anchor = parseDateOnlyLocal(routine?.date);
    const dom = routine?.day_of_month || (anchor ? anchor.getDate() : '');
    return `Monthly (Day ${dom})`;
  }

  if (recurrence === 'yearly') {
    const anchor = parseDateOnlyLocal(routine?.date);
    const month = routine?.yearly_month || (anchor ? anchor.getMonth() + 1 : '');
    const day = routine?.yearly_day || (anchor ? anchor.getDate() : '');
    return `Yearly (${month}/${day})`;
  }

  return recurrence;
};

const RoutineList = () => {
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('routines');
  const [completingId, setCompletingId] = useState(null);
  const [historyRoutineId, setHistoryRoutineId] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [historyRange, setHistoryRange] = useState('last_week');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);
  const [historyPagination, setHistoryPagination] = useState({
    count: 0,
    next: null,
    previous: null,
    currentPage: 1
  });
  const [pagination, setPagination] = useState({
    count: 0,
    next: null,
    previous: null,
    currentPage: 1
  });
  const [showRoutineForm, setShowRoutineForm] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const fetchRoutines = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await getRoutines(pagination.currentPage);

        const results = Array.isArray(response) ? response : (response?.results || []);
        setRoutines(results);
        setPagination({
          count: response?.count ?? results.length,
          next: response?.next ?? null,
          previous: response?.previous ?? null,
          currentPage: pagination.currentPage
        });
      } catch (error) {
        console.error('Error fetching routines:', error);
        setError('Failed to load routines. Please try again.');
        setRoutines([]);
      } finally {
        setLoading(false);
      }
    };

    fetchRoutines();
  }, [pagination.currentPage]);

  useEffect(() => {
    if (activeTab !== 'history') return;
    if (!historyRoutineId) {
      setHistoryRoutineId('all');
      return;
    }

    let isMounted = true;
    const fetchHistory = async () => {
      try {
        setHistoryLoading(true);
        setHistoryError(null);
        const page = historyPagination.currentPage || 1;
        const response = historyRoutineId === 'all'
          ? await getAllRoutineHistory(page)
          : await getRoutineHistory(historyRoutineId, page);
        const items = Array.isArray(response) ? response : (response?.results || []);
        if (!isMounted) return;
        setHistoryItems(items);
        setHistoryPagination((prev) => ({
          ...prev,
          count: Array.isArray(response) ? items.length : (response?.count ?? items.length),
          next: Array.isArray(response) ? null : (response?.next ?? null),
          previous: Array.isArray(response) ? null : (response?.previous ?? null),
          currentPage: prev.currentPage
        }));
      } catch (e) {
        if (!isMounted) return;
        setHistoryError(e?.message || 'Failed to load routine history.');
        setHistoryItems([]);
        setHistoryPagination((prev) => ({ ...prev, count: 0, next: null, previous: null }));
      } finally {
        if (isMounted) setHistoryLoading(false);
      }
    };

    fetchHistory();
    return () => { isMounted = false; };
  }, [activeTab, historyRoutineId, routines, historyPagination.currentPage]);

  useEffect(() => {
    if (activeTab !== 'history') return;
    setHistoryPagination((prev) => ({ ...prev, currentPage: 1 }));
  }, [activeTab, historyRoutineId]);

  const handleHistoryPageChange = (newPage) => {
    setHistoryPagination((prev) => ({ ...prev, currentPage: Math.max(1, Number(newPage) || 1) }));
  };

  const handleCreateRoutine = async (routineData) => {
    try {
      const newRoutine = await createRoutine(routineData);
      setRoutines(prev => [newRoutine, ...prev]);
      setShowRoutineForm(false);
    } catch (error) {
      console.error('Error creating routine:', error);
      setError('Failed to create routine. Please try again.');
    }
  };

  const handleUpdateRoutine = async (id, routineData) => {
    const ok = window.confirm('Save changes to this routine?');
    if (!ok) return;
    try {
      const updatedRoutine = await updateRoutine(id, routineData);
      setRoutines(prev => prev.map(routine => 
        routine.id === id ? updatedRoutine : routine
      ));
      setEditingRoutine(null);
      setShowRoutineForm(false);
    } catch (error) {
      console.error('Error updating routine:', error);
      setError('Failed to update routine. Please try again.');
    }
  };

  const handleDeleteRoutine = async (id) => {
    const ok = window.confirm('Delete this routine? This action cannot be undone.');
    if (!ok) return;
    try {
      setDeletingId(id);
      await deleteRoutine(id);
      setRoutines(prev => prev.filter(routine => routine.id !== id));
    } catch (error) {
      console.error('Error deleting routine:', error);
      setError('Failed to delete routine. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleCompleteRoutine = async (routine) => {
    if (!routine?.id) return;
    if (!routine?.is_due_today) return;
    if (routine?.is_completed_today) return;

    const ok = window.confirm('Mark this routine as completed for today?');
    if (!ok) return;

    try {
      setCompletingId(routine.id);
      const response = await completeRoutine(routine.id);
      const updatedRoutine = response?.routine;
      if (updatedRoutine?.id) {
        setRoutines((prev) => prev.map((r) => (r.id === updatedRoutine.id ? updatedRoutine : r)));
      }

      // If user is on History tab for this routine, refresh list quickly
      const shouldUpdateHistory = activeTab === 'history' && (
        historyRoutineId === 'all' || String(historyRoutineId) === String(routine.id)
      );

      if (shouldUpdateHistory) {
        const history = response?.history;
        if (history?.id) {
          setHistoryItems((prev) => [history, ...(Array.isArray(prev) ? prev : [])]);
        }
      }
    } catch (e) {
      setError(e?.message || 'Failed to complete routine.');
    } finally {
      setCompletingId(null);
    }
  };

  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, currentPage: newPage }));
  };

  const filteredHistoryItems = React.useMemo(() => {
    const items = Array.isArray(historyItems) ? historyItems : [];

    if (historyRange === 'all') return items;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const dueDateFor = (item) => parseDateOnlyLocal(item?.due_date);

    if (historyRange === 'yesterday') {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const yTime = y.getTime();
      return items.filter((item) => {
        const d = dueDateFor(item);
        return d && d.getTime() === yTime;
      });
    }

    const start = new Date(today);
    if (historyRange === 'last_month') {
      start.setDate(start.getDate() - 30);
    } else {
      // last_week (default)
      start.setDate(start.getDate() - 7);
    }

    const startTime = start.getTime();
    const endTime = today.getTime();
    return items.filter((item) => {
      const d = dueDateFor(item);
      if (!d) return false;
      const t = d.getTime();
      return t >= startTime && t <= endTime;
    });
  }, [historyItems, historyRange]);

  if (loading && pagination.currentPage === 1) {
    return (
      <div className="flex justify-center items-center h-64">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="text-blue-500 text-4xl"
        >
          <FiLoader />
        </motion.div>
      </div>
    );
  }

  if (error) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center py-12"
      >
        <div className="inline-flex items-center px-4 py-2 bg-red-100 text-red-700 rounded-lg mb-4">
          <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
          {error}
        </div>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Retry
        </motion.button>
      </motion.div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div className="flex flex-col gap-3">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center">
          <FaCalendarAlt className="w-6 h-6 mr-2 text-blue-500" />
          My Routines
          <span className="ml-2 text-sm font-normal text-gray-500">({pagination.count})</span>
          </h2>

          <div className="inline-flex items-center gap-1 bg-gray-100 rounded-lg p-1 w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('routines')}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors ${activeTab === 'routines' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
            >
              Routines
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors inline-flex items-center gap-2 ${activeTab === 'history' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
            >
              <FaHistory className="text-gray-500" />
              History
            </button>
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            setEditingRoutine(null);
            setShowRoutineForm(true);
          }}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center shadow-sm transition-colors"
        >
          <FaPlus className="w-4 h-4 mr-2" />
          Add Routine
        </motion.button>
      </div>

      {activeTab === 'history' ? (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Routine History</h3>
              <p className="text-sm text-gray-500">See when a routine was completed.</p>
            </div>

            <div className="w-full sm:w-auto flex flex-col sm:flex-row gap-3">
              <div className="w-full sm:w-72">
                <label className="block text-xs font-medium text-gray-600 mb-1">Routine</label>
                <select
                  value={historyRoutineId || ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'all') {
                      setHistoryRoutineId('all');
                    } else {
                      setHistoryRoutineId(v ? Number(v) : null);
                    }
                  }}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">All routines</option>
                  <option value="" disabled>Select a routine</option>
                  {routines.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>

              <div className="w-full sm:w-56">
                <label className="block text-xs font-medium text-gray-600 mb-1">Filter</label>
                <select
                  value={historyRange}
                  onChange={(e) => setHistoryRange(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">All</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="last_week">Last week</option>
                  <option value="last_month">Last month</option>
                </select>
              </div>
            </div>
          </div>

          {historyError && (
            <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              {historyError}
            </div>
          )}

          {historyLoading ? (
            <div className="flex justify-center items-center py-10 text-blue-500">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                className="text-3xl"
              >
                <FiLoader />
              </motion.div>
            </div>
          ) : historyItems.length === 0 ? (
            <div className="text-sm text-gray-500 py-8 text-center">
              {historyRoutineId === 'all' ? 'No history yet.' : 'No history yet for this routine.'}
            </div>
          ) : filteredHistoryItems.length === 0 ? (
            <div className="text-sm text-gray-500 py-8 text-center">
              No history for the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto border border-gray-100 rounded-lg">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Routine</th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Due Date</th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Status</th>
                    <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Completed At</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {filteredHistoryItems.map((item) => {
                    const due = parseDateOnlyLocal(item.due_date);
                    const completedAt = item.completed_at ? new Date(item.completed_at) : null;
                    const statusText = (item.status || '').toString();
                    return (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-800 max-w-[18rem] truncate" title={item.routine_name || ''}>
                          {item.routine_name || '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-800 whitespace-nowrap">
                          {due
                            ? due.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
                            : '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                          {statusText ? statusText.replace(/_/g, ' ') : '—'}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">
                          {completedAt && !Number.isNaN(completedAt.getTime()) ? completedAt.toLocaleString() : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {(historyPagination.next || historyPagination.previous) && (
            <div className="flex justify-between items-center mt-4 bg-white rounded-lg border border-gray-200 shadow-sm p-4">
              <button
                type="button"
                onClick={() => handleHistoryPageChange(historyPagination.currentPage - 1)}
                disabled={!historyPagination.previous}
                className={`px-4 py-2 rounded-lg flex items-center ${!historyPagination.previous ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'} transition-colors`}
              >
                <FaChevronLeft className="mr-1" /> Previous
              </button>
              <span className="text-sm text-gray-600">Page {historyPagination.currentPage}</span>
              <button
                type="button"
                onClick={() => handleHistoryPageChange(historyPagination.currentPage + 1)}
                disabled={!historyPagination.next}
                className={`px-4 py-2 rounded-lg flex items-center ${!historyPagination.next ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'} transition-colors`}
              >
                Next <FaChevronRight className="ml-1" />
              </button>
            </div>
          )}
        </div>
      ) : routines.length === 0 ? (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-12 bg-white rounded-xl shadow-sm"
        >
          <FaCalendarAlt className="mx-auto h-12 w-12 text-gray-300" />
          <h3 className="mt-3 text-lg font-medium text-gray-900">No routines found</h3>
          <p className="mt-1 text-gray-500">Get started by creating your first routine</p>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowRoutineForm(true)}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Create Routine
          </motion.button>
        </motion.div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            {routines.map(routine => (
              <motion.div 
                key={routine.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base sm:text-lg font-semibold text-gray-900 break-words">
                        {routine.name}
                      </h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                          {formatRecurrence(routine)}
                        </span>
                        {routine.is_due_today && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            Due today
                          </span>
                        )}
                      </div>

                      {routine.description && (
                        <p className="mt-2 text-sm text-gray-600 leading-snug break-words">
                          {routine.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      {routine.is_due_today && (
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => handleCompleteRoutine(routine)}
                          disabled={completingId === routine.id || routine.is_completed_today}
                          className={`p-2 rounded-lg transition-colors ${routine.is_completed_today ? 'text-green-600 bg-green-50' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'} ${completingId === routine.id ? 'opacity-60 cursor-not-allowed' : ''}`}
                          aria-label={routine.is_completed_today ? `Routine ${routine.name} completed` : `Mark routine ${routine.name} done`}
                          title={routine.is_completed_today ? 'Completed today' : 'Mark done'}
                        >
                          {routine.is_completed_today ? <FaCheckCircle /> : <FaRegCircle />}
                        </motion.button>
                      )}
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          setEditingRoutine(routine);
                          setShowRoutineForm(true);
                        }}
                        className="p-2 text-blue-600 hover:text-blue-800 rounded-lg hover:bg-blue-50 transition-colors"
                        aria-label={`Edit routine ${routine.name}`}
                        title="Edit"
                      >
                        <FaEdit />
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => handleDeleteRoutine(routine.id)}
                        className="p-2 text-red-600 hover:text-red-800 rounded-lg hover:bg-red-50 transition-colors"
                        aria-label={`Delete routine ${routine.name}`}
                        title="Delete"
                        disabled={deletingId === routine.id}
                      >
                        {deletingId === routine.id ? (
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                        ) : (
                          <FaTrash />
                        )}
                      </motion.button>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-1 gap-1.5 text-sm text-gray-600">
                    <div className="flex items-center">
                      <FaCalendarAlt className="flex-shrink-0 mr-2 h-4 w-4 text-gray-400" />
                      {routine.recurrence === 'once' ? (
                        <span>
                          Date:{' '}
                          {parseDateOnlyLocal(routine.date)?.toLocaleDateString('en-US', {
                            weekday: 'short',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                          })}
                        </span>
                      ) : (
                        <span>
                          Next:{' '}
                          {routine.next_due_date
                            ? parseDateOnlyLocal(routine.next_due_date)?.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                            : '—'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-400">
                      Created: {new Date(routine.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Pagination controls */}
          {pagination.count > 0 && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-between items-center bg-white rounded-lg border border-gray-200 shadow-sm p-4"
            >
              <motion.button
                whileHover={{ scale: !pagination.previous ? 1 : 1.05 }}
                whileTap={{ scale: !pagination.previous ? 1 : 0.95 }}
                onClick={() => handlePageChange(pagination.currentPage - 1)}
                disabled={!pagination.previous}
                className={`px-4 py-2 rounded-lg flex items-center ${!pagination.previous ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'} transition-colors`}
              >
                <FaChevronLeft className="mr-1" /> Previous
              </motion.button>
              <span className="text-sm text-gray-600">
                Page {pagination.currentPage} of {Math.ceil(pagination.count / 20)}
              </span>
              <motion.button
                whileHover={{ scale: !pagination.next ? 1 : 1.05 }}
                whileTap={{ scale: !pagination.next ? 1 : 0.95 }}
                onClick={() => handlePageChange(pagination.currentPage + 1)}
                disabled={!pagination.next}
                className={`px-4 py-2 rounded-lg flex items-center ${!pagination.next ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'} transition-colors`}
              >
                Next <FaChevronRight className="ml-1" />
              </motion.button>
            </motion.div>
          )}
        </>
      )}

      {/* Routine Form Modal */}
      <AnimatePresence>
        {showRoutineForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
            >
              <RoutineForm
                routine={editingRoutine}
                onSubmit={editingRoutine ? 
                  (data) => handleUpdateRoutine(editingRoutine.id, data) : 
                  handleCreateRoutine
                }
                onCancel={() => {
                  setShowRoutineForm(false);
                  setEditingRoutine(null);
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default RoutineList;