import { useMemo } from 'react';
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { hexToRgba } from '../utils/gauge';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

export function LineChart({ data = [], color = '#7fdfff', height = 220, metricLabel = 'Value', xAxisLabel = 'Time' }) {
  if (!data || data.length === 0) return <div className="chart-empty">No data</div>;

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 700,
      easing: 'easeOutQuart',
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        enabled: true,
        backgroundColor: 'rgba(5, 15, 29, 0.84)',
        borderColor: 'rgba(141, 221, 255, 0.18)',
        borderWidth: 1,
        titleColor: '#f4fbff',
        bodyColor: '#d7f3ff',
        padding: 10,
      },
    },
    scales: {
      x: {
        display: true,
        title: {
          display: true,
          text: xAxisLabel,
          color: '#b9d4f8',
          font: { size: 11, weight: 700 },
          padding: 8,
        },
        ticks: {
          color: '#8db4e7',
          maxTicksLimit: 6,
        },
        grid: {
          color: 'rgba(124, 181, 255, 0.08)',
        },
      },
      y: {
        display: true,
        title: {
          display: true,
          text: metricLabel,
          color: '#b9d4f8',
          font: { size: 11, weight: 700 },
          padding: 8,
        },
        ticks: {
          color: '#8db4e7',
        },
        grid: {
          color: 'rgba(124, 181, 255, 0.08)',
        },
      },
    },
    elements: {
      point: {
        radius: 0,
        hoverRadius: 0,
      },
      line: {
        tension: 0.35,
        borderWidth: 2,
      },
    },
  }), [metricLabel, xAxisLabel]);

  const chartData = useMemo(() => ({
    labels: Array.from({ length: data.length }, (_, index) => `${index + 1}`),
    datasets: [
      {
        data,
        borderColor: color,
        backgroundColor: (context) => {
          const { chart } = context;
          const { ctx, chartArea } = chart;
          if (!chartArea) {
            return hexToRgba(color, 0.08);
          }
          const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
          gradient.addColorStop(0, hexToRgba(color, 0.34));
          gradient.addColorStop(1, hexToRgba(color, 0));
          return gradient;
        },
        fill: true,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 0,
        tension: 0.35,
      },
    ],
  }), [data, color]);

  return (
    <div className="chart-shell" style={{ height }}>
      <Line data={chartData} options={options} />
    </div>
  );
}
