import { X, ExternalLink, ShieldAlert, CheckCircle2, ArrowRight } from 'lucide-react';
import { formatInrExact } from '../../utils/networkLayout';

function SeverityBadge({ severity, isFlagged }) {
  if (!isFlagged) {
    return (
      <span className="tn-badge tn-badge-normal">
        <CheckCircle2 size={12} /> NORMAL
      </span>
    );
  }
  const cls =
    severity === 'CRITICAL'
      ? 'tn-badge-critical'
      : severity === 'HIGH'
        ? 'tn-badge-high'
        : 'tn-badge-medium';
  return (
    <span className={`tn-badge ${cls}`}>
      <ShieldAlert size={12} /> {severity}
    </span>
  );
}

export default function TransactionDetailModal({ transaction, onClose, onInvestigateCustomer }) {
  if (!transaction) return null;

  const isCredit = transaction.transaction_type === 'CREDIT';
  const senderLabel = isCredit ? transaction.merchant_name : transaction.customer_name;
  const receiverLabel = isCredit ? transaction.customer_name : transaction.merchant_name;

  return (
    <div className="tn-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="tn-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="tn-modal-header">
          <div>
            <div className="tn-modal-eyebrow">TRANSACTION RECORD · SYNTHETIC DATASET</div>
            <h3 className="tn-modal-title">{transaction.transaction_uuid}</h3>
          </div>
          <button
            type="button"
            className="tn-icon-btn"
            onClick={onClose}
            aria-label="Close transaction details"
          >
            <X size={18} />
          </button>
        </div>

        <div className="tn-modal-body">
          {/* Amount & Risk Summary */}
          <div className="tn-modal-hero">
            <div>
              <div className="tn-field-label">Transaction Amount</div>
              <div
                className="tn-modal-amount"
                style={{ color: transaction.is_flagged ? '#B42318' : '#0F172A' }}
              >
                {formatInrExact(transaction.transaction_amount)}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <SeverityBadge severity={transaction.severity} isFlagged={transaction.is_flagged} />
              <span className="tn-mono-muted">
                {transaction.transaction_status} · {transaction.transaction_mode} ({transaction.transaction_type})
              </span>
            </div>
          </div>

          {/* Money Flow Strip */}
          <div className="tn-flow-strip">
            <div className="tn-flow-party">
              <span className="tn-field-label">Sender</span>
              <strong>{senderLabel}</strong>
            </div>
            <ArrowRight size={18} style={{ color: transaction.is_flagged ? '#B42318' : '#64748B', flexShrink: 0 }} />
            <div className="tn-flow-party" style={{ textAlign: 'right' }}>
              <span className="tn-field-label">Receiver</span>
              <strong>{receiverLabel}</strong>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="tn-meta-grid">
            <div>
              <div className="tn-field-label">Timestamp</div>
              <div className="tn-field-val tn-mono">{transaction.transaction_timestamp}</div>
            </div>
            <div>
              <div className="tn-field-label">UPI Reference ID</div>
              <div className="tn-field-val tn-mono">{transaction.upi_reference_id || '—'}</div>
            </div>
            <div>
              <div className="tn-field-label">Customer ID</div>
              <div className="tn-field-val tn-mono">{transaction.customer_uuid}</div>
            </div>
            <div>
              <div className="tn-field-label">Customer UPI</div>
              <div className="tn-field-val tn-mono">{transaction.customer_upi || '—'}</div>
            </div>
            <div>
              <div className="tn-field-label">Location</div>
              <div className="tn-field-val">{transaction.transaction_location || '—'}</div>
            </div>
            <div>
              <div className="tn-field-label">UPI App</div>
              <div className="tn-field-val">{transaction.customer_upi_app || '—'}</div>
            </div>
            <div>
              <div className="tn-field-label">Device ID</div>
              <div className="tn-field-val tn-mono">{transaction.customer_device_id || '—'}</div>
            </div>
            <div>
              <div className="tn-field-label">IP Address</div>
              <div className="tn-field-val tn-mono">{transaction.customer_ip_address || '—'}</div>
            </div>
          </div>

          {/* Triggered Anomaly Rules */}
          <div className="tn-rules-section">
            <div className="tn-field-label" style={{ marginBottom: 8 }}>
              Triggered Anomaly Rules ({transaction.triggered_rules?.length || 0})
            </div>
            {transaction.triggered_rules && transaction.triggered_rules.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {transaction.triggered_rules.map((rule, idx) => (
                  <div key={`${rule.type}-${idx}`} className="tn-rule-item">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span className="tn-rule-code">{rule.type.replace(/_/g, ' ')}</span>
                      <span
                        className={`tn-badge ${
                          rule.severity === 'CRITICAL'
                            ? 'tn-badge-critical'
                            : rule.severity === 'HIGH'
                              ? 'tn-badge-high'
                              : 'tn-badge-medium'
                        }`}
                      >
                        {rule.severity}
                      </span>
                    </div>
                    <div className="tn-rule-detail">{rule.detail}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="tn-clean-box">
                No deterministic anomaly rules triggered for this transaction.
              </div>
            )}
          </div>
        </div>

        <div className="tn-modal-footer">
          <button type="button" className="tn-btn-secondary" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="tn-btn-primary"
            onClick={() => {
              onClose();
              onInvestigateCustomer(transaction.customer_uuid);
            }}
          >
            <ExternalLink size={14} /> Investigate Customer
          </button>
        </div>
      </div>
    </div>
  );
}
