import { useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { BarChart3 } from 'lucide-react';
import { FRAUD_RULES_CATALOG } from '../../services/fraudDetection';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

export default function CustomerAnalytics({
  transactions = [],
  ruleCounts = {},
  merchantDistribution = [],
}) {
  // 1. Transaction Amount Over Time (chronological)
  const timeSeriesData = useMemo(() => {
    const chrono = [...transactions].sort((a, b) =>
      String(a.transaction_timestamp).localeCompare(String(b.transaction_timestamp))
    );
    return {
      labels: chrono.map((t) => String(t.transaction_timestamp || '').slice(0, 10)),
      datasets: [
        {
          label: 'Transaction Amount (₹)',
          data: chrono.map((t) => Number(t.transaction_amount || 0)),
          borderColor: '#142B45',
          backgroundColor: 'rgba(20, 43, 69, 0.08)',
          fill: true,
          tension: 0.25,
          pointRadius: chrono.map((t) => (t.is_flagged ? 6 : 3.5)),
          pointBackgroundColor: chrono.map((t) => (t.is_flagged ? '#B42318' : '#142B45')),
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5,
        },
      ],
    };
  }, [transactions]);

  // 2. Normal vs Flagged Transactions
  const normalVsFlaggedData = useMemo(() => {
    const flagged = transactions.filter((t) => t.is_flagged).length;
    const normal = transactions.length - flagged;
    return {
      flagged,
      normal,
      chart: {
        labels: ['Normal Transactions', 'Flagged Transactions'],
        datasets: [
          {
            data: [normal, flagged],
            backgroundColor: ['#15803D', '#B42318'],
            borderColor: ['#ffffff', '#ffffff'],
            borderWidth: 2,
          },
        ],
      },
    };
  }, [transactions]);

  // 3. Anomaly Type Distribution (across the 6 deterministic rules)
  const anomalyDistData = useMemo(() => {
    const labels = FRAUD_RULES_CATALOG.map((r) => r.label.replace(' (> ₹50,000)', '').replace(' (< 5 min)', ''));
    const values = FRAUD_RULES_CATALOG.map((r) => ruleCounts[r.code] || 0);
    const totalHits = values.reduce((a, b) => a + b, 0);
    return {
      totalHits,
      chart: {
        labels,
        datasets: [
          {
            label: 'Triggered Count',
            data: values,
            backgroundColor: values.map((v) => (v > 0 ? '#B42318' : '#E2E8F0')),
            borderRadius: 5,
          },
        ],
      },
    };
  }, [ruleCounts]);

  // 4. Merchant Transaction Distribution (top 6 by volume)
  const merchantChartData = useMemo(() => {
    const top = merchantDistribution.slice(0, 6);
    return {
      count: top.length,
      chart: {
        labels: top.map((m) =>
          m.merchant_name.length > 20 ? `${m.merchant_name.slice(0, 18)}…` : m.merchant_name
        ),
        datasets: [
          {
            label: 'Volume (₹)',
            data: top.map((m) => m.total_amount),
            backgroundColor: top.map((m) => (m.flagged_count > 0 ? '#B42318' : '#142B45')),
            borderRadius: 5,
          },
        ],
      },
    };
  }, [merchantDistribution]);

  const commonTooltip = {
    backgroundColor: '#142B45',
    titleFont: { family: 'Inter', size: 12 },
    bodyFont: { family: 'JetBrains Mono', size: 11 },
    padding: 10,
  };

  return (
    <section className="ci-card" id="section-analytics">
      <div className="ci-section-header">
        <div>
          <h2 className="ci-section-title">
            <BarChart3 size={17} color="#142B45" />
            Customer Transaction Analytics
          </h2>
          <p className="ci-section-subtitle">
            Visual breakdown computed strictly from this customer&apos;s local synthetic dataset
            records. Red markers indicate flagged transactions or merchants with flagged activity.
          </p>
        </div>
      </div>

      <div className="ci-section-body">
        {transactions.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
            No transaction data available for analytics charts.
          </div>
        ) : (
          <div className="ci-analytics-grid">
            {/* Chart 1: Transaction Amount Over Time */}
            <div className="ci-chart-box">
              <div className="ci-chart-title">Transaction Amount Over Time (INR)</div>
              <div className="ci-chart-canvas">
                <Line
                  data={timeSeriesData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        ...commonTooltip,
                        callbacks: {
                          label: (ctx) =>
                            `₹${Number(ctx.parsed.y || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
                        },
                      },
                    },
                    scales: {
                      x: {
                        ticks: { font: { size: 10 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 6 },
                        grid: { display: false },
                      },
                      y: {
                        ticks: {
                          font: { size: 10 },
                          callback: (v) => `₹${Number(v).toLocaleString('en-IN')}`,
                        },
                        grid: { color: '#f1f5f9' },
                      },
                    },
                  }}
                />
              </div>
            </div>

            {/* Chart 2: Normal vs Flagged Transactions */}
            <div className="ci-chart-box">
              <div className="ci-chart-title">
                Normal vs. Flagged Transactions ({normalVsFlaggedData.normal} Normal ·{' '}
                {normalVsFlaggedData.flagged} Flagged)
              </div>
              <div className="ci-chart-canvas">
                <Doughnut
                  data={normalVsFlaggedData.chart}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '62%',
                    plugins: {
                      legend: {
                        position: 'bottom',
                        labels: { boxWidth: 12, font: { size: 11 } },
                      },
                      tooltip: commonTooltip,
                    },
                  }}
                />
              </div>
            </div>

            {/* Chart 3: Anomaly Type Distribution */}
            <div className="ci-chart-box">
              <div className="ci-chart-title">
                Anomaly Type Distribution ({anomalyDistData.totalHits} Total Rule Hits)
              </div>
              <div className="ci-chart-canvas">
                <Bar
                  data={anomalyDistData.chart}
                  options={{
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                      tooltip: commonTooltip,
                    },
                    scales: {
                      x: {
                        beginAtZero: true,
                        ticks: { stepSize: 1, precision: 0, font: { size: 10 } },
                        grid: { color: '#f1f5f9' },
                      },
                      y: {
                        ticks: { font: { size: 10.5 } },
                        grid: { display: false },
                      },
                    },
                  }}
                />
              </div>
            </div>

            {/* Chart 4: Merchant Transaction Distribution */}
            <div className="ci-chart-box">
              <div className="ci-chart-title">
                Merchant Transaction Volume (Top {merchantChartData.count})
              </div>
              <div className="ci-chart-canvas">
                <Bar
                  data={merchantChartData.chart}
                  options={{
                    indexAxis: 'y',
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                      legend: { display: false },
                      tooltip: {
                        ...commonTooltip,
                        callbacks: {
                          label: (ctx) =>
                            `₹${Number(ctx.parsed.x || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`,
                        },
                      },
                    },
                    scales: {
                      x: {
                        beginAtZero: true,
                        ticks: {
                          font: { size: 10 },
                          callback: (v) => `₹${Number(v).toLocaleString('en-IN')}`,
                        },
                        grid: { color: '#f1f5f9' },
                      },
                      y: {
                        ticks: { font: { size: 10.5 } },
                        grid: { display: false },
                      },
                    },
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
