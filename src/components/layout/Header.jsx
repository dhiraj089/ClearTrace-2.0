import { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search, X, Menu, ChevronRight, Database } from 'lucide-react';
import ClearTraceLogo from '../branding/ClearTraceLogo';
import { getDashboardOverview } from '../../services/investigationService';
import { loadDataset } from '../../services/dataService';

const PAGE_TITLES = {
  '/': 'Dashboard',
  '/history': 'Transaction History',
  '/customer_summary': 'Customer Investigation',
  '/investigate': 'Customer Investigation',
  '/upi-graph': 'Transaction Network',
  '/transaction-network': 'Transaction Network',
  '/cheques': 'Cheque Intelligence',
  '/chatbot': 'Investigation Assistant',
};

export default function Header({ onOpenMobileNav }) {
  const location = useLocation();
  const navigate = useNavigate();
  const pageTitle = PAGE_TITLES[location.pathname] || 'Not Found';

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [searchIndex, setSearchIndex] = useState({
    customers: [],
    transactions: [],
    merchants: [],
  });

  const inputRef = useRef(null);
  const wrapRef = useRef(null);

  // Load local dataset index once for instant global search
  useEffect(() => {
    let active = true;
    Promise.all([getDashboardOverview(), loadDataset()])
      .then(([overview, dataset]) => {
        if (!active) return;
        setSearchIndex({
          customers: overview.customer_profiles || [],
          transactions: overview.all_enriched_transactions || [],
          merchants: dataset.merchants || [],
        });
      })
      .catch((err) => {
        console.error('Global search index load failed:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K to focus global search
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Close dropdown on outside click
  useEffect(() => {
    const onMouseDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return { customers: [], transactions: [], merchants: [] };

    const customers = searchIndex.customers
      .filter((c) => {
        const hay = `${c.customer_uuid} ${c.full_name} ${c.upi_id} ${c.bank_name}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 4);

    const transactions = searchIndex.transactions
      .filter((t) => {
        const hay = `${t.transaction_uuid} ${t.upi_reference_id || ''} ${t.customer_name} ${t.merchant_name}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 4);

    const merchants = searchIndex.merchants
      .filter((m) => {
        const hay = `${m.merchant_uuid} ${m.merchant_name} ${m.merchant_upi_id || ''} ${m.merchant_category || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 3);

    return { customers, transactions, merchants };
  }, [query, searchIndex]);

  const hasResults =
    results.customers.length > 0 ||
    results.transactions.length > 0 ||
    results.merchants.length > 0;

  const handleNavigate = (to) => {
    setOpen(false);
    setQuery('');
    navigate(to);
  };

  const badgeClass = (sev) => {
    if (sev === 'CRITICAL') return 'ct-badge ct-badge-critical';
    if (sev === 'HIGH') return 'ct-badge ct-badge-high';
    if (sev === 'MEDIUM') return 'ct-badge ct-badge-medium';
    return 'ct-badge ct-badge-success';
  };

  return (
    <header className="ct-header">
      {/* Left: Mobile trigger + Breadcrumb */}
      <div className="ct-header-left">
        <button
          type="button"
          className="ct-mobile-menu-btn"
          onClick={onOpenMobileNav}
          aria-label="Open navigation menu"
        >
          <Menu size={18} />
        </button>

        <nav className="ct-breadcrumb" aria-label="Breadcrumb">
          <span className="ct-breadcrumb-root ct-header-brand-crumb">
            <ClearTraceLogo variant="symbol" height={18} decorative />
            <span>ClearTrace</span>
          </span>
          <ChevronRight size={14} className="ct-breadcrumb-sep" />
          <span className="ct-breadcrumb-current">{pageTitle}</span>
        </nav>
      </div>

      {/* Center: Global Search */}
      <div className="ct-global-search" ref={wrapRef}>
        <Search size={15} className="ct-global-search-icon" />
        <input
          ref={inputRef}
          type="text"
          className="ct-global-search-input"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Search customer, transaction ID, UPI ID or merchant..."
          aria-label="Global search across customers, transactions, UPI IDs, and merchants"
        />
        {query ? (
          <button
            type="button"
            className="ct-search-clear-btn"
            onClick={() => setQuery('')}
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        ) : (
          <span className="ct-kbd-hint" aria-hidden="true">
            Ctrl + K
          </span>
        )}

        {open && query.trim().length >= 2 && (
          <div className="ct-search-dropdown" role="listbox" aria-label="Search results">
            {!hasResults ? (
              <div style={{ padding: '16px 12px', textAlign: 'center', fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                No matching customers, transactions, or merchants in local dataset.
              </div>
            ) : (
              <>
                {results.customers.length > 0 && (
                  <div>
                    <div className="ct-search-group-title">Customers</div>
                    {results.customers.map((c) => (
                      <button
                        key={c.customer_uuid}
                        type="button"
                        className="ct-search-item"
                        onClick={() => handleNavigate(`/customer_summary?cust_id=${c.customer_uuid}`)}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="ct-search-item-title">{c.full_name}</div>
                          <div className="ct-search-item-sub">
                            {c.customer_uuid} · {c.upi_id}
                          </div>
                        </div>
                        <span className={badgeClass(c.risk_level)}>{c.risk_level}</span>
                      </button>
                    ))}
                  </div>
                )}

                {results.transactions.length > 0 && (
                  <div>
                    <div className="ct-search-group-title">Transactions</div>
                    {results.transactions.map((t) => (
                      <button
                        key={t.transaction_uuid}
                        type="button"
                        className="ct-search-item"
                        onClick={() => handleNavigate(`/history?txn=${encodeURIComponent(t.transaction_uuid)}`)}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="ct-search-item-title ct-mono">
                            {t.transaction_uuid} · ₹{Number(t.transaction_amount || 0).toLocaleString('en-IN')}
                          </div>
                          <div className="ct-search-item-sub">
                            {t.customer_name} → {t.merchant_name}
                          </div>
                        </div>
                        <span className={badgeClass(t.is_flagged ? t.severity : 'LOW')}>
                          {t.is_flagged ? t.severity : 'Normal'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {results.merchants.length > 0 && (
                  <div>
                    <div className="ct-search-group-title">Merchants</div>
                    {results.merchants.map((m) => (
                      <button
                        key={m.merchant_uuid}
                        type="button"
                        className="ct-search-item"
                        onClick={() => handleNavigate(`/upi-graph?focus=${encodeURIComponent(m.merchant_name)}`)}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div className="ct-search-item-title">{m.merchant_name}</div>
                          <div className="ct-search-item-sub">
                            {m.merchant_uuid} · {m.merchant_upi_id}
                          </div>
                        </div>
                        <span className="ct-badge ct-badge-neutral">Merchant</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Right: Local Demo Indicator + Officer Profile */}
      <div className="ct-header-right">
        <div className="ct-demo-badge" title="All data and actions run locally in your browser using synthetic records">
          <Database size={13} style={{ color: 'var(--color-info-text)' }} />
          <span>Local Demo</span>
        </div>

        <div className="ct-header-divider" aria-hidden="true" />

        <div className="ct-officer-profile">
          <span className="ct-officer-label">
            Officer: <span className="ct-officer-name">D. JADHAV</span>
          </span>
          <div className="ct-officer-avatar" aria-label="Officer D. Jadhav">
            D
          </div>
        </div>
      </div>
    </header>
  );
}
