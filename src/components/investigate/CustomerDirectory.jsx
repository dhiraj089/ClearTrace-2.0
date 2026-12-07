import { useMemo, useState } from 'react';
import {
  Search,
  LayoutGrid,
  Table as TableIcon,
  ShieldAlert,
  ArrowUpRight,
  RotateCcw,
  Building2,
  CheckCircle2,
  Lock,
  Zap,
  SlidersHorizontal,
} from 'lucide-react';
import useViewport from '../../hooks/useViewport';
import MobileCustomerCard from '../ui/MobileCustomerCard';
import MobileFilterSheet from '../ui/MobileFilterSheet';

const RISK_ORDER = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

function formatInr(val) {
  return (
    '₹' +
    Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
  );
}

function RiskBadge({ level }) {
  const cls =
    level === 'CRITICAL'
      ? 'ci-badge-critical'
      : level === 'HIGH'
        ? 'ci-badge-high'
        : level === 'MEDIUM'
          ? 'ci-badge-medium'
          : 'ci-badge-low';
  return <span className={`ci-badge ${cls}`}>{level || 'LOW'}</span>;
}

export default function CustomerDirectory({
  profiles = [],
  errorBanner = '',
  onSelectCustomer,
}) {
  const { isMobile } = useViewport();
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [bankFilter, setBankFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('risk_desc');
  const [viewMode, setViewMode] = useState('grid');
  const [filterOpen, setFilterOpen] = useState(false);

  const bankOptions = useMemo(() => {
    const set = new Set(profiles.map((p) => p.bank_name).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [profiles]);

  const riskCounts = useMemo(() => {
    const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    for (const p of profiles) {
      counts[p.risk_level] = (counts[p.risk_level] || 0) + 1;
    }
    return counts;
  }, [profiles]);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = profiles.filter((p) => {
      if (riskFilter !== 'ALL' && p.risk_level !== riskFilter) return false;
      if (bankFilter !== 'ALL' && p.bank_name !== bankFilter) return false;
      if (q) {
        const hay = `${p.full_name} ${p.customer_uuid} ${p.upi_id} ${p.bank_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === 'risk_desc') {
        return (
          (RISK_ORDER[b.risk_level] || 0) - (RISK_ORDER[a.risk_level] || 0) ||
          (b.heuristic_score ?? b.risk_score) - (a.heuristic_score ?? a.risk_score) ||
          b.anomaly_count - a.anomaly_count ||
          a.customer_uuid.localeCompare(b.customer_uuid)
        );
      }
      if (sortBy === 'flagged_desc') {
        return (
          b.anomaly_count - a.anomaly_count ||
          (RISK_ORDER[b.risk_level] || 0) - (RISK_ORDER[a.risk_level] || 0) ||
          a.customer_uuid.localeCompare(b.customer_uuid)
        );
      }
      if (sortBy === 'volume_desc') {
        return b.total_amount - a.total_amount;
      }
      if (sortBy === 'name_asc') {
        return a.full_name.localeCompare(b.full_name);
      }
      return 0;
    });

    return sorted;
  }, [profiles, search, riskFilter, bankFilter, sortBy]);

  const activeFilterCount = (riskFilter !== 'ALL' ? 1 : 0) + (bankFilter !== 'ALL' ? 1 : 0);
  const hasActiveFilters = search.trim() !== '' || activeFilterCount > 0;

  const clearFilters = () => {
    setSearch('');
    setRiskFilter('ALL');
    setBankFilter('ALL');
    setSortBy('risk_desc');
  };

  return (
    <div className="ci-workspace">
      <div className="ci-container">
        {/* Directory Header */}
        <div className="ci-dir-header">
          <div>
            <h1 className="ci-dir-title">Customer Investigation</h1>
            <div className="ci-dir-sub">
              {isMobile
                ? `${profiles.length} accounts · ${riskCounts.CRITICAL} Critical · ${riskCounts.HIGH} High`
                : 'Rule-based customer risk triage — highest-risk accounts prioritized by default'}
            </div>
          </div>
          {!isMobile && (
            <div className="ci-dir-stats-strip">
              <div className="ci-dir-stat-pill">
                Total Customers: <strong>{profiles.length}</strong>
              </div>
              <div className="ci-dir-stat-pill">
                <span style={{ color: '#B42318', fontWeight: 700 }}>{riskCounts.CRITICAL}</span> Critical
              </div>
              <div className="ci-dir-stat-pill">
                <span style={{ color: '#C2410C', fontWeight: 700 }}>{riskCounts.HIGH}</span> High
              </div>
              <div className="ci-dir-stat-pill">
                <span style={{ color: '#B7791F', fontWeight: 700 }}>{riskCounts.MEDIUM}</span> Medium
              </div>
            </div>
          )}
        </div>

        {errorBanner && (
          <div className="ci-toast ci-toast-error">
            <span>{errorBanner}</span>
          </div>
        )}

        {/* Search, Filter & View Controls */}
        {isMobile ? (
          <div className="ci-card" style={{ overflow: 'hidden' }}>
            <div className="ct-mobile-toolbar">
              <div className="ct-search-field">
                <Search size={15} className="ct-search-field-icon" />
                <input
                  type="search"
                  className="ct-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search customer, ID, UPI, bank..."
                  aria-label="Search customers"
                />
              </div>
              <button
                type="button"
                className={`ct-mobile-filter-btn ${activeFilterCount > 0 ? 'has-active' : ''}`}
                onClick={() => setFilterOpen(true)}
                aria-label="Filter and sort customers"
              >
                <SlidersHorizontal size={16} />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="ct-filter-badge-count">{activeFilterCount}</span>
                )}
              </button>
            </div>
            <div
              className="ci-filter-chips ct-tabs-scrollable"
              style={{ padding: '10px 14px', flexWrap: 'nowrap' }}
            >
              {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`ci-chip ${riskFilter === level ? 'active' : ''}`}
                  style={{ flexShrink: 0, minHeight: '34px' }}
                  onClick={() => setRiskFilter(level)}
                >
                  {level === 'ALL'
                    ? `All (${profiles.length})`
                    : `${level} (${riskCounts[level] || 0})`}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="ci-card ci-toolbar">
            <div className="ci-toolbar-row">
              <div className="ci-search-wrap">
                <Search size={15} className="ci-search-icon" />
                <input
                  type="text"
                  className="ci-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by customer name, ID (e.g. CUST004), UPI ID, or bank..."
                  aria-label="Search customers"
                />
              </div>

              <select
                className="ci-select"
                value={bankFilter}
                onChange={(e) => setBankFilter(e.target.value)}
                aria-label="Filter by bank"
              >
                <option value="ALL">All Banks ({bankOptions.length})</option>
                {bankOptions.map((bank) => (
                  <option key={bank} value={bank}>
                    {bank}
                  </option>
                ))}
              </select>

              <select
                className="ci-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort customers"
              >
                <option value="risk_desc">Sort: Highest Risk First</option>
                <option value="flagged_desc">Sort: Flagged Transactions (High → Low)</option>
                <option value="volume_desc">Sort: Total Volume (High → Low)</option>
                <option value="name_asc">Sort: Customer Name (A → Z)</option>
              </select>

              <div className="ci-view-toggle" role="group" aria-label="Directory view mode">
                <button
                  type="button"
                  className={`ci-view-btn ${viewMode === 'grid' ? 'active' : ''}`}
                  onClick={() => setViewMode('grid')}
                >
                  <LayoutGrid size={14} /> Grid
                </button>
                <button
                  type="button"
                  className={`ci-view-btn ${viewMode === 'table' ? 'active' : ''}`}
                  onClick={() => setViewMode('table')}
                >
                  <TableIcon size={14} /> Table
                </button>
              </div>
            </div>

            <div className="ci-toolbar-row" style={{ justifyContent: 'space-between' }}>
              <div className="ci-filter-chips">
                {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].map((level) => (
                  <button
                    key={level}
                    type="button"
                    className={`ci-chip ${riskFilter === level ? 'active' : ''}`}
                    onClick={() => setRiskFilter(level)}
                  >
                    {level === 'ALL'
                      ? `All Risks (${profiles.length})`
                      : `${level} (${riskCounts[level] || 0})`}
                  </button>
                ))}
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="ci-btn ci-btn-secondary ci-btn-sm"
                    onClick={clearFilters}
                  >
                    <RotateCcw size={12} /> Reset
                  </button>
                )}
              </div>

              <div style={{ fontSize: '12px', color: '#475569', fontWeight: 600 }}>
                Showing <strong>{filteredProfiles.length}</strong> of <strong>{profiles.length}</strong>{' '}
                customers
              </div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {filteredProfiles.length === 0 ? (
          <div
            className="ci-card"
            style={{ padding: '44px 24px', textAlign: 'center', color: '#64748b' }}
          >
            <ShieldAlert size={32} style={{ color: '#cbd5e1', margin: '0 auto 10px' }} />
            <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
              No matching customers found
            </div>
            <div style={{ fontSize: '13px', marginBottom: '14px' }}>
              Try adjusting your search query, risk filter, or bank filter.
            </div>
            <button type="button" className="ci-btn ci-btn-primary" onClick={clearFilters}>
              Clear All Filters
            </button>
          </div>
        ) : isMobile ? (
          /* Mobile Single-Column Customer Card List */
          <div className="ct-mobile-card-list">
            {filteredProfiles.map((p) => (
              <MobileCustomerCard
                key={p.customer_uuid}
                profile={p}
                onInvestigate={(prof) => onSelectCustomer(prof.customer_uuid)}
              />
            ))}
          </div>
        ) : viewMode === 'grid' ? (
          /* Desktop Grid View */
          <div className="ci-dir-grid">
            {filteredProfiles.map((p) => {
              const ctrl = p.controls || {};
              const anyCardBlocked =
                ctrl.credit_card_status === 'BLOCKED' || ctrl.debit_card_status === 'BLOCKED';
              const isFrozen = ctrl.account_status === 'FROZEN';
              const isReviewed = Boolean(ctrl.reviewed);

              return (
                <div
                  key={p.customer_uuid}
                  className={`ci-cust-card risk-${p.risk_level}`}
                  onClick={() => onSelectCustomer(p.customer_uuid)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCustomer(p.customer_uuid);
                    }
                  }}
                >
                  <div className="ci-cust-card-top">
                    <div style={{ minWidth: 0 }}>
                      <div className="ci-cust-name">{p.full_name}</div>
                      <div className="ci-cust-id">
                        {p.customer_uuid} · {p.upi_id}
                      </div>
                    </div>
                    <RiskBadge level={p.risk_level} />
                  </div>

                  <div className="ci-cust-meta">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Building2 size={13} style={{ color: '#94a3b8', flexShrink: 0 }} />
                      <span>
                        {p.bank_name}
                        {p.city ? ` · ${p.city}` : ''}
                      </span>
                    </div>
                  </div>

                  {(anyCardBlocked || isFrozen || isReviewed) && (
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {isFrozen && (
                        <span className="ci-badge ci-badge-purple">
                          <Zap size={10} /> Sim: Frozen
                        </span>
                      )}
                      {anyCardBlocked && (
                        <span className="ci-badge ci-badge-critical">
                          <Lock size={10} /> Sim: Card Blocked
                        </span>
                      )}
                      {isReviewed && (
                        <span className="ci-badge ci-badge-low">
                          <CheckCircle2 size={10} /> Reviewed
                        </span>
                      )}
                    </div>
                  )}

                  <div className="ci-cust-metrics">
                    <div>
                      <div className="ci-mini-metric-label">Heuristic Score</div>
                      <div
                        className="ci-mini-metric-val ci-mono"
                        style={{
                          color:
                            p.risk_level === 'CRITICAL'
                              ? '#B42318'
                              : p.risk_level === 'HIGH'
                                ? '#C2410C'
                                : '#0F172A',
                        }}
                      >
                        {p.heuristic_score ?? 0}/100
                      </div>
                    </div>
                    <div>
                      <div className="ci-mini-metric-label">Flagged Txns</div>
                      <div
                        className="ci-mini-metric-val"
                        style={{ color: p.anomaly_count > 0 ? '#B42318' : '#15803D' }}
                      >
                        {p.anomaly_count} / {p.txn_count}
                      </div>
                    </div>
                    <div>
                      <div className="ci-mini-metric-label">Total Volume</div>
                      <div className="ci-mini-metric-val ci-mono">{formatInr(p.total_amount)}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Desktop Table View */
          <div className="ci-card ci-table-wrap">
            <table className="ci-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>UPI ID</th>
                  <th>Bank</th>
                  <th>Risk Level</th>
                  <th>Heuristic Score</th>
                  <th>Flagged / Total</th>
                  <th>Suspicious Amount</th>
                  <th>Local Sim Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredProfiles.map((p) => {
                  const ctrl = p.controls || {};
                  const anyCardBlocked =
                    ctrl.credit_card_status === 'BLOCKED' || ctrl.debit_card_status === 'BLOCKED';
                  const isFrozen = ctrl.account_status === 'FROZEN';

                  return (
                    <tr
                      key={p.customer_uuid}
                      className={p.risk_level === 'CRITICAL' ? 'is-flagged' : ''}
                      style={{ cursor: 'pointer' }}
                      onClick={() => onSelectCustomer(p.customer_uuid)}
                    >
                      <td>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{p.full_name}</div>
                        <div className="ci-mono" style={{ fontSize: 11, color: '#64748b' }}>
                          {p.customer_uuid}
                        </div>
                      </td>
                      <td className="ci-mono" style={{ fontSize: 12 }}>
                        {p.upi_id}
                      </td>
                      <td>{p.bank_name}</td>
                      <td>
                        <RiskBadge level={p.risk_level} />
                      </td>
                      <td className="ci-mono" style={{ fontWeight: 700 }}>
                        {p.heuristic_score ?? 0}/100
                      </td>
                      <td>
                        <span
                          style={{
                            fontWeight: 700,
                            color: p.anomaly_count > 0 ? '#B42318' : '#15803D',
                          }}
                        >
                          {p.anomaly_count}
                        </span>{' '}
                        / {p.txn_count}
                      </td>
                      <td className="ci-mono" style={{ fontWeight: 600 }}>
                        {formatInr(p.suspicious_amount)}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          {isFrozen && <span className="ci-badge ci-badge-purple">Frozen</span>}
                          {anyCardBlocked && (
                            <span className="ci-badge ci-badge-critical">Card Blocked</span>
                          )}
                          {ctrl.reviewed && <span className="ci-badge ci-badge-low">Reviewed</span>}
                          {!isFrozen && !anyCardBlocked && !ctrl.reviewed && (
                            <span className="ci-badge ci-badge-neutral">Active</span>
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="ci-btn ci-btn-primary ci-btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectCustomer(p.customer_uuid);
                          }}
                        >
                          Investigate <ArrowUpRight size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mobile Directory Filter Sheet */}
      <MobileFilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="Filter Customers"
        subtitle={`Showing ${filteredProfiles.length} of ${profiles.length} accounts`}
        onReset={clearFilters}
        hasActiveFilters={hasActiveFilters}
      >
        <div className="ct-filter-field">
          <label htmlFor="m-dir-risk">Risk Classification</label>
          <select
            id="m-dir-risk"
            className="ct-select"
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
          >
            <option value="ALL">All Risk Levels ({profiles.length})</option>
            <option value="CRITICAL">Critical ({riskCounts.CRITICAL})</option>
            <option value="HIGH">High ({riskCounts.HIGH})</option>
            <option value="MEDIUM">Medium ({riskCounts.MEDIUM})</option>
            <option value="LOW">Low ({riskCounts.LOW})</option>
          </select>
        </div>

        <div className="ct-filter-field">
          <label htmlFor="m-dir-bank">Bank</label>
          <select
            id="m-dir-bank"
            className="ct-select"
            value={bankFilter}
            onChange={(e) => setBankFilter(e.target.value)}
          >
            <option value="ALL">All Banks ({bankOptions.length})</option>
            {bankOptions.map((bank) => (
              <option key={bank} value={bank}>
                {bank}
              </option>
            ))}
          </select>
        </div>

        <div className="ct-filter-field">
          <label htmlFor="m-dir-sort">Sort Order</label>
          <select
            id="m-dir-sort"
            className="ct-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="risk_desc">Highest Risk First</option>
            <option value="flagged_desc">Flagged Transactions (High → Low)</option>
            <option value="volume_desc">Total Volume (High → Low)</option>
            <option value="name_asc">Customer Name (A → Z)</option>
          </select>
        </div>
      </MobileFilterSheet>
    </div>
  );
}
