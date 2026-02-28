import React, { useState, useEffect } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import { getTaskSummary } from '../services/auth';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

const ReportChart = () => {
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [chartType, setChartType] = useState('bar');
  const [timeRange, setTimeRange] = useState('week');

  useEffect(() => {
    const fetchSummaryData = async () => {
      try {
        const data = await getTaskSummary();
        setSummaryData(data);
      } catch (error) {
        console.error('Error fetching summary data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchSummaryData();
  }, [timeRange]);

  if (loading) return <div className="loading-spinner">Loading report data...</div>;
  if (!summaryData || summaryData.length === 0) {
    return <div className="no-data">No report data available</div>;
  }

  const chartData = {
    labels: summaryData.map(item => item.user__username),
    datasets: [
      {
        label: 'Total Tasks',
        data: summaryData.map(item => item.total),
        backgroundColor: 'rgba(54, 162, 235, 0.6)',
        borderColor: 'rgba(54, 162, 235, 1)',
        borderWidth: 1,
      },
      {
        label: 'Completed',
        data: summaryData.map(item => item.completed),
        backgroundColor: 'rgba(75, 192, 192, 0.6)',
        borderColor: 'rgba(75, 192, 192, 1)',
        borderWidth: 1,
      },
      {
        label: 'Missed',
        data: summaryData.map(item => item.missed),
        backgroundColor: 'rgba(255, 99, 132, 0.6)',
        borderColor: 'rgba(255, 99, 132, 1)',
        borderWidth: 1,
      },
    ],
  };

  const pieData = {
    labels: ['Completed', 'Missed', 'In Progress'],
    datasets: [{
      data: [
        summaryData.reduce((sum, item) => sum + item.completed, 0),
        summaryData.reduce((sum, item) => sum + item.missed, 0),
        summaryData.reduce((sum, item) => sum + (item.total - item.completed - item.missed), 0),
      ],
      backgroundColor: [
        'rgba(75, 192, 192, 0.6)',
        'rgba(255, 99, 132, 0.6)',
        'rgba(255, 206, 86, 0.6)',
      ],
      borderColor: [
        'rgba(75, 192, 192, 1)',
        'rgba(255, 99, 132, 1)',
        'rgba(255, 206, 86, 1)',
      ],
      borderWidth: 1,
    }],
  };

  const options = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      tooltip: {
        callbacks: {
          label: function(context) {
            let label = context.dataset.label || '';
            if (label) {
              label += ': ';
            }
            label += context.raw;
            return label;
          }
        }
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          stepSize: 1
        }
      },
    },
  };

  return (
    <div className="report-chart-container">
      <div className="report-controls">
        <div className="time-range-selector">
          <button
            className={timeRange === 'week' ? 'active' : ''}
            onClick={() => setTimeRange('week')}
          >
            This Week
          </button>
          <button
            className={timeRange === 'month' ? 'active' : ''}
            onClick={() => setTimeRange('month')}
          >
            This Month
          </button>
        </div>
        <div className="chart-type-selector">
          <button
            className={chartType === 'bar' ? 'active' : ''}
            onClick={() => setChartType('bar')}
          >
            Bar Chart
          </button>
          <button
            className={chartType === 'pie' ? 'active' : ''}
            onClick={() => setChartType('pie')}
          >
            Pie Chart
          </button>
        </div>
      </div>

      <div className="chart-wrapper">
        {chartType === 'bar' ? (
          <Bar data={chartData} options={options} />
        ) : (
          <Pie data={pieData} options={options} />
        )}
      </div>

      <div className="report-summary">
        <h4>Team Performance Summary</h4>
        <table>
          <thead>
            <tr>
              <th>Member</th>
              <th>Total Tasks</th>
              <th>Completed</th>
              <th>Missed</th>
              <th>Completion Rate</th>
            </tr>
          </thead>
          <tbody>
            {summaryData.map((item, index) => (
              <tr key={index}>
                <td>{item.user__username}</td>
                <td>{item.total}</td>
                <td>{item.completed}</td>
                <td>{item.missed}</td>
                <td>
                  {item.total > 0 
                    ? `${Math.round((item.completed / item.total) * 100)}%` 
                    : 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ReportChart;