import { useMemo, useState } from 'react';
import { List, Search, ArrowUpDown, Eye, RotateCcw, SlidersHorizontal } from 'lucide-react';
import useViewport from '../../hooks/useViewport';
import MobileTransactionCard from '../ui/MobileTransactionCard';
import MobileFilterSheet from '../ui/MobileFilterSheet';

const SEV_ORDER = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, NORMAL: 0 };

function formatInr(val) {
  return (
    '₹' +
    Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function SeverityBadge({ severity }) {
  const cls =
    severity === 'CRITICAL'
      ? 'ci-badge-critical'
      : severity === 'HIGH'
        ? 'ci-badge-high'
        : severity === 'MEDIUM'
          ? 'ci-badge-medium'
          : 'ci-badge-normal';
  return <span className={`ci-badge ${cls}`}>{severity || 'NORMAL'}</span>;
}

export default function CustomerTransactionsTable({
  transactions = [],
  onInspectTransaction,
}) {
  const { isMobile } = useViewport();
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortField, setSortField] = useState('timestamp');
  const [sortDir, setSortDir] = useState('desc');
  const [filterOpen, setFilterOpen] = useState(false);

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const filteredTxns = useMemo(() => {
    const q = search.trim().toLowerCase();

    const list = transactions.filter((t) => {
      if (riskFilter === 'FLAGGED' && !t.is_flagged) return false;
      if (riskFilter === 'CLEAN' && t.is_flagged) return false;
      if (
        (riskFilter === 'CRITICAL' || riskFilter === 'HIGH' || riskFilter === 'MEDIUM') &&
        t.severity !== riskFilter
      ) {
        return false;
      }

      const txnDate = String(t.transaction_timestamp || '').slice(0, 10);
      if (dateFrom && txnDate < dateFrom) return false;
      if (dateTo && txnDate > dateTo) return false;

      if (q) {
        const hay = `${t.transaction_uuid} ${t.merchant_name} ${t.transaction_location} ${t.transaction_status} ${t.transaction_mode} ${t.upi_reference_id || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortField === 'timestamp') {
        return String(a.transaction_timestamp).localeCompare(String(b.transaction_timestamp)) * mult;
      }
      if (sortField === 'amount') {
        return (Number(a.transaction_amount || 0) - Number(b.transaction_amount || 0)) * mult;
      }
      if (sortField === 'severity') {
        return ((SEV_ORDER[a.severity] || 0) - (SEV_ORDER[b.severity] || 0)) * mult;
      }
      if (sortField === 'anomalies') {
        return ((a.triggered_rules?.length || 0) - (b.triggered_rules?.length || 0)) * mult;
      }
      return 0;
    });
  }, [transactions, search, riskFilter, dateFrom, dateTo, sortField, sortDir]);

  const activeFilterCount = (riskFilter !== 'ALL' ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0);
  const hasFilters = search.trim() !== '' || activeFilterCount > 0;

  const resetFilters = () => {
    setSearch('');
    setRiskFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setSortField('timestamp');
    setSortDir('desc');
  };

  return (
    <section className="ci-card" id="section-transactions" style={{ overflow: 'hidden' }}>
      <div className="ci-section-header">
        <div>
          <h2 className="ci-section-title">
            <List size={17} color="#142B45" />
            Transactions ({filteredTxns.length} of {transactions.length})
          </h2>
          {!isMobile && (
            <p className="ci-section-subtitle">
              Search, filter by date or risk severity, sort columns, and open any row for complete
              telemetry and anomaly evidence.
            </p>
          )}
        </div>
        {hasFilters && !isMobile && (
          <button type="button" className="ci-btn ci-btn-secondary ci-btn-sm" onClick={resetFilters}>
            <RotateCcw size={12} /> Reset Filters
          </button>
        )}
      </div>

      {/* Filters Toolbar */}
      {isMobile ? (
        <div className="ct-mobile-toolbar">
          <div className="ct-search-field">
            <Search size={14} className="ct-search-field-icon" />
            <input
              type="search"
              className="ct-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search TXN ID, merchant, city..."
              aria-label="Search customer transactions"
            />
          </div>
          <button
            type="button"
            className={`ct-mobile-filter-btn ${activeFilterCount > 0 ? 'has-active' : ''}`}
            onClick={() => setFilterOpen(true)}
            aria-label="Filter customer transactions"
          >
            <SlidersHorizontal size={16} />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="ct-filter-badge-count">{activeFilterCount}</span>
            )}
          </button>
        </div>
      ) : (
        <div className="ci-toolbar" style={{ borderBottom: '1px solid #f1f5f9' }}>
          <div className="ci-toolbar-row">
            <div className="ci-search-wrap">
              <Search size={14} className="ci-search-icon" />
              <input
                type="text"
                className="ci-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search Transaction ID, merchant, location, UPI reference..."
                aria-label="Search customer transactions"
              />
            </div>

            <select
              className="ci-select"
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              aria-label="Filter transactions by risk"
            >
              <option value="ALL">All Risks ({transactions.length})</option>
              <option value="FLAGGED">All Flagged</option>
              <option value="CRITICAL">Critical Only</option>
              <option value="HIGH">High Only</option>
              <option value="MEDIUM">Medium Only</option>
              <option value="CLEAN">Normal / Clean Only</option>
            </select>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>From</label>
              <input
                type="date"
                className="ci-select"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Filter from date"
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <label style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600 }}>To</label>
              <input
                type="date"
                className="ci-select"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Filter to date"
              />
            </div>
          </div>
        </div>
      )}

      {/* List / Table */}
      {filteredTxns.length === 0 ? (
        <div style={{ padding: '32px 20px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
          No transactions match the current filter criteria.
        </div>
      ) : isMobile ? (
        <div style={{ padding: '12px' }}>
          <div className="ct-mobile-card-list">
            {filteredTxns.map((t) => (
              <MobileTransactionCard
                key={t.transaction_uuid}
                transaction={t}
                showCustomer={false}
                onSelect={onInspectTransaction}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="ci-table-wrap">
          <table className="ci-table">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th className="sortable" onClick={() => toggleSort('timestamp')}>
                  Date &amp; Time <ArrowUpDown size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
                </th>
                <th>Merchant</th>
                <th className="sortable" onClick={() => toggleSort('amount')}>
                  Amount <ArrowUpDown size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
                </th>
                <th>Status</th>
                <th className="sortable" onClick={() => toggleSort('severity')}>
                  Risk Severity <ArrowUpDown size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
                </th>
                <th className="sortable" onClick={() => toggleSort('anomalies')}>
                  Anomalies <ArrowUpDown size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
                </th>
                <th style={{ textAlign: 'right' }}>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredTxns.map((t) => {
                const ruleCount = t.triggered_rules?.length || 0;
                const statusBadge =
                  t.transaction_status === 'SUCCESS'
                    ? 'ci-badge-low'
                    : t.transaction_status === 'FAILED' || t.transaction_status === 'DECLINED'
                      ? 'ci-badge-critical'
                      : 'ci-badge-medium';

                return (
                  <tr
                    key={t.transaction_uuid}
                    className={t.is_flagged ? 'is-flagged' : ''}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onInspectTransaction(t)}
                  >
                    <td>
                      <span
                        className="ci-mono"
                        style={{
                          fontWeight: 700,
                          fontSize: '12px',
                          color: t.is_flagged ? '#B42318' : '#142B45',
                        }}
                      >
                        {t.transaction_uuid}
                      </span>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {t.transaction_mode} · {t.transaction_type}
                      </div>
                    </td>
                    <td className="ci-mono" style={{ fontSize: '12px', whiteSpace: 'nowrap' }}>
                      {t.transaction_timestamp}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>{t.merchant_name}</div>
                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        {t.transaction_location}
                      </div>
                    </td>
                    <td
                      className="ci-mono"
                      style={{
                        fontWeight: 700,
                        color: t.is_flagged ? '#B42318' : '#0F172A',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatInr(t.transaction_amount)}
                    </td>
                    <td>
                      <span className={`ci-badge ${statusBadge}`}>{t.transaction_status}</span>
                    </td>
                    <td>
                      <SeverityBadge severity={t.is_flagged ? t.severity : 'NORMAL'} />
                    </td>
                    <td>
                      {ruleCount > 0 ? (
                        <span style={{ fontWeight: 700, color: '#B42318' }}>
                          {ruleCount} rule{ruleCount > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span style={{ color: '#64748b' }}>0</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="ci-btn ci-btn-secondary ci-btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectTransaction(t);
                        }}
                      >
                        <Eye size={13} /> View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile Transaction Filter Sheet */}
      <MobileFilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Customer Transactions"
        onReset={resetFilters}
        hasActiveFilters={hasFilters}
      >
        <div className="ct-filter-field">
          <label htmlFor="m-ct-risk">Risk Severity</label>
          <select
            id="m-ct-risk"
            className="ct-select"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
          >
            <option value="ALL">All Risks ({transactions.length})</option>
            <option value="FLAGGED">All Flagged</option>
            <option value="CRITICAL">Critical Only</option>
            <option value="HIGH">High Only</option>
            <option value="MEDIUM">Medium Only</option>
            <option value="CLEAN">Normal / Clean Only</option>
          </select>
        </div>

        <div className="ct-filter-row-2">
          <div className="ct-filter-field">
            <label htmlFor="m-ct-from">From Date</label>
            <input
              id="m-ct-from"
              type="date"
              className="ct-input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <div className="ct-filter-field">
            <label htmlFor="m-ct-to">To Date</label>
            <input
              id="m-ct-to"
              type="date"
              className="ct-input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>

        <div className="ct-filter-row-2">
          <div className="ct-filter-field">
            <label htmlFor="m-ct-sort">Sort By</label>
            <select
              id="m-ct-sort"
              className="ct-select"
              value={sortField}
              onChange={(e) => setSortField(e.target.value)}
            >
              <option value="timestamp">Date &amp; Time</option>
              <option value="amount">Amount</option>
              <option value="severity">Risk Severity</option>
              <option value="anomalies">Anomaly Count</option>
            </select>
          </div>
          <div className="ct-filter-field">
            <label htmlFor="m-ct-dir">Order</label>
            <select
              id="m-ct-dir"
              className="ct-select"
              value={sortDir}
              onChange={(e) => setSortDir(e.target.value)}
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
        </div>
      </MobileFilterSheet>
    </section>
  );
}
