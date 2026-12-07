import { Building2, ArrowUpRight, Lock, Snowflake, CheckCircle2 } from 'lucide-react';
import { RiskBadge } from './index';

const formatCurrency = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val || 0);

export default function MobileCustomerCard({
  profile,
  onInvestigate,
  extraActions,
}) {
  if (!profile) return null;
  const p = profile;
  const ctrl = p.controls || {};
  const anyCardBlocked =
    ctrl.credit_card_status === 'BLOCKED' || ctrl.debit_card_status === 'BLOCKED';
  const isFrozen = ctrl.account_status === 'FROZEN';
  const isReviewed = Boolean(ctrl.reviewed);

  return (
    <article
      className={`ct-mobile-card ct-mobile-customer-card risk-${p.risk_level || 'LOW'}`}
      onClick={() => onInvestigate?.(p)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onInvestigate?.(p);
        }
      }}
      aria-label={`Investigate customer ${p.full_name}, ${p.risk_level} risk`}
    >
      <div className="ct-mobile-card-top">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="ct-mobile-card-title">{p.full_name}</div>
          <div className="ct-mobile-card-sub ct-mono">
            {p.customer_uuid} · {p.upi_id}
          </div>
        </div>
        <RiskBadge level={p.risk_level} />
      </div>

      <div className="ct-mobile-card-meta-row">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <Building2 size={13} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
          <span>
            {p.bank_name}
            {p.city || p.primary_location ? ` · ${p.city || p.primary_location}` : ''}
          </span>
        </span>
      </div>

      {(isFrozen || anyCardBlocked || isReviewed) && (
        <div className="ct-mobile-card-badges">
          {isFrozen && (
            <span className="ct-badge ct-badge-info">
              <Snowflake size={11} /> Frozen (Sim)
            </span>
          )}
          {anyCardBlocked && (
            <span className="ct-badge ct-badge-critical-soft">
              <Lock size={11} /> Card Blocked (Sim)
            </span>
          )}
          {isReviewed && (
            <span className="ct-badge ct-badge-success">
              <CheckCircle2 size={11} /> Reviewed
            </span>
          )}
        </div>
      )}

      <div className="ct-mobile-cust-metrics">
        <div>
          <div className="ct-mobile-metric-label">Flagged</div>
          <div
            className="ct-mobile-metric-val ct-tabular"
            style={{ color: p.anomaly_count > 0 ? 'var(--color-fraud-red)' : 'var(--color-success-text)' }}
          >
            {p.anomaly_count}
            {p.txn_count ? ` / ${p.txn_count}` : ''}
          </div>
        </div>
        <div>
          <div className="ct-mobile-metric-label">Score</div>
          <div className="ct-mobile-metric-val ct-mono">
            {p.heuristic_score !== undefined ? `${p.heuristic_score}/100` : `${p.risk_score}/10`}
          </div>
        </div>
        <div>
          <div className="ct-mobile-metric-label">Volume</div>
          <div className="ct-mobile-metric-val ct-tabular">{formatCurrency(p.total_amount)}</div>
        </div>
      </div>

      <div className="ct-mobile-card-footer" style={{ paddingTop: '10px', borderTop: '1px solid var(--color-divider)' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', flex: 1 }}>
          {extraActions}
        </div>
        <button
          type="button"
          className="ct-btn ct-btn-primary ct-btn-sm ct-mobile-action-btn"
          onClick={(e) => {
            e.stopPropagation();
            onInvestigate?.(p);
          }}
        >
          View Investigation <ArrowUpRight size={13} />
        </button>
      </div>
    </article>
  );
}
