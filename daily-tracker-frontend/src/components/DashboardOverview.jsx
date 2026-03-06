import React, { useEffect, useMemo, useState } from 'react';
import { Line } from 'react-chartjs-2';
import { Chart, registerables } from 'chart.js';
import { getTaskReport, getRoutineReport } from '../services/auth';

Chart.register(...registerables);

const coerceSeries = (raw) => {
  const list = Array.isArray(raw) ? raw : [];
  const labels = list.map((x) => String(x.date));
  const values = list.map((x) => Number(x.count || 0));
  return { labels, values };
};

const DashboardOverview = () => {
  const [taskSeries, setTaskSeries] = useState({ labels: [], values: [] });
  const [routineSeries, setRoutineSeries] = useState({ labels: [], values: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        const [taskReport, routineReport] = await Promise.all([
          getTaskReport(),
          getRoutineReport(),
        ]);

        setTaskSeries(coerceSeries(taskReport));
        setRoutineSeries(coerceSeries(routineReport));
      } catch (e) {
        console.error('Failed loading dashboard analytics:', e);
        setTaskSeries({ labels: [], values: [] });
        setRoutineSeries({ labels: [], values: [] });
      } finally {
        setLoading(false);
      }
    };

    run();
  }, []);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 },
        },
      },
    }),
    []
  );

  const taskChartData = useMemo(
    () => ({
      labels: taskSeries.labels,
      datasets: [
        {
          label: 'Tasks',
          data: taskSeries.values,
          borderColor: 'rgba(37, 99, 235, 1)',
          backgroundColor: 'rgba(37, 99, 235, 0.15)',
          tension: 0.35,
          fill: true,
        },
      ],
    }),
    [taskSeries]
  );

  const routineChartData = useMemo(
    () => ({
      labels: routineSeries.labels,
      datasets: [
        {
          label: 'Routines',
          data: routineSeries.values,
          borderColor: 'rgba(16, 185, 129, 1)',
          backgroundColor: 'rgba(16, 185, 129, 0.15)',
          tension: 0.35,
          fill: true,
        },
      ],
    }),
    [routineSeries]
  );

  if (loading) {
    return <div className="p-6">Loading dashboard analytics...</div>;
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">Task Analysis</h3>
        {taskSeries.labels.length === 0 ? (
          <div className="text-sm text-gray-500 mt-2">No task data available yet.</div>
        ) : (
          <div className="mt-3 bg-white border border-gray-200 rounded-lg p-4">
            <Line data={taskChartData} options={chartOptions} />
          </div>
        )}
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900">Routine Analysis</h3>
        {routineSeries.labels.length === 0 ? (
          <div className="text-sm text-gray-500 mt-2">No routine data available yet.</div>
        ) : (
          <div className="mt-3 bg-white border border-gray-200 rounded-lg p-4">
            <Line data={routineChartData} options={chartOptions} />
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardOverview;
