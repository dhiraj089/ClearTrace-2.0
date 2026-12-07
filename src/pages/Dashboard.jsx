import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  AlertTriangle,
  ShieldAlert,
  ArrowLeftRight,
  IndianRupee,
  Search,
  ArrowRight,
  Network,
  Eye,
  ExternalLink,
  CheckCircle2,
  UserSearch,
  ChevronRight,
} from 'lucide-react';
import { getDashboardOverview } from '../services/investigationService';
import useViewport from '../hooks/useViewport';
import {
  PageHeader,
  StatCard,
  SectionCard,
  RiskBadge,
  TxnStatusBadge,
  EmptyState,
  LoadingState,
} from '../components/ui';
import DetailsDrawer from '../components/ui/DetailsDrawer';
import MobileTransactionCard from '../components/ui/MobileTransactionCard';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

const formatCurrency = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val || 0);

const formatCurrencyExact = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val || 0);

export default function Dashboard() {
  const navigate = useNavigate();
  const { isMobile } = useViewport();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [overview, setOverview] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [selectedTxn, setSelectedTxn] = useState(null);

  useEffect(() => {
    let active = true;
    getDashboardOverview()
      .then((data) => {
        if (active) {
          setOverview(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to load dashboard overview:', err);
        if (active) {
          setError(err.message || 'Unable to load local synthetic dataset.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredTransactions = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.all_enriched_transactions.filter((t) => {
      if (riskFilter === 'FLAGGED' && !t.is_flagged) return false;
      if (riskFilter === 'CRITICAL' && t.severity !== 'CRITICAL') return false;
      if (riskFilter === 'HIGH' && t.severity !== 'HIGH') return false;
      if (riskFilter === 'CLEAN' && t.is_flagged) return false;

      if (!q) return true;
      const hay = `${t.transaction_uuid} ${t.customer_uuid} ${t.customer_name} ${t.customer_upi} ${t.merchant_name} ${t.transaction_location}`.toLowerCase();
      return hay.includes(q);
    });
  }, [overview, searchQuery, riskFilter]);

  // Real daily transaction trend derived directly from local dataset
  const trendSeries = useMemo(() => {
    if (!overview?.all_enriched_transactions) return { labels: [], total: [], flagged: [] };
    const byDate = new Map();
    for (const t of overview.all_enriched_transactions) {
      const day = String(t.transaction_timestamp || '').slice(0, 10);
      if (!day) continue;
      if (!byDate.has(day)) byDate.set(day, { total: 0, flagged: 0 });
      const bucket = byDate.get(day);
      bucket.total += 1;
      if (t.is_flagged) bucket.flagged += 1;
    }
    const sortedDates = Array.from(byDate.keys()).sort();
    return {
      labels: sortedDates.map((d) => d.slice(5)),
      total: sortedDates.map((d) => byDate.get(d).total),
      flagged: sortedDates.map((d) => byDate.get(d).flagged),
    };
  }, [overview]);

  // Top suspicious activity alerts for mobile summary
  const suspiciousAlerts = useMemo(() => {
    if (!overview?.all_enriched_transactions) return [];
    return overview.all_enriched_transactions
      .filter((t) => t.is_flagged && (t.severity === 'CRITICAL' || t.severity === 'HIGH'))
      .slice(0, 4);
  }, [overview]);

  if (loading) {
    return <LoadingState message="Loading investigation dashboard..." />;
  }

  if (error || !overview) {
    return (
      <main className="ct-page-scroll">
        <div className="ct-page-container">
          <div className="ct-toast ct-toast-error">
            Failed to initialize dashboard: {error || 'Dataset unavailable.'}
          </div>
        </div>
      </main>
    );
  }

  const { kpis, anomaly_type_distribution, risk_distribution, customer_profiles } = overview;

  const anomalyKeys = Object.keys(anomaly_type_distribution);
  const anomalyLabels = anomalyKeys.map((l) =>
    l
      .split('_')
      .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
      .join(' ')
  );
  const anomalyShortLabels = anomalyKeys.map((l) => {
    const map = {
      EXCEEDS_BALANCE: 'Balance',
      HIGH_VALUE: 'High Value',
      DEVICE_MISMATCH: 'Device',
      IP_MISMATCH: 'IP Match',
      LOCATION_MISMATCH: 'Location',
      VELOCITY: 'Velocity',
      ODD_HOUR: 'Odd Hour',
      INTERNATIONAL: 'Intl',
    };
    return map[l] || l.split('_').map((w) => w[0] + w.slice(1).toLowerCase()).join(' ');
  });
  const anomalyValues = Object.values(anomaly_type_distribution);
  const anomalyColors = anomalyKeys.map((k) =>
    k === 'EXCEEDS_BALANCE' ? '#B42318' : '#142B45'
  );

  // Shared Transaction Details Drawer (right drawer on desktop, bottom sheet on mobile)
  const detailsDrawerNode = (
    <DetailsDrawer
      open={Boolean(selectedTxn)}
      onClose={() => setSelectedTxn(null)}
      title="Transaction Details"
      subtitle={selectedTxn ? `TXN ID: ${selectedTxn.transaction_uuid}` : ''}
      footer={
        selectedTxn && (
          <>
            <button
              type="button"
              className="ct-btn ct-btn-secondary"
              onClick={() => {
                const upi = selectedTxn.customer_upi;
                setSelectedTxn(null);
                navigate(`/upi-graph?focus=${encodeURIComponent(upi)}`);
              }}
            >
              <Network size={14} /> View in Network
            </button>
            <button
              type="button"
              className="ct-btn ct-btn-primary"
              onClick={() => {
                const cid = selectedTxn.customer_uuid;
                setSelectedTxn(null);
                navigate(`/customer_summary?cust_id=${cid}`);
              }}
            >
              Investigate <ExternalLink size={14} />
            </button>
          </>
        )
      }
    >
      {selectedTxn && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                {selectedTxn.customer_name}
              </div>
              <div className="ct-mono" style={{ fontSize: '12px', color: 'var(--color-text-secondary)', wordBreak: 'break-word' }}>
                {selectedTxn.customer_uuid} · {selectedTxn.customer_upi}
              </div>
            </div>
            <RiskBadge level={selectedTxn.is_flagged ? selectedTxn.severity : 'NORMAL'} />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px',
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--color-bg-subtle)',
              border: '1px solid var(--color-divider)',
            }}
          >
            <div>
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Transaction Amount</div>
              <div className="ct-tabular" style={{ fontSize: '17px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                {formatCurrencyExact(selectedTxn.transaction_amount)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Status</div>
              <div style={{ marginTop: '4px' }}>
                <TxnStatusBadge status={selectedTxn.transaction_status} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Merchant</div>
              <div style={{ fontSize: '13px', fontWeight: 600 }}>{selectedTxn.merchant_name}</div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Timestamp</div>
              <div className="ct-mono" style={{ fontSize: '12px' }}>{selectedTxn.transaction_timestamp}</div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Location</div>
              <div style={{ fontSize: '13px', fontWeight: 500 }}>{selectedTxn.transaction_location}</div>
            </div>
            <div>
              <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Channel / IP</div>
              <div className="ct-mono" style={{ fontSize: '12px', wordBreak: 'break-word' }}>
                {selectedTxn.transaction_mode} · {selectedTxn.customer_ip_address}
              </div>
            </div>
          </div>

          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-navy-primary)', marginBottom: '8px' }}>
              Triggered Anomalies ({selectedTxn.triggered_rules?.length || 0})
            </div>
            {selectedTxn.triggered_rules && selectedTxn.triggered_rules.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {selectedTxn.triggered_rules.map((r, i) => (
                  <div
                    key={i}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-critical-border)',
                      background: 'var(--color-bg-card)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <strong style={{ fontSize: '13px', color: 'var(--color-text-primary)' }}>
                        {r.type.replace(/_/g, ' ')}
                      </strong>
                      <RiskBadge level={r.severity} soft />
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>{r.detail}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-success-bg)',
                  border: '1px solid var(--color-success-border)',
                  color: 'var(--color-success-text)',
                  fontSize: '12.5px',
                }}
              >
                <CheckCircle2 size={15} />
                No deterministic anomaly rules triggered for this transaction.
              </div>
            )}
          </div>
        </>
      )}
    </DetailsDrawer>
  );

  // =========================================================================
  // MOBILE DASHBOARD COMPOSITION (< 768px)
  // =========================================================================
  if (isMobile) {
    return (
      <main className="ct-page-scroll">
        <div className="ct-page-container">
          {/* 1. Compact Page Heading */}
          <div className="ct-mobile-dash-header">
            <div>
              <h1 className="ct-mobile-dash-title">Investigation Overview</h1>
              <p className="ct-mobile-dash-sub">
                {kpis.total_customers} customers · {kpis.total_transactions} analyzed transactions
              </p>
            </div>
          </div>

          {/* 2. Search & Investigation Shortcuts */}
          <div className="ct-mobile-quick-bar">
            <div className="ct-search-field">
              <Search size={15} className="ct-search-field-icon" />
              <input
                type="search"
                className="ct-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter recent TXN, customer, UPI..."
                aria-label="Filter recent transactions"
              />
            </div>
            <div className="ct-mobile-quick-shortcuts">
              <button
                type="button"
                className="ct-mobile-shortcut-btn is-primary"
                onClick={() => navigate('/customer_summary')}
              >
                <UserSearch size={16} /> Investigate
              </button>
              <button
                type="button"
                className="ct-mobile-shortcut-btn"
                onClick={() => navigate('/upi-graph')}
              >
                <Network size={16} /> Network Graph
              </button>
            </div>
          </div>

          {/* 3. Two-Column KPI Card Grid (2x2) */}
          <section className="ct-mobile-kpi-grid" aria-label="Key investigation metrics">
            <div className="ct-mobile-kpi-card is-alert">
              <div className="ct-mobile-kpi-top">
                <span className="ct-mobile-kpi-label">Flagged Txns</span>
                <span className="ct-mobile-kpi-icon" style={{ background: 'var(--color-critical-bg)', color: 'var(--color-fraud-red)' }}>
                  <ShieldAlert size={15} />
                </span>
              </div>
              <div className="ct-mobile-kpi-val" style={{ color: 'var(--color-fraud-red)' }}>
                {kpis.flagged_transactions_count}
              </div>
              <div className="ct-mobile-kpi-meta">
                {kpis.flagged_customers_count} of {kpis.total_customers} accounts
              </div>
            </div>

            <div className="ct-mobile-kpi-card">
              <div className="ct-mobile-kpi-top">
                <span className="ct-mobile-kpi-label">Critical Accounts</span>
                <span className="ct-mobile-kpi-icon" style={{ background: 'var(--color-high-bg)', color: 'var(--color-high-text)' }}>
                  <AlertTriangle size={15} />
                </span>
              </div>
              <div className="ct-mobile-kpi-val">{kpis.critical_count}</div>
              <div className="ct-mobile-kpi-meta">+{kpis.high_count} high-risk</div>
            </div>

            <div className="ct-mobile-kpi-card">
              <div className="ct-mobile-kpi-top">
                <span className="ct-mobile-kpi-label">Total Txns</span>
                <span className="ct-mobile-kpi-icon" style={{ background: 'var(--color-info-bg)', color: 'var(--color-navy-primary)' }}>
                  <ArrowLeftRight size={15} />
                </span>
              </div>
              <div className="ct-mobile-kpi-val">{kpis.total_transactions}</div>
              <div className="ct-mobile-kpi-meta">{formatCurrency(kpis.total_volume)}</div>
            </div>

            <div className="ct-mobile-kpi-card">
              <div className="ct-mobile-kpi-top">
                <span className="ct-mobile-kpi-label">Amount at Risk</span>
                <span className="ct-mobile-kpi-icon" style={{ background: 'var(--color-bg-hover)', color: 'var(--color-navy-secondary)' }}>
                  <IndianRupee size={15} />
                </span>
              </div>
              <div className="ct-mobile-kpi-val" style={{ fontSize: '18px' }}>
                {formatCurrency(kpis.total_at_risk_amount)}
              </div>
              <div className="ct-mobile-kpi-meta">Critical &amp; High cases</div>
            </div>
          </section>

          {/* 4. Important Suspicious Activity */}
          {suspiciousAlerts.length > 0 && (
            <SectionCard
              title="Suspicious Activity"
              subtitle="Highest-severity flagged transactions requiring review"
              headerRight={
                <button
                  type="button"
                  className="ct-btn ct-btn-ghost ct-btn-sm"
                  onClick={() => navigate('/history')}
                >
                  View All <ArrowRight size={13} />
                </button>
              }
            >
              <div className="ct-mobile-alert-strip">
                {suspiciousAlerts.map((t) => (
                  <button
                    key={t.transaction_uuid}
                    type="button"
                    className="ct-mobile-alert-row"
                    onClick={() => setSelectedTxn(t)}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600, fontSize: '13.5px', color: 'var(--color-navy-primary)' }}>
                          {t.customer_name}
                        </span>
                        <RiskBadge level={t.severity} />
                      </div>
                      <div className="ct-mono" style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                        {t.transaction_uuid} · {t.merchant_name}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                      <span className="ct-tabular" style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--color-fraud-red)' }}>
                        {formatCurrency(t.transaction_amount)}
                      </span>
                      <ChevronRight size={16} style={{ color: 'var(--color-text-muted)' }} />
                    </div>
                  </button>
                ))}
              </div>
            </SectionCard>
          )}

          {/* 5. Transaction Trend Chart */}
          <SectionCard
            title="Transaction Activity Trend"
            subtitle="Daily total vs. flagged transactions across the dataset"
          >
            <div style={{ height: '210px' }}>
              <Line
                data={{
                  labels: trendSeries.labels,
                  datasets: [
                    {
                      label: 'Total Txns',
                      data: trendSeries.total,
                      borderColor: '#142B45',
                      backgroundColor: 'rgba(20, 43, 69, 0.08)',
                      fill: true,
                      tension: 0.28,
                      pointRadius: 3,
                      pointHitRadius: 14,
                    },
                    {
                      label: 'Flagged',
                      data: trendSeries.flagged,
                      borderColor: '#B42318',
                      backgroundColor: 'rgba(180, 35, 24, 0.1)',
                      fill: true,
                      tension: 0.28,
                      pointRadius: 3,
                      pointHitRadius: 14,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  interaction: { mode: 'index', intersect: false },
                  plugins: {
                    legend: {
                      position: 'bottom',
                      labels: {
                        usePointStyle: true,
                        boxWidth: 8,
                        padding: 12,
                        font: { family: 'Inter', size: 11.5 },
                      },
                    },
                    tooltip: {
                      backgroundColor: '#142B45',
                      padding: 10,
                    },
                  },
                  scales: {
                    x: {
                      grid: { display: false },
                      ticks: {
                        maxTicksLimit: 6,
                        font: { family: 'Inter', size: 10.5 },
                        color: '#64748B',
                      },
                    },
                    y: {
                      beginAtZero: true,
                      grid: { color: '#E2E8F0' },
                      ticks: {
                        precision: 0,
                        font: { family: 'Inter', size: 10.5 },
                        color: '#64748B',
                      },
                    },
                  },
                }}
              />
            </div>
          </SectionCard>

          {/* 6. Anomaly Distribution */}
          <SectionCard
            title="Anomaly Distribution"
            subtitle="Triggered counts across deterministic detection rules"
          >
            <div style={{ height: '220px' }}>
              <Bar
                data={{
                  labels: anomalyShortLabels,
                  datasets: [
                    {
                      label: 'Triggered Count',
                      data: anomalyValues,
                      backgroundColor: anomalyColors,
                      borderRadius: 4,
                      maxBarThickness: 28,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      backgroundColor: '#142B45',
                      padding: 10,
                      callbacks: {
                        title: (items) => anomalyLabels[items[0]?.dataIndex] || '',
                      },
                    },
                  },
                  scales: {
                    x: {
                      grid: { display: false },
                      ticks: {
                        font: { family: 'Inter', size: 10.5 },
                        color: '#64748B',
                      },
                    },
                    y: {
                      grid: { color: '#E2E8F0' },
                      beginAtZero: true,
                      ticks: {
                        precision: 0,
                        font: { family: 'Inter', size: 10.5 },
                        color: '#64748B',
                      },
                    },
                  },
                }}
              />
            </div>
          </SectionCard>

          {/* 7. Risk Distribution */}
          <SectionCard
            title="Risk Distribution"
            subtitle="Customer accounts grouped by heuristic severity"
          >
            <div style={{ height: '230px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Doughnut
                data={{
                  labels: ['Critical', 'High', 'Medium', 'Low'],
                  datasets: [
                    {
                      data: [
                        risk_distribution.CRITICAL || 0,
                        risk_distribution.HIGH || 0,
                        risk_distribution.MEDIUM || 0,
                        risk_distribution.LOW || 0,
                      ],
                      backgroundColor: ['#B42318', '#C2410C', '#B7791F', '#15803D'],
                      borderColor: '#FFFFFF',
                      borderWidth: 2,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '64%',
                  plugins: {
                    tooltip: {
                      backgroundColor: '#142B45',
                      padding: 10,
                    },
                    legend: {
                      position: 'bottom',
                      labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 12,
                        color: '#0F172A',
                        font: { size: 11.5, family: 'Inter', weight: '500' },
                        generateLabels: (chart) => {
                          const data = chart.data;
                          return data.labels.map((label, i) => ({
                            text: `${label}: ${data.datasets[0].data[i]}`,
                            fillStyle: data.datasets[0].backgroundColor[i],
                            strokeStyle: data.datasets[0].backgroundColor[i],
                            hidden: false,
                            index: i,
                          }));
                        },
                      },
                    },
                  },
                }}
              />
            </div>
          </SectionCard>

          {/* 8. Top-Risk Customers */}
          <SectionCard
            title="Top-Risk Customers"
            subtitle="Highest-risk accounts by heuristic score"
            headerRight={
              <button
                type="button"
                className="ct-btn ct-btn-ghost ct-btn-sm"
                onClick={() => navigate('/customer_summary')}
              >
                View All <ArrowRight size={13} />
              </button>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {customer_profiles.slice(0, 5).map((p) => {
                const initials = String(p.full_name || '?')
                  .split(' ')
                  .map((s) => s[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <button
                    key={p.customer_uuid}
                    type="button"
                    onClick={() => navigate(`/customer_summary?cust_id=${p.customer_uuid}`)}
                    style={{
                      width: '100%',
                      minHeight: '56px',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-divider)',
                      background: 'var(--color-bg-card)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '50%',
                          background: 'var(--color-info-bg)',
                          color: 'var(--color-navy-primary)',
                          fontWeight: 600,
                          fontSize: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {initials}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: '14px',
                            color: 'var(--color-text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {p.full_name}
                        </div>
                        <div
                          className="ct-mono"
                          style={{
                            fontSize: '11.5px',
                            color: 'var(--color-text-secondary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {p.upi_id} · {p.anomaly_count} flagged
                        </div>
                      </div>
                    </div>
                    <RiskBadge level={p.risk_level} />
                  </button>
                );
              })}
            </div>
          </SectionCard>

          {/* 9. Recent Transactions (Mobile Cards) */}
          <SectionCard
            title="Recent Transactions"
            subtitle="Tap any transaction to inspect telemetry and rules"
            headerRight={
              <button
                type="button"
                className="ct-btn ct-btn-ghost ct-btn-sm"
                onClick={() => navigate('/history')}
              >
                View All <ArrowRight size={13} />
              </button>
            }
          >
            <div style={{ marginBottom: '10px' }}>
              <select
                className="ct-select"
                value={riskFilter}
                onChange={(e) => setRiskFilter(e.target.value)}
                aria-label="Filter recent transactions by risk"
                style={{ width: '100%' }}
              >
                <option value="ALL">All Transactions</option>
                <option value="FLAGGED">Flagged Only</option>
                <option value="CRITICAL">Critical Only</option>
                <option value="HIGH">High Only</option>
                <option value="CLEAN">Normal Only</option>
              </select>
            </div>

            {filteredTransactions.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No matching transactions"
                description="Adjust your search term or risk filter."
              />
            ) : (
              <div className="ct-mobile-card-list">
                {filteredTransactions.slice(0, 8).map((t) => (
                  <MobileTransactionCard
                    key={t.transaction_uuid}
                    transaction={t}
                    isSelected={selectedTxn?.transaction_uuid === t.transaction_uuid}
                    onSelect={(txn) => setSelectedTxn(txn)}
                    onInvestigate={(txn) => navigate(`/customer_summary?cust_id=${txn.customer_uuid}`)}
                  />
                ))}
              </div>
            )}

            <button
              type="button"
              className="ct-btn ct-btn-secondary ct-touch-btn"
              style={{ width: '100%', marginTop: '12px' }}
              onClick={() => navigate('/history')}
            >
              View All Transactions <ArrowRight size={15} />
            </button>
          </SectionCard>
        </div>

        {detailsDrawerNode}
      </main>
    );
  }

  // =========================================================================
  // DESKTOP & TABLET DASHBOARD (Preserved Approved Enterprise Banking Layout)
  // =========================================================================
  return (
    <main className="ct-page-scroll">
      <div className="ct-page-container">
        <PageHeader
          title="Dashboard"
          subtitle={`Rule-based investigation overview across ${kpis.total_customers} customers and ${kpis.total_transactions} analyzed transactions`}
          actions={
            <>
              <button
                type="button"
                className="ct-btn ct-btn-secondary"
                onClick={() => navigate('/upi-graph')}
              >
                <Network size={15} /> Transaction Network
              </button>
              <button
                type="button"
                className="ct-btn ct-btn-primary"
                onClick={() => navigate('/history')}
              >
                Transaction History <ArrowRight size={15} />
              </button>
            </>
          }
        />

        {/* KPI Row */}
        <section className="ct-kpi-grid" aria-label="Key investigation metrics">
          <StatCard
            label="Flagged Transactions"
            value={kpis.flagged_transactions_count}
            meta={`Across ${kpis.flagged_customers_count} of ${kpis.total_customers} customers`}
            icon={ShieldAlert}
            tone="critical"
          />
          <StatCard
            label="Critical Risk Accounts"
            value={kpis.critical_count}
            meta={`${kpis.high_count} high-risk accounts also flagged`}
            icon={AlertTriangle}
            tone="high"
          />
          <StatCard
            label="Total Transactions"
            value={kpis.total_transactions}
            meta={`Total volume: ${formatCurrency(kpis.total_volume)}`}
            icon={ArrowLeftRight}
            tone="info"
          />
          <StatCard
            label="Total Amount at Risk"
            value={formatCurrency(kpis.total_at_risk_amount)}
            meta="Flagged Critical & High risk cases"
            icon={IndianRupee}
            tone="neutral"
          />
        </section>

        {/* Charts Row */}
        <div className="ct-grid-chart">
          <SectionCard
            title="Anomaly Type Distribution"
            subtitle="Triggered counts across the six deterministic fraud detection rules"
          >
            <div style={{ height: '270px' }}>
              <Bar
                data={{
                  labels: anomalyLabels,
                  datasets: [
                    {
                      label: 'Triggered Count',
                      data: anomalyValues,
                      backgroundColor: anomalyColors,
                      borderRadius: 5,
                      maxBarThickness: 36,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      backgroundColor: '#142B45',
                      titleFont: { family: 'Inter', size: 12, weight: '600' },
                      bodyFont: { family: 'Inter', size: 12 },
                      padding: 10,
                    },
                  },
                  scales: {
                    x: {
                      grid: { display: false },
                      ticks: {
                        font: { family: 'Inter', size: 11 },
                        color: '#64748B',
                      },
                    },
                    y: {
                      grid: { color: '#E2E8F0' },
                      beginAtZero: true,
                      ticks: {
                        precision: 0,
                        font: { family: 'Inter', size: 11 },
                        color: '#64748B',
                      },
                    },
                  },
                }}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="Risk Severity Distribution"
            subtitle="Customer accounts grouped by heuristic severity"
          >
            <div style={{ height: '270px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Doughnut
                data={{
                  labels: ['Critical', 'High', 'Medium', 'Low'],
                  datasets: [
                    {
                      data: [
                        risk_distribution.CRITICAL || 0,
                        risk_distribution.HIGH || 0,
                        risk_distribution.MEDIUM || 0,
                        risk_distribution.LOW || 0,
                      ],
                      backgroundColor: ['#B42318', '#C2410C', '#B7791F', '#15803D'],
                      borderColor: '#FFFFFF',
                      borderWidth: 2,
                      hoverOffset: 4,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '66%',
                  plugins: {
                    tooltip: {
                      backgroundColor: '#142B45',
                      titleFont: { family: 'Inter', size: 12 },
                      bodyFont: { family: 'Inter', size: 12 },
                      padding: 10,
                    },
                    legend: {
                      position: 'right',
                      labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 16,
                        color: '#0F172A',
                        font: { size: 12.5, family: 'Inter', weight: '500' },
                        generateLabels: (chart) => {
                          const data = chart.data;
                          return data.labels.map((label, i) => ({
                            text: `${label}: ${data.datasets[0].data[i]}`,
                            fillStyle: data.datasets[0].backgroundColor[i],
                            strokeStyle: data.datasets[0].backgroundColor[i],
                            hidden: false,
                            index: i,
                          }));
                        },
                      },
                    },
                  },
                }}
              />
            </div>
          </SectionCard>
        </div>

        {/* Recent Transactions & Top Risk Accounts */}
        <div className="ct-grid-main-side">
          <SectionCard
            title="Recent Transactions"
            subtitle="Select a row to inspect details or open Customer Investigation"
            noPadding
            headerRight={
              <>
                <div className="ct-search-field" style={{ width: '220px' }}>
                  <Search size={14} className="ct-search-field-icon" />
                  <input
                    type="text"
                    className="ct-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search TXN, customer, UPI..."
                    aria-label="Filter recent transactions"
                    style={{ height: '32px', fontSize: '12.5px' }}
                  />
                </div>
                <select
                  className="ct-select"
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value)}
                  aria-label="Filter transactions by risk"
                  style={{ height: '32px', fontSize: '12.5px' }}
                >
                  <option value="ALL">All Transactions</option>
                  <option value="FLAGGED">Flagged Only</option>
                  <option value="CRITICAL">Critical Only</option>
                  <option value="HIGH">High Only</option>
                  <option value="CLEAN">Normal Only</option>
                </select>
              </>
            }
          >
            <div className="ct-table-wrap">
              <table className="ct-table">
                <thead>
                  <tr>
                    <th>TXN ID</th>
                    <th>Customer</th>
                    <th>Merchant</th>
                    <th className="is-right">Amount (₹)</th>
                    <th>Risk</th>
                    <th className="is-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.slice(0, 10).map((t) => (
                    <tr
                      key={t.transaction_uuid}
                      className={`${t.is_flagged ? 'is-flagged' : ''} ${selectedTxn?.transaction_uuid === t.transaction_uuid ? 'is-selected' : ''}`}
                      onClick={() => setSelectedTxn(t)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td className="ct-mono" style={{ fontWeight: 600, fontSize: '12.5px', color: 'var(--color-navy-primary)' }}>
                        {t.transaction_uuid}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--color-text-primary)', fontSize: '13px' }}>
                          {t.customer_name}
                        </div>
                        <div className="ct-mono" style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                          {t.customer_uuid} · {t.customer_upi}
                        </div>
                      </td>
                      <td style={{ fontSize: '13px', color: 'var(--color-text-primary)' }}>{t.merchant_name}</td>
                      <td className="is-right ct-tabular" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {formatCurrencyExact(t.transaction_amount)}
                      </td>
                      <td>
                        <RiskBadge
                          level={t.is_flagged ? t.severity : 'NORMAL'}
                          score={t.is_flagged ? t.risk_score : undefined}
                        />
                      </td>
                      <td className="is-right">
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            className="ct-btn ct-btn-secondary ct-btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTxn(t);
                            }}
                          >
                            <Eye size={13} /> View
                          </button>
                          <button
                            type="button"
                            className="ct-btn ct-btn-primary ct-btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/customer_summary?cust_id=${t.customer_uuid}`);
                            }}
                          >
                            Investigate
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredTransactions.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ padding: 0 }}>
                        <EmptyState
                          icon={Search}
                          title="No matching transactions"
                          description="Adjust your search term or risk severity filter to view transactions."
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* Top Risk Accounts */}
          <SectionCard
            title="Top Risk Accounts"
            subtitle="Highest-risk customers by heuristic score"
            headerRight={
              <button
                type="button"
                className="ct-btn ct-btn-ghost ct-btn-sm"
                onClick={() => navigate('/customer_summary')}
              >
                Directory <ArrowRight size={13} />
              </button>
            }
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {customer_profiles.slice(0, 7).map((p) => {
                const initials = String(p.full_name || '?')
                  .split(' ')
                  .map((s) => s[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <button
                    key={p.customer_uuid}
                    type="button"
                    onClick={() => navigate(`/customer_summary?cust_id=${p.customer_uuid}`)}
                    style={{
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--color-divider)',
                      background: 'var(--color-bg-card)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      textAlign: 'left',
                      transition: 'background var(--transition-fast), border-color var(--transition-fast)',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--color-bg-hover)';
                      e.currentTarget.style.borderColor = 'var(--color-border)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'var(--color-bg-card)';
                      e.currentTarget.style.borderColor = 'var(--color-divider)';
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '50%',
                          background: 'var(--color-info-bg)',
                          color: 'var(--color-navy-primary)',
                          fontWeight: 600,
                          fontSize: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {initials}
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: '13.5px',
                            color: 'var(--color-text-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {p.full_name}
                        </div>
                        <div
                          className="ct-mono"
                          style={{
                            fontSize: '11.5px',
                            color: 'var(--color-text-secondary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {p.upi_id} · {p.anomaly_count} flagged
                        </div>
                      </div>
                    </div>
                    <RiskBadge level={p.risk_level} />
                  </button>
                );
              })}
            </div>
          </SectionCard>
        </div>
      </div>

      {detailsDrawerNode}
    </main>
  );
}
