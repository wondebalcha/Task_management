import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaCalendarAlt, FaInfoCircle } from 'react-icons/fa';

const RoutineForm = ({ routine, onSubmit, onCancel }) => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    recurrence: 'daily',
    days_of_week: [],
    day_of_month: '',
    yearly_month: '',
    yearly_day: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  const toDateInputValue = (dateObj) => {
    if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return '';
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const addDays = (dateObj, days) => {
    const d = new Date(dateObj);
    d.setDate(d.getDate() + days);
    return d;
  };

  const nextDateMatchingWeekdays = (startDate, allowedWeekdays, includeStart = true) => {
    if (!(startDate instanceof Date) || Number.isNaN(startDate.getTime())) return null;
    const set = new Set((allowedWeekdays || []).filter((v) => typeof v === 'number'));
    if (set.size === 0) return null;
    const base = includeStart ? startDate : addDays(startDate, 1);
    for (let i = 0; i < 14; i += 1) {
      const candidate = addDays(base, i);
      // JS: 0=Sun..6=Sat. Convert to 0=Mon..6=Sun.
      const js = candidate.getDay();
      const weekdayMon0 = (js + 6) % 7;
      if (set.has(weekdayMon0)) return candidate;
    }
    return null;
  };

  const daysInMonth = (year, monthIndex0) => new Date(year, monthIndex0 + 1, 0).getDate();

  const nextDateMatchingDayOfMonth = (startDate, dayOfMonth) => {
    if (!(startDate instanceof Date) || Number.isNaN(startDate.getTime())) return null;
    const dom = Number(dayOfMonth);
    if (!dom || dom < 1 || dom > 31) return null;

    let y = startDate.getFullYear();
    let m = startDate.getMonth();
    // Try current month first if candidate is on/after startDate
    for (let i = 0; i < 24; i += 1) {
      const dim = daysInMonth(y, m);
      if (dom <= dim) {
        const candidate = new Date(y, m, dom);
        if (candidate.getTime() >= startDate.getTime()) return candidate;
      }
      m += 1;
      if (m > 11) { m = 0; y += 1; }
    }
    return null;
  };

  const nextDateMatchingMonthDay = (startDate, month1, day) => {
    if (!(startDate instanceof Date) || Number.isNaN(startDate.getTime())) return null;
    const m1 = Number(month1);
    const d = Number(day);
    if (!m1 || m1 < 1 || m1 > 12) return null;
    if (!d || d < 1 || d > 31) return null;

    const y = startDate.getFullYear();
    // Try this year then next year
    for (let yr = y; yr <= y + 1; yr += 1) {
      const candidate = new Date(yr, m1 - 1, d);
      // invalid dates roll over; validate by re-checking
      if (candidate.getMonth() !== (m1 - 1) || candidate.getDate() !== d) {
        continue;
      }
      if (candidate.getTime() >= startDate.getTime()) return candidate;
    }
    return null;
  };

  useEffect(() => {
    if (routine) {
      setFormData({
        name: routine.name,
        description: routine.description,
        date: routine.date,
        recurrence: routine.recurrence || 'once',
        days_of_week: Array.isArray(routine.days_of_week) ? routine.days_of_week : [],
        day_of_month: routine.day_of_month ?? '',
        yearly_month: routine.yearly_month ?? '',
        yearly_day: routine.yearly_day ?? ''
      });
    }
  }, [routine]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (formData.recurrence === 'once' && !formData.date) newErrors.date = 'Date is required';

    if (formData.recurrence === 'weekly' && (!Array.isArray(formData.days_of_week) || formData.days_of_week.length === 0)) {
      newErrors.days_of_week = 'Select at least one weekday';
    }

    if (formData.recurrence === 'monthly') {
      const dom = Number(formData.day_of_month);
      if (!dom || dom < 1 || dom > 31) newErrors.day_of_month = 'Enter a day 1-31';
    }

    if (formData.recurrence === 'yearly') {
      const month = Number(formData.yearly_month);
      const day = Number(formData.yearly_day);
      if (!month || month < 1 || month > 12) newErrors.yearly_month = 'Select month';
      if (!day || day < 1 || day > 31) newErrors.yearly_day = 'Enter a day 1-31';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let anchorDateStr = formData.date;
      if (formData.recurrence !== 'once') {
        let anchor = null;

        if (formData.recurrence === 'daily') {
          const days = Array.isArray(formData.days_of_week) ? formData.days_of_week : [];
          anchor = days.length > 0 ? nextDateMatchingWeekdays(today, days, true) : today;
        } else if (formData.recurrence === 'weekly') {
          anchor = nextDateMatchingWeekdays(today, formData.days_of_week, true);
        } else if (formData.recurrence === 'monthly') {
          anchor = nextDateMatchingDayOfMonth(today, formData.day_of_month);
        } else if (formData.recurrence === 'yearly') {
          anchor = nextDateMatchingMonthDay(today, formData.yearly_month, formData.yearly_day);
        }

        if (!anchor) {
          setErrors(prev => ({ ...prev, date: 'Unable to compute routine date from selected type. Please check your inputs.' }));
          return;
        }
        anchorDateStr = toDateInputValue(anchor);
      }

      const payload = {
        name: formData.name,
        description: formData.description,
        date: anchorDateStr,
        recurrence: formData.recurrence,
      };

      if (formData.recurrence === 'daily' || formData.recurrence === 'weekly') {
        payload.days_of_week = Array.isArray(formData.days_of_week) ? formData.days_of_week : [];
      }
      if (formData.recurrence === 'monthly') {
        payload.day_of_month = Number(formData.day_of_month);
      }
      if (formData.recurrence === 'yearly') {
        payload.yearly_month = Number(formData.yearly_month);
        payload.yearly_day = Number(formData.yearly_day);
      }

      await onSubmit(payload);
    } finally {
      setIsSubmitting(false);
    }
  };

  const weekdays = [
    { label: 'Mon', value: 0 },
    { label: 'Tue', value: 1 },
    { label: 'Wed', value: 2 },
    { label: 'Thu', value: 3 },
    { label: 'Fri', value: 4 },
    { label: 'Sat', value: 5 },
    { label: 'Sun', value: 6 },
  ];

  const toggleWeekday = (weekdayValue) => {
    setFormData(prev => {
      const current = Array.isArray(prev.days_of_week) ? prev.days_of_week : [];
      const exists = current.includes(weekdayValue);
      const next = exists ? current.filter(v => v !== weekdayValue) : [...current, weekdayValue];
      return { ...prev, days_of_week: next };
    });

    if (errors.days_of_week) {
      setErrors(prev => ({ ...prev, days_of_week: '' }));
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="bg-white rounded-xl shadow-lg overflow-hidden"
    >
      <div className="p-6 sm:p-8">
        <div className="flex justify-between items-start mb-6">
          <h3 className="text-2xl font-bold text-gray-800">
            {routine ? 'Edit Routine' : 'Create New Routine'}
          </h3>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
              Name <span className="text-red-500 ml-1">*</span>
              {errors.name && (
                <span className="ml-2 text-xs text-red-500 flex items-center">
                  <FaInfoCircle className="mr-1" /> {errors.name}
                </span>
              )}
            </label>
            <input
              type="text"
              name="name"
              id="name"
              value={formData.name}
              onChange={handleChange}
              className={`mt-1 block w-full rounded-lg border ${errors.name ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'} shadow-sm py-2 px-3 sm:text-sm transition-colors`}
            />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              name="description"
              id="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              className="mt-1 block w-full rounded-lg border border-gray-300 shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm transition-colors"
              placeholder="What's this routine about?"
            />
          </div>

          <div>
            <label htmlFor="recurrence" className="block text-sm font-medium text-gray-700 mb-1">
              Routine Type
            </label>
            <select
              id="recurrence"
              name="recurrence"
              value={formData.recurrence}
              onChange={(e) => {
                const value = e.target.value;
                setFormData(prev => {
                  const next = {
                    ...prev,
                    recurrence: value,
                    // reset dependent fields for clarity
                    days_of_week: value === 'daily' || value === 'weekly' ? prev.days_of_week : [],
                    day_of_month: value === 'monthly' ? prev.day_of_month : '',
                    yearly_month: value === 'yearly' ? prev.yearly_month : '',
                    yearly_day: value === 'yearly' ? prev.yearly_day : '',
                  };
                  return next;
                });
                setErrors(prev => ({ ...prev, days_of_week: '', day_of_month: '', yearly_month: '', yearly_day: '' }));
              }}
              className="mt-1 block w-full rounded-lg border border-gray-300 shadow-sm py-2 px-3 focus:ring-blue-500 focus:border-blue-500 sm:text-sm transition-colors"
            >
              <option value="once">Once (single date)</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>

          {formData.recurrence === 'once' && (
            <div>
              <label htmlFor="date" className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
                Date <span className="text-red-500 ml-1">*</span>
                {errors.date && (
                  <span className="ml-2 text-xs text-red-500 flex items-center">
                    <FaInfoCircle className="mr-1" /> {errors.date}
                  </span>
                )}
              </label>
              <div className="relative">
                <input
                  type="date"
                  name="date"
                  id="date"
                  value={formData.date}
                  onChange={handleChange}
                  className={`mt-1 block w-full rounded-lg border ${errors.date ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'} shadow-sm py-2 px-3 sm:text-sm transition-colors`}
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                  <FaCalendarAlt className="text-gray-400" />
                </div>
              </div>
            </div>
          )}

          {(formData.recurrence === 'daily' || formData.recurrence === 'weekly') && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Days
                </label>
                {errors.days_of_week && (
                  <span className="text-xs text-red-500 flex items-center">
                    <FaInfoCircle className="mr-1" /> {errors.days_of_week}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {weekdays.map((d) => {
                  const active = Array.isArray(formData.days_of_week) && formData.days_of_week.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => toggleWeekday(d.value)}
                      className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                        active
                          ? 'bg-blue-50 border-blue-500 text-blue-700'
                          : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
              {formData.recurrence === 'daily' && (
                <p className="mt-2 text-xs text-gray-500">Leave unselected to run every day.</p>
              )}
              {formData.recurrence === 'weekly' && (
                <p className="mt-2 text-xs text-gray-500">Select at least one day (e.g. Monday for “Monday to next Monday”).</p>
              )}
            </div>
          )}

          {formData.recurrence === 'monthly' && (
            <div>
              <label htmlFor="day_of_month" className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
                Day of Month
                {errors.day_of_month && (
                  <span className="ml-2 text-xs text-red-500 flex items-center">
                    <FaInfoCircle className="mr-1" /> {errors.day_of_month}
                  </span>
                )}
              </label>
              <input
                id="day_of_month"
                name="day_of_month"
                type="number"
                min="1"
                max="31"
                value={formData.day_of_month}
                onChange={handleChange}
                className={`mt-1 block w-full rounded-lg border ${errors.day_of_month ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'} shadow-sm py-2 px-3 sm:text-sm transition-colors`}
                placeholder="e.g. 1"
              />
              <p className="mt-2 text-xs text-gray-500">Example: 1 means every month on the 1st.</p>
            </div>
          )}

          {formData.recurrence === 'yearly' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="yearly_month" className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
                  Month
                  {errors.yearly_month && (
                    <span className="ml-2 text-xs text-red-500 flex items-center">
                      <FaInfoCircle className="mr-1" /> {errors.yearly_month}
                    </span>
                  )}
                </label>
                <select
                  id="yearly_month"
                  name="yearly_month"
                  value={formData.yearly_month}
                  onChange={handleChange}
                  className={`mt-1 block w-full rounded-lg border ${errors.yearly_month ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'} shadow-sm py-2 px-3 sm:text-sm transition-colors`}
                >
                  <option value="">Select month</option>
                  {Array.from({ length: 12 }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>{i + 1}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="yearly_day" className="block text-sm font-medium text-gray-700 mb-1 flex items-center">
                  Day
                  {errors.yearly_day && (
                    <span className="ml-2 text-xs text-red-500 flex items-center">
                      <FaInfoCircle className="mr-1" /> {errors.yearly_day}
                    </span>
                  )}
                </label>
                <input
                  id="yearly_day"
                  name="yearly_day"
                  type="number"
                  min="1"
                  max="31"
                  value={formData.yearly_day}
                  onChange={handleChange}
                  className={`mt-1 block w-full rounded-lg border ${errors.yearly_day ? 'border-red-300 focus:ring-red-500 focus:border-red-500' : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'} shadow-sm py-2 px-3 sm:text-sm transition-colors`}
                  placeholder="e.g. 25"
                />
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-gray-500">Use for birthdays, holidays, ceremonies, and yearly events.</p>
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4">
            <motion.button
              type="button"
              onClick={onCancel}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="px-5 py-2.5 border border-gray-300 rounded-lg text-gray-700 bg-white hover:bg-gray-50 font-medium transition-colors"
            >
              Cancel
            </motion.button>
            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={isSubmitting}
              className={`px-5 py-2.5 rounded-lg text-white font-medium flex items-center ${isSubmitting ? 'bg-blue-400' : 'bg-blue-600 hover:bg-blue-700'} transition-colors`}
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </>
              ) : (
                <>
                  {routine ? 'Update Routine' : 'Create Routine'}
                </>
              )}
            </motion.button>
          </div>
        </form>
      </div>
    </motion.div>
  );
};

export default RoutineForm;