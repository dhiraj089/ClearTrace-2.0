import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Lock,
  Unlock,
  Snowflake,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  ExternalLink,
  Network,
  History as HistoryIcon,
  CheckCircle2,
  Info,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { getDashboardOverview } from '../services/investigationService';
import {
  setCardBlockStatus,
  setAccountFreezeStatus,
  getActionHistory,
} from '../services/storageService';
import useViewport from '../hooks/useViewport';
import {
  PageHeader,
  RiskBadge,
  TxnStatusBadge,
  StatusBadge,
  EmptyState,
  LoadingState,
} from '../components/ui';
import DetailsDrawer from '../components/ui/DetailsDrawer';
import MobileTransactionCard from '../components/ui/MobileTransactionCard';
import MobileCustomerCard from '../components/ui/MobileCustomerCard';
import MobileFilterSheet from '../components/ui/MobileFilterSheet';
import Toast from '../components/ui/Toast';

const PAGE_SIZE = 10;

const formatCurrency = (n) =>
  '₹' +
  Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function History() {
  const navigate = useNavigate();
  const { isMobile } = useViewport();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('transactions'); // 'transactions' | 'customers' | 'actions'
  const [overview, setOverview] = useState(null);
  const [actionLog, setActionLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // Filters & sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState('transaction_timestamp');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const loadData = async () => {
    const data = await getDashboardOverview();
    setOverview(data);
    setActionLog(getActionHistory());
    setLoading(false);
    return data;
  };

  useEffect(() => {
    loadData()
      .then((data) => {
        const txnParam = searchParams.get('txn');
        if (txnParam && data?.all_enriched_transactions) {
          const match = data.all_enriched_transactions.find(
            (t) => t.transaction_uuid.toLowerCase() === txnParam.toLowerCase()
          );
          if (match) {
            setSelectedTxn(match);
            setActiveTab('transactions');
          }
        }
      })
      .catch((e) => {
        console.error(e);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open transaction drawer if ?txn= changes via global search
  useEffect(() => {
    const txnParam = searchParams.get('txn');
    if (txnParam && overview?.all_enriched_transactions) {
      const match = overview.all_enriched_transactions.find(
        (t) => t.transaction_uuid.toLowerCase() === txnParam.toLowerCase()
      );
      if (match) {
        setSelectedTxn(match);
        setActiveTab('transactions');
      }
    }
  }, [searchParams, overview]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, searchQuery, statusFilter, riskFilter, dateFrom, dateTo]);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((curr) => (curr === msg ? '' : curr)), 4000);
  };

  const handleCloseDrawer = () => {
    setSelectedTxn(null);
    if (searchParams.has('txn')) {
      searchParams.delete('txn');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const handleBlockCard = (e, profile, cardType) => {
    e.stopPropagation();
    const current =
      cardType === 'CREDIT'
        ? profile.controls?.credit_card_status
        : profile.controls?.debit_card_status;
    const nextStatus = current === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED';
    setCardBlockStatus(
      profile.customer_uuid,
      profile.full_name,
      cardType,
      nextStatus,
      nextStatus === 'BLOCKED' ? 'Simulated block from History view' : 'Simulated unblock from History view'
    );
    loadData();
    showToast(
      `Local Demo Action: ${cardType === 'CREDIT' ? 'Credit' : 'Debit'} card ${nextStatus.toLowerCase()} for ${profile.full_name} (saved in browser storage).`
    );
  };

  const handleFreezeAccount = (e, profile) => {
    e.stopPropagation();
    const nextStatus = profile.controls?.account_status === 'FROZEN' ? 'ACTIVE' : 'FROZEN';
    setAccountFreezeStatus(
      profile.customer_uuid,
      profile.full_name,
      nextStatus,
      nextStatus === 'FROZEN' ? 'Simulated freeze from History view' : 'Simulated unfreeze from History view'
    );
    loadData();
    showToast(
      `Local Demo Action: Account ${nextStatus.toLowerCase()} for ${profile.full_name} (saved in browser storage).`
    );
  };

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setRiskFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setSortField('transaction_timestamp');
    setSortDir('desc');
  };

  const filteredTxns = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = overview.all_enriched_transactions.filter((t) => {
      if (statusFilter !== 'ALL' && t.transaction_status !== statusFilter) return false;
      if (riskFilter === 'FLAGGED' && !t.is_flagged) return false;
      if (riskFilter === 'CLEAN' && t.is_flagged) return false;
      if (['CRITICAL', 'HIGH', 'MEDIUM'].includes(riskFilter) && t.severity !== riskFilter) return false;

      const txDate = String(t.transaction_timestamp || '').slice(0, 10);
      if (dateFrom && txDate < dateFrom) return false;
      if (dateTo && txDate > dateTo) return false;

      if (!q) return true;
      const hay = `${t.transaction_uuid} ${t.customer_uuid} ${t.customer_name} ${t.customer_upi} ${t.merchant_name} ${t.transaction_location} ${t.transaction_mode}`.toLowerCase();
      return hay.includes(q);
    });

    list.sort((a, b) => {
      const av = a[sortField];
      const bv = b[sortField];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av || '').localeCompare(String(bv || ''))
        : String(bv || '').localeCompare(String(av || ''));
    });

    return list;
  }, [overview, searchQuery, statusFilter, riskFilter, dateFrom, dateTo, sortField, sortDir]);

  const filteredProfiles = useMemo(() => {
    if (!overview) return [];
    const q = searchQuery.trim().toLowerCase();
    return overview.customer_profiles.filter((p) => {
      if (riskFilter !== 'ALL' && riskFilter !== 'FLAGGED' && riskFilter !== 'CLEAN') {
        if (p.risk_level !== riskFilter) return false;
      }
      if (riskFilter === 'FLAGGED' && p.anomaly_count === 0) return false;
      if (riskFilter === 'CLEAN' && p.anomaly_count > 0) return false;

      if (!q) return true;
      const hay = `${p.customer_uuid} ${p.full_name} ${p.upi_id} ${p.bank_name} ${p.primary_location}`.toLowerCase();
      return hay.includes(q);
    });
  }, [overview, searchQuery, riskFilter]);

  const totalItems =
    activeTab === 'transactions'
      ? filteredTxns.length
      : activeTab === 'customers'
        ? filteredProfiles.length
        : actionLog.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const pagedTxns = filteredTxns.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pagedProfiles = filteredProfiles.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pagedActions = actionLog.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const activeFilterCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (riskFilter !== 'ALL' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);
  const hasFilters = Boolean(searchQuery || activeFilterCount > 0);

  if (loading) {
    return <LoadingState message="Loading transaction ledger & investigation history..." />;
  }

  return (
    <main className="ct-page-scroll">
      <div className="ct-page-container">
        {isMobile ? (
          <div className="ct-mobile-dash-header">
            <div>
              <h1 className="ct-mobile-dash-title">Transaction History</h1>
              <p className="ct-mobile-dash-sub">
                {overview?.all_enriched_transactions.length || 0} transactions · {overview?.customer_profiles.length || 0} accounts
              </p>
            </div>
          </div>
        ) : (
          <PageHeader
            title="Transaction History"
            subtitle={`Synthetic transaction ledger covering ${overview?.all_enriched_transactions.length || 0} transactions and ${overview?.customer_profiles.length || 0} customer accounts`}
          />
        )}

        <Toast message={feedback} type="success" onClose={() => setFeedback('')} />

        {/* Main Ledger Card */}
        <section className="ct-card" style={{ overflow: 'hidden' }}>
          {/* Underlined Tabs (horizontally scrollable on mobile) */}
          <div className="ct-tabs ct-tabs-scrollable" role="tablist" aria-label="Ledger sections">
            {[
              { id: 'transactions', label: `Transactions (${filteredTxns.length})` },
              { id: 'customers', label: `Customers (${filteredProfiles.length})` },
              { id: 'actions', label: `Investigation Log (${actionLog.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`ct-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Filter Bar: Mobile Search + Filter Sheet Button vs Desktop Inline Bar */}
          {activeTab !== 'actions' &&
            (isMobile ? (
              <div className="ct-mobile-toolbar">
                <div className="ct-search-field">
                  <Search size={15} className="ct-search-field-icon" />
                  <input
                    type="search"
                    className="ct-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={
                      activeTab === 'transactions'
                        ? 'Search TXN, customer, merchant...'
                        : 'Search customer, ID, UPI, bank...'
                    }
                    aria-label="Search ledger"
                  />
                </div>
                <button
                  type="button"
                  className={`ct-mobile-filter-btn ${activeFilterCount > 0 ? 'has-active' : ''}`}
                  onClick={() => setFilterSheetOpen(true)}
                  aria-label="Open filters"
                >
                  <SlidersHorizontal size={16} />
                  <span>Filter</span>
                  {activeFilterCount > 0 && (
                    <span className="ct-filter-badge-count">{activeFilterCount}</span>
                  )}
                </button>
              </div>
            ) : (
              <div
                style={{
                  padding: '14px 20px',
                  borderBottom: '1px solid var(--color-divider)',
                  background: 'var(--color-bg-card)',
                  display: 'flex',
                  gap: '10px',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <div className="ct-search-field" style={{ flex: '1 1 240px' }}>
                  <Search size={15} className="ct-search-field-icon" />
                  <input
                    type="text"
                    className="ct-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by TXN ID, customer, UPI ID, merchant, or city..."
                    aria-label="Search ledger"
                  />
                </div>

                <select
                  className="ct-select"
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value)}
                  aria-label="Filter by risk level"
                >
                  <option value="ALL">Risk Level: All</option>
                  <option value="FLAGGED">Flagged Only</option>
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="CLEAN">Normal / Low</option>
                </select>

                {activeTab === 'transactions' && (
                  <>
                    <select
                      className="ct-select"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      aria-label="Filter by transaction status"
                    >
                      <option value="ALL">Status: All</option>
                      <option value="SUCCESS">Success</option>
                      <option value="FAILED">Failed</option>
                      <option value="PENDING">Pending</option>
                    </select>

                    <input
                      type="date"
                      className="ct-input"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      title="From Date"
                      aria-label="From date"
                    />
                    <input
                      type="date"
                      className="ct-input"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      title="To Date"
                      aria-label="To date"
                    />
                  </>
                )}

                {hasFilters && (
                  <button
                    type="button"
                    className="ct-btn ct-btn-secondary"
                    onClick={resetAllFilters}
                  >
                    <RotateCcw size={13} /> Reset
                  </button>
                )}
              </div>
            ))}

          {/* Transactions Tab */}
          {activeTab === 'transactions' &&
            (isMobile ? (
              <div style={{ padding: '12px' }}>
                {pagedTxns.length === 0 ? (
                  <EmptyState
                    icon={Search}
                    title="No transactions found"
                    description="No transactions match the currently applied search and filter criteria."
                  />
                ) : (
                  <div className="ct-mobile-card-list">
                    {pagedTxns.map((t) => (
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
              </div>
            ) : (
              <div className="ct-table-wrap">
                <table className="ct-table">
                  <thead>
                    <tr>
                      <th>TXN ID</th>
                      <th className="is-sortable" onClick={() => toggleSort('transaction_timestamp')}>
                        Date &amp; Time <ArrowUpDown size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
                      </th>
                      <th>Customer</th>
                      <th>Merchant</th>
                      <th className="is-right is-sortable" onClick={() => toggleSort('transaction_amount')}>
                        Amount (₹) <ArrowUpDown size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
                      </th>
                      <th>Txn Status</th>
                      <th className="is-sortable" onClick={() => toggleSort('risk_score')}>
                        Risk Level <ArrowUpDown size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
                      </th>
                      <th className="is-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedTxns.map((t) => {
                      const isSelected = selectedTxn?.transaction_uuid === t.transaction_uuid;
                      return (
                        <tr
                          key={t.transaction_uuid}
                          className={`${t.is_flagged ? 'is-flagged' : ''} ${isSelected ? 'is-selected' : ''}`}
                          onClick={() => setSelectedTxn(t)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td
                            className="ct-mono"
                            style={{
                              fontWeight: 600,
                              fontSize: '12.5px',
                              color: t.is_flagged ? 'var(--color-fraud-red)' : 'var(--color-navy-primary)',
                            }}
                          >
                            {t.transaction_uuid}
                          </td>
                          <td className="ct-mono" style={{ fontSize: '12px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>
                            {t.transaction_timestamp}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-text-primary)' }}>
                              {t.customer_name}
                            </div>
                            <div className="ct-mono" style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                              {t.customer_uuid} · {t.customer_upi}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontSize: '13px', fontWeight: 500 }}>{t.merchant_name}</div>
                            <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                              {t.transaction_location} · {t.transaction_mode}
                            </div>
                          </td>
                          <td className="is-right ct-tabular" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                            {formatCurrency(t.transaction_amount)}
                          </td>
                          <td>
                            <TxnStatusBadge status={t.transaction_status} />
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
                      );
                    })}
                    {pagedTxns.length === 0 && (
                      <tr>
                        <td colSpan={8} style={{ padding: 0 }}>
                          <EmptyState
                            icon={Search}
                            title="No transactions found"
                            description="No transactions match the currently applied search and filter criteria."
                          />
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ))}

          {/* Customers Tab */}
          {activeTab === 'customers' && (
            <div>
              <div style={{ padding: isMobile ? '12px' : '12px 20px', borderBottom: '1px solid var(--color-divider)' }}>
                <div className="ct-callout ct-callout-info">
                  <Info size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    Card block and account freeze actions below are <strong>local demonstration controls</strong> persisted in browser storage and do not affect real bank accounts.
                  </div>
                </div>
              </div>

              {isMobile ? (
                <div style={{ padding: '12px' }}>
                  {pagedProfiles.length === 0 ? (
                    <EmptyState
                      icon={Search}
                      title="No customers found"
                      description="Adjust your search or risk filter to view customer profiles."
                    />
                  ) : (
                    <div className="ct-mobile-card-list">
                      {pagedProfiles.map((p) => {
                        const ccBlocked = p.controls?.credit_card_status === 'BLOCKED';
                        const dcBlocked = p.controls?.debit_card_status === 'BLOCKED';
                        const accFrozen = p.controls?.account_status === 'FROZEN';
                        return (
                          <MobileCustomerCard
                            key={p.customer_uuid}
                            profile={p}
                            onInvestigate={(prof) => navigate(`/customer_summary?cust_id=${prof.customer_uuid}`)}
                            extraActions={
                              (p.risk_level === 'CRITICAL' || p.risk_level === 'HIGH') && (
                                <>
                                  <button
                                    type="button"
                                    className={`ct-btn ct-btn-sm ${ccBlocked ? 'ct-btn-secondary' : 'ct-btn-danger'}`}
                                    onClick={(e) => handleBlockCard(e, p, 'CREDIT')}
                                  >
                                    {ccBlocked ? <Unlock size={12} /> : <Lock size={12} />}
                                    {ccBlocked ? 'CC Blocked' : 'Block CC'}
                                  </button>
                                  <button
                                    type="button"
                                    className={`ct-btn ct-btn-sm ${dcBlocked ? 'ct-btn-secondary' : 'ct-btn-danger-outline'}`}
                                    onClick={(e) => handleBlockCard(e, p, 'DEBIT')}
                                  >
                                    {dcBlocked ? <Unlock size={12} /> : <Lock size={12} />}
                                    {dcBlocked ? 'DC Blocked' : 'Block DC'}
                                  </button>
                                  <button
                                    type="button"
                                    className={`ct-btn ct-btn-sm ${accFrozen ? 'ct-btn-secondary' : 'ct-btn-danger-outline'}`}
                                    onClick={(e) => handleFreezeAccount(e, p)}
                                  >
                                    <Snowflake size={12} />
                                    {accFrozen ? 'Frozen' : 'Freeze'}
                                  </button>
                                </>
                              )
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="ct-table-wrap">
                  <table className="ct-table">
                    <thead>
                      <tr>
                        <th>Customer / UPI</th>
                        <th>Bank</th>
                        <th>Location</th>
                        <th className="is-right">Total Spent (₹)</th>
                        <th className="is-right">Flagged</th>
                        <th className="is-right">Score</th>
                        <th>Risk Level</th>
                        <th className="is-right">Demo Controls</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedProfiles.map((p) => {
                        const ccBlocked = p.controls?.credit_card_status === 'BLOCKED';
                        const dcBlocked = p.controls?.debit_card_status === 'BLOCKED';
                        const accFrozen = p.controls?.account_status === 'FROZEN';
                        return (
                          <tr
                            key={p.customer_uuid}
                            onClick={() => navigate(`/customer_summary?cust_id=${p.customer_uuid}`)}
                            style={{ cursor: 'pointer' }}
                          >
                            <td>
                              <div style={{ fontWeight: 600, color: 'var(--color-navy-primary)' }}>{p.full_name}</div>
                              <div className="ct-mono" style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                                {p.customer_uuid} · {p.upi_id}
                              </div>
                            </td>
                            <td>{p.bank_name}</td>
                            <td>{p.primary_location}</td>
                            <td className="is-right ct-tabular" style={{ fontWeight: 600 }}>
                              {formatCurrency(p.total_amount)}
                            </td>
                            <td
                              className="is-right ct-tabular"
                              style={{
                                fontWeight: 700,
                                color: p.anomaly_count > 0 ? 'var(--color-fraud-red)' : 'var(--color-success-text)',
                              }}
                            >
                              {p.anomaly_count}
                            </td>
                            <td className="is-right ct-mono" style={{ fontWeight: 600 }}>
                              {p.risk_score} / 10
                            </td>
                            <td>
                              <RiskBadge level={p.risk_level} />
                            </td>
                            <td className="is-right">
                              <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                <button
                                  type="button"
                                  className="ct-btn ct-btn-primary ct-btn-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/customer_summary?cust_id=${p.customer_uuid}`);
                                  }}
                                >
                                  Investigate
                                </button>
                                {(p.risk_level === 'CRITICAL' || p.risk_level === 'HIGH') && (
                                  <>
                                    <button
                                      type="button"
                                      className={`ct-btn ct-btn-sm ${ccBlocked ? 'ct-btn-secondary' : 'ct-btn-danger'}`}
                                      onClick={(e) => handleBlockCard(e, p, 'CREDIT')}
                                    >
                                      {ccBlocked ? <Unlock size={12} /> : <Lock size={12} />}
                                      {ccBlocked ? 'CC Blocked' : 'Block CC'}
                                    </button>
                                    <button
                                      type="button"
                                      className={`ct-btn ct-btn-sm ${dcBlocked ? 'ct-btn-secondary' : 'ct-btn-danger-outline'}`}
                                      onClick={(e) => handleBlockCard(e, p, 'DEBIT')}
                                    >
                                      {dcBlocked ? <Unlock size={12} /> : <Lock size={12} />}
                                      {dcBlocked ? 'DC Blocked' : 'Block DC'}
                                    </button>
                                    <button
                                      type="button"
                                      className={`ct-btn ct-btn-sm ${accFrozen ? 'ct-btn-secondary' : 'ct-btn-danger-outline'}`}
                                      onClick={(e) => handleFreezeAccount(e, p)}
                                    >
                                      <Snowflake size={12} />
                                      {accFrozen ? 'Frozen' : 'Freeze'}
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {pagedProfiles.length === 0 && (
                        <tr>
                          <td colSpan={8} style={{ padding: 0 }}>
                            <EmptyState
                              icon={Search}
                              title="No customers found"
                              description="Adjust your search or risk filter to view customer profiles."
                            />
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Investigation Log Tab */}
          {activeTab === 'actions' && (
            <div style={{ padding: isMobile ? '12px' : '18px 20px' }}>
              {pagedActions.length === 0 ? (
                <EmptyState
                  icon={HistoryIcon}
                  title="No investigation actions recorded yet"
                  description="Simulated card blocks, account freezes, review updates, and officer notes will appear here."
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {pagedActions.map((act) => (
                    <div
                      key={act.id}
                      style={{
                        padding: '12px 14px',
                        border: '1px solid var(--color-divider)',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--color-bg-card)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: isMobile ? 'flex-start' : 'center',
                        flexDirection: isMobile ? 'column' : 'row',
                        gap: '10px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', minWidth: 0 }}>
                        <div
                          style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: 'var(--radius-md)',
                            background: 'var(--color-info-bg)',
                            color: 'var(--color-navy-primary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <HistoryIcon size={15} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                              {act.customer_name}
                            </span>
                            <span className="ct-mono" style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                              {act.customer_uuid}
                            </span>
                            <StatusBadge variant="info">{act.type}</StatusBadge>
                          </div>
                          <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '3px', wordBreak: 'break-word' }}>
                            {act.detail}
                          </div>
                        </div>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          width: isMobile ? '100%' : 'auto',
                          gap: '8px',
                          flexShrink: 0,
                        }}
                      >
                        <div className="ct-mono" style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>
                          {act.timestamp}
                        </div>
                        {act.customer_uuid && (
                          <button
                            type="button"
                            className="ct-btn ct-btn-ghost ct-btn-sm"
                            onClick={() => navigate(`/customer_summary?cust_id=${act.customer_uuid}`)}
                          >
                            Open Case <ExternalLink size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Pagination */}
          <div className="ct-pagination">
            <div>
              Showing {totalItems === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, totalItems)} of{' '}
              <strong style={{ color: 'var(--color-text-primary)' }}>{totalItems}</strong> records
            </div>
            <div className="ct-pagination-controls">
              <button
                type="button"
                className="ct-page-btn"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                aria-label="Previous page"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="ct-mono" style={{ fontSize: '12.5px', padding: '0 8px', color: 'var(--color-text-primary)' }}>
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                className="ct-page-btn"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                aria-label="Next page"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Mobile Filter & Sort Bottom Sheet */}
      <MobileFilterSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter & Sort Ledger"
        subtitle={activeTab === 'transactions' ? 'Transactions filters' : 'Customer account filters'}
        onReset={resetAllFilters}
        hasActiveFilters={hasFilters}
      >
        <div className="ct-filter-field">
          <label htmlFor="m-hist-risk">Risk Level</label>
          <select
            id="m-hist-risk"
            className="ct-select"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
          >
            <option value="ALL">All Risk Levels</option>
            <option value="FLAGGED">Flagged Only</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="CLEAN">Normal / Low</option>
          </select>
        </div>

        {activeTab === 'transactions' && (
          <>
            <div className="ct-filter-field">
              <label htmlFor="m-hist-status">Transaction Status</label>
              <select
                id="m-hist-status"
                className="ct-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="SUCCESS">Success</option>
                <option value="FAILED">Failed</option>
                <option value="PENDING">Pending</option>
              </select>
            </div>

            <div className="ct-filter-row-2">
              <div className="ct-filter-field">
                <label htmlFor="m-hist-from">From Date</label>
                <input
                  id="m-hist-from"
                  type="date"
                  className="ct-input"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div className="ct-filter-field">
                <label htmlFor="m-hist-to">To Date</label>
                <input
                  id="m-hist-to"
                  type="date"
                  className="ct-input"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
            </div>

            <div className="ct-filter-row-2">
              <div className="ct-filter-field">
                <label htmlFor="m-hist-sort-field">Sort By</label>
                <select
                  id="m-hist-sort-field"
                  className="ct-select"
                  value={sortField}
                  onChange={(e) => setSortField(e.target.value)}
                >
                  <option value="transaction_timestamp">Date &amp; Time</option>
                  <option value="transaction_amount">Amount (₹)</option>
                  <option value="risk_score">Risk Score</option>
                </select>
              </div>
              <div className="ct-filter-field">
                <label htmlFor="m-hist-sort-dir">Direction</label>
                <select
                  id="m-hist-sort-dir"
                  className="ct-select"
                  value={sortDir}
                  onChange={(e) => setSortDir(e.target.value)}
                >
                  <option value="desc">Descending</option>
                  <option value="asc">Ascending</option>
                </select>
              </div>
            </div>
          </>
        )}
      </MobileFilterSheet>

      {/* Contextual Transaction Details Drawer (Right Drawer on Desktop, Bottom Sheet on Mobile) */}
      <DetailsDrawer
        open={Boolean(selectedTxn)}
        onClose={handleCloseDrawer}
        title="Investigation Details"
        subtitle={selectedTxn ? `Transaction ID: ${selectedTxn.transaction_uuid}` : ''}
        footer={
          selectedTxn && (
            <>
              <button
                type="button"
                className="ct-btn ct-btn-secondary"
                onClick={() => {
                  const upi = selectedTxn.customer_upi;
                  handleCloseDrawer();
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
                  handleCloseDrawer();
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
                  {formatCurrency(selectedTxn.transaction_amount)}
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
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Date &amp; Time</div>
                <div className="ct-mono" style={{ fontSize: '12px' }}>{selectedTxn.transaction_timestamp}</div>
              </div>
              <div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Location</div>
                <div style={{ fontSize: '13px' }}>{selectedTxn.transaction_location}</div>
              </div>
              <div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Channel</div>
                <div style={{ fontSize: '13px' }}>{selectedTxn.transaction_mode}</div>
              </div>
              <div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>Device ID</div>
                <div className="ct-mono" style={{ fontSize: '11.5px', wordBreak: 'break-word' }}>{selectedTxn.customer_device_id}</div>
              </div>
              <div>
                <div style={{ fontSize: '11.5px', color: 'var(--color-text-secondary)' }}>IP Address</div>
                <div className="ct-mono" style={{ fontSize: '11.5px', wordBreak: 'break-word' }}>{selectedTxn.customer_ip_address}</div>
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
                  No deterministic anomaly rules were triggered for this transaction.
                </div>
              )}
            </div>
          </>
        )}
      </DetailsDrawer>
    </main>
  );
}
