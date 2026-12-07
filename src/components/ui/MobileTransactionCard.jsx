import { ChevronRight, ArrowUpRight } from 'lucide-react';
import { RiskBadge, TxnStatusBadge } from './index';

const formatCurrencyExact = (val) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val || 0);

export default function MobileTransactionCard({
  transaction,
  onSelect,
  onInvestigate,
  showCustomer = true,
  isSelected = false,
}) {
  if (!transaction) return null;
  const t = transaction;
  const ruleCount = t.triggered_rules?.length || 0;

  return (
    <article
      className={`ct-mobile-card ${t.is_flagged ? 'is-flagged' : ''} ${isSelected ? 'is-selected' : ''}`}
      onClick={() => onSelect?.(t)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(t);
        }
      }}
      aria-label={`Transaction ${t.transaction_uuid} for ${formatCurrencyExact(t.transaction_amount)}`}
    >
      <div className="ct-mobile-card-top">
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="ct-mobile-card-title">
            {showCustomer ? t.customer_name : t.merchant_name}
          </div>
          <div className="ct-mobile-card-sub ct-mono">
            {t.transaction_uuid}
            {showCustomer && t.merchant_name ? ` · ${t.merchant_name}` : ''}
          </div>
        </div>
        <div className="ct-mobile-card-amount ct-tabular" style={{ color: t.is_flagged ? 'var(--color-fraud-red)' : 'var(--color-text-primary)' }}>
          {formatCurrencyExact(t.transaction_amount)}
        </div>
      </div>

      <div className="ct-mobile-card-meta-row">
        <span className="ct-mono ct-mobile-card-date">{t.transaction_timestamp}</span>
        {t.transaction_location && (
          <span className="ct-mobile-card-loc">{t.transaction_location}</span>
        )}
      </div>

      <div className="ct-mobile-card-footer">
        <div className="ct-mobile-card-badges">
          <RiskBadge
            level={t.is_flagged ? t.severity : 'NORMAL'}
            score={t.is_flagged ? t.risk_score : undefined}
          />
          {t.transaction_status && <TxnStatusBadge status={t.transaction_status} />}
          {ruleCount > 0 && (
            <span className="ct-badge ct-badge-critical-soft">
              {ruleCount} rule{ruleCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="ct-mobile-card-actions">
          {onInvestigate && t.customer_uuid ? (
            <button
              type="button"
              className="ct-btn ct-btn-primary ct-btn-sm ct-mobile-action-btn"
              onClick={(e) => {
                e.stopPropagation();
                onInvestigate(t);
              }}
            >
              Investigate <ArrowUpRight size={13} />
            </button>
          ) : (
            <span className="ct-mobile-card-chevron" aria-hidden="true">
              <ChevronRight size={16} />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
