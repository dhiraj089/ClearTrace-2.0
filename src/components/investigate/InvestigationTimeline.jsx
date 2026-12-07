import { useMemo, useState } from 'react';
import { Clock, ShieldAlert, ArrowUpDown } from 'lucide-react';

function formatInr(val) {
  return (
    '₹' +
    Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export default function InvestigationTimeline({
  transactions = [],
  actionHistory = [],
  notes = [],
  onInspectTransaction,
}) {
  const [filterKind, setFilterKind] = useState('ALL');
  const [sortOrder, setSortOrder] = useState('desc');

  const events = useMemo(() => {
    const items = [];

    // 1. Actual customer transactions (normal & suspicious with triggered anomalies)
    for (const t of transactions) {
      const isSuspicious = Boolean(t.is_flagged);
      items.push({
        id: `txn-${t.transaction_uuid}`,
        timestamp: t.transaction_timestamp || '',
        kind: isSuspicious ? 'suspicious' : 'transaction',
        categoryLabel: isSuspicious ? `SUSPICIOUS TXN (${t.severity})` : 'TRANSACTION',
        title: `${t.transaction_uuid} · ${formatInr(t.transaction_amount)} at ${t.merchant_name}`,
        subtitle: `${t.transaction_type} via ${t.transaction_mode} · ${t.transaction_location} · Status: ${t.transaction_status}`,
        rules: t.triggered_rules || [],
        transaction: t,
      });
    }

    // 2. Recorded local investigation actions (card block/unblock, freeze/unfreeze, review status)
    // Skip INVESTIGATION_NOTE entries here because notes are rendered directly from `notes`
    for (const a of actionHistory) {
      if (a.type === 'INVESTIGATION_NOTE') continue;
      const isReview =
        a.type === 'MARK_REVIEWED' ||
        a.type === 'REOPEN_REVIEW' ||
        a.type === 'CASE_STATUS_UPDATE';
      items.push({
        id: `act-${a.id}`,
        timestamp: a.timestamp || '',
        kind: isReview ? 'review' : 'action',
        categoryLabel: isReview ? 'REVIEW STATUS' : 'LOCAL SIM ACTION',
        title: a.detail || a.type,
        subtitle: a.reason ? `Reason: ${a.reason}` : `Recorded local action (${a.type})`,
        rules: [],
        transaction: null,
      });
    }

    // 3. Recorded officer investigation notes
    for (const n of notes) {
      items.push({
        id: `note-${n.id}`,
        timestamp: n.created_at || '',
        kind: 'note',
        categoryLabel: 'INVESTIGATION NOTE',
        title: n.text,
        subtitle: `Logged by ${n.author || 'Officer D. Jadhav'} (browser storage)`,
        rules: [],
        transaction: null,
      });
    }

    const filtered = items.filter((ev) => {
      if (filterKind === 'ALL') return true;
      if (filterKind === 'SUSPICIOUS') return ev.kind === 'suspicious';
      if (filterKind === 'TRANSACTIONS') return ev.kind === 'transaction' || ev.kind === 'suspicious';
      if (filterKind === 'ACTIONS')
        return ev.kind === 'action' || ev.kind === 'note' || ev.kind === 'review';
      return true;
    });

    filtered.sort((a, b) => {
      const cmp = String(a.timestamp).localeCompare(String(b.timestamp));
      return sortOrder === 'desc' ? -cmp : cmp;
    });

    return filtered;
  }, [transactions, actionHistory, notes, filterKind, sortOrder]);

  return (
    <section className="ci-card" id="section-timeline">
      <div className="ci-section-header">
        <div>
          <h2 className="ci-section-title">
            <Clock size={17} color="#142B45" />
            Investigation Timeline ({events.length} Events)
          </h2>
          <p className="ci-section-subtitle">
            Chronological sequence of actual dataset transactions, triggered anomalies, recorded
            local actions, and officer notes.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div className="ci-filter-chips">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'SUSPICIOUS', label: 'Suspicious Only' },
              { id: 'TRANSACTIONS', label: 'Transactions' },
              { id: 'ACTIONS', label: 'Local Actions & Notes' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`ci-chip ${filterKind === f.id ? 'active' : ''}`}
                onClick={() => setFilterKind(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="ci-btn ci-btn-secondary ci-btn-sm"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
          >
            <ArrowUpDown size={12} /> {sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}
          </button>
        </div>
      </div>

      <div className="ci-section-body" style={{ maxHeight: '460px', overflowY: 'auto' }}>
        {events.length === 0 ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748b', fontSize: '13px' }}>
            No timeline events match this filter.
          </div>
        ) : (
          <div className="ci-timeline">
            {events.map((ev) => {
              const badgeCls =
                ev.kind === 'suspicious'
                  ? 'ci-badge-critical'
                  : ev.kind === 'action'
                    ? 'ci-badge-purple'
                    : ev.kind === 'review'
                      ? 'ci-badge-low'
                      : ev.kind === 'note'
                        ? 'ci-badge-medium'
                        : 'ci-badge-neutral';

              return (
                <div key={ev.id} className="ci-timeline-item">
                  <div className={`ci-timeline-dot kind-${ev.kind}`} />
                  <div
                    className={`ci-timeline-card ${ev.transaction ? 'clickable' : ''}`}
                    onClick={() => ev.transaction && onInspectTransaction(ev.transaction)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span className={`ci-badge ${badgeCls}`}>{ev.categoryLabel}</span>
                      <span className="ci-mono" style={{ fontSize: '11.5px', color: '#64748b' }}>
                        {ev.timestamp}
                      </span>
                    </div>

                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                      {ev.title}
                    </div>
                    <div style={{ fontSize: '12px', color: '#475569' }}>{ev.subtitle}</div>

                    {ev.rules.length > 0 && (
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginTop: '4px' }}>
                        {ev.rules.map((r, i) => (
                          <span
                            key={`${r.type}-${i}`}
                            className={`ci-badge ${
                              r.severity === 'CRITICAL'
                                ? 'ci-badge-critical'
                                : r.severity === 'HIGH'
                                  ? 'ci-badge-high'
                                  : 'ci-badge-medium'
                            }`}
                          >
                            <ShieldAlert size={10} />
                            {r.label || r.type.replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
