import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  getRoutines, 
  createRoutine, 
  updateRoutine, 
  deleteRoutine 
} from '../services/auth';
import RoutineForm from './RoutineForm';
import { FaPlus, FaCalendarAlt, FaEdit, FaTrash, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { FiLoader } from 'react-icons/fi';

const RoutineList = () => {
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingRoutine, setEditingRoutine] = useState(null);
  const [error, setError] = useState(null);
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
        
        setRoutines(response.results);
        setPagination({
          count: response.count,
          next: response.next,
          previous: response.previous,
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

  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, currentPage: newPage }));
  };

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
        <h2 className="text-2xl font-bold text-gray-800 flex items-center">
          <FaCalendarAlt className="w-6 h-6 mr-2 text-blue-500" />
          My Routines <span className="ml-2 text-sm font-normal text-gray-500">(Total: {pagination.count})</span>
        </h2>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => {
            setEditingRoutine(null);
            setShowRoutineForm(true);
          }}
          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-500 text-white rounded-lg hover:from-blue-700 hover:to-blue-600 flex items-center shadow-md transition-all"
        >
          <FaPlus className="w-4 h-4 mr-2" />
          Add Routine
        </motion.button>
      </div>

      {routines.length === 0 ? (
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
          <div className="space-y-4 mb-6">
            {routines.map(routine => (
              <motion.div 
                key={routine.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow"
              >
                <div className="p-5 sm:p-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-800">{routine.name}</h3>
                      {routine.description && (
                        <p className="mt-1 text-gray-600">{routine.description}</p>
                      )}
                    </div>
                    <div className="flex space-x-2">
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => {
                          setEditingRoutine(routine);
                          setShowRoutineForm(true);
                        }}
                        className="p-2 text-blue-600 hover:text-blue-800 rounded-full hover:bg-blue-50 transition-colors"
                        title="Edit"
                      >
                        <FaEdit />
                      </motion.button>
                      <motion.button
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.9 }}
                        onClick={() => handleDeleteRoutine(routine.id)}
                        className="p-2 text-red-600 hover:text-red-800 rounded-full hover:bg-red-50 transition-colors"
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
                  <div className="mt-4 flex items-center text-sm text-gray-500">
                    <FaCalendarAlt className="flex-shrink-0 mr-2 h-4 w-4 text-gray-400" />
                    {new Date(routine.date).toLocaleDateString('en-US', { 
                      weekday: 'short', 
                      year: 'numeric', 
                      month: 'short', 
                      day: 'numeric' 
                    })}
                    <span className="ml-4 text-xs text-gray-400">
                      Created: {new Date(routine.created_at).toLocaleString()}
                    </span>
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
              className="flex justify-between items-center bg-white rounded-lg shadow-sm p-4"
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
                Page {pagination.currentPage} of {Math.ceil(pagination.count / 10)}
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