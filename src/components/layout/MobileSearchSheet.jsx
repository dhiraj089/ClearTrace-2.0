import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { getDashboardOverview } from '../../services/investigationService';
import { loadDataset } from '../../services/dataService';
import BottomSheet from '../ui/BottomSheet';

export default function MobileSearchSheet({ open, onClose }) {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [searchIndex, setSearchIndex] = useState({
    customers: [],
    transactions: [],
    merchants: [],
  });

  useEffect(() => {
    if (!open) return undefined;
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    return () => clearTimeout(timer);
  }, [open]);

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
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return { customers: [], transactions: [], merchants: [] };

    const customers = searchIndex.customers
      .filter((c) => `${c.customer_uuid} ${c.full_name} ${c.upi_id} ${c.bank_name}`.toLowerCase().includes(q))
      .slice(0, 5);

    const transactions = searchIndex.transactions
      .filter((t) =>
        `${t.transaction_uuid} ${t.upi_reference_id || ''} ${t.customer_name} ${t.merchant_name}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5);

    const merchants = searchIndex.merchants
      .filter((m) =>
        `${m.merchant_uuid} ${m.merchant_name} ${m.merchant_upi_id || ''} ${m.merchant_category || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 4);

    return { customers, transactions, merchants };
  }, [query, searchIndex]);

  const hasResults =
    results.customers.length > 0 ||
    results.transactions.length > 0 ||
    results.merchants.length > 0;

  const handleGo = (to) => {
    setQuery('');
    onClose();
    navigate(to);
  };

  const badgeClass = (sev) => {
    if (sev === 'CRITICAL') return 'ct-badge ct-badge-critical';
    if (sev === 'HIGH') return 'ct-badge ct-badge-high';
    if (sev === 'MEDIUM') return 'ct-badge ct-badge-medium';
    return 'ct-badge ct-badge-success';
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Global Search"
      subtitle="Customers, Transactions, UPI IDs & Merchants"
      fullHeight
    >
      <div className="ct-mobile-search-box">
        <Search size={17} className="ct-mobile-search-icon" />
        <input
          ref={inputRef}
          type="search"
          className="ct-mobile-search-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search customer, TXN ID, UPI ID or merchant..."
          aria-label="Global search"
        />
        {query && (
          <button
            type="button"
            className="ct-mobile-search-clear"
            onClick={() => setQuery('')}
            aria-label="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {query.trim().length < 2 ? (
        <div className="ct-mobile-search-hint">
          Enter at least 2 characters to search across local synthetic customers, transactions, UPI handles, and merchants (e.g. <code>CUST004</code>, <code>TXN063</code>, or <code>rahul</code>).
        </div>
      ) : !hasResults ? (
        <div className="ct-mobile-search-hint">
          No matching customers, transactions, or merchants found in the local dataset.
        </div>
      ) : (
        <div className="ct-mobile-search-results">
          {results.customers.length > 0 && (
            <div>
              <div className="ct-search-group-title">Customers</div>
              {results.customers.map((c) => (
                <button
                  key={c.customer_uuid}
                  type="button"
                  className="ct-mobile-search-item"
                  onClick={() => handleGo(`/customer_summary?cust_id=${c.customer_uuid}`)}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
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
                  className="ct-mobile-search-item"
                  onClick={() => handleGo(`/history?txn=${encodeURIComponent(t.transaction_uuid)}`)}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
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
                  className="ct-mobile-search-item"
                  onClick={() => handleGo(`/upi-graph?focus=${encodeURIComponent(m.merchant_name)}`)}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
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
        </div>
      )}
    </BottomSheet>
  );
}
