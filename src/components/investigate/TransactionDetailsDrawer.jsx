import { useEffect } from 'react';
import { X, ShieldAlert, CheckCircle2, Cpu, Globe, MapPin, Store } from 'lucide-react';
import useViewport from '../../hooks/useViewport';
import BottomSheet from '../ui/BottomSheet';

function formatInr(val) {
  return (
    '₹' +
    Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export default function TransactionDetailsDrawer({ transaction, customer, onClose }) {
  const { isMobile } = useViewport();

  useEffect(() => {
    if (!transaction || isMobile) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [transaction, onClose, isMobile]);

  if (!transaction) return null;

  const rules = transaction.triggered_rules || [];
  const deviceMismatch =
    customer &&
    String(transaction.customer_device_id || '') !== String(customer.registered_device_id || '');
  const ipMismatch =
    customer &&
    String(transaction.customer_ip_address || '') !== String(customer.registered_ip_address || '');

  const bodyContent = (
    <>
          {/* Amount & Core Metadata */}
          <div
            style={{
              background: transaction.is_flagged ? '#FDE8E7' : '#F8FAFC',
              border: `1px solid ${transaction.is_flagged ? '#F5C2BF' : '#D9E2EC'}`,
              borderRadius: '10px',
              padding: '14px 16px',
            }}
          >
            <div className="ci-field-label">Transaction Amount ({transaction.currency || 'INR'})</div>
            <div
              className="ci-mono"
              style={{
                fontSize: '24px',
                fontWeight: 800,
                color: transaction.is_flagged ? '#B42318' : '#0F172A',
              }}
            >
              {formatInr(transaction.transaction_amount)}
            </div>
            <div className="ci-mono" style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
              {transaction.transaction_timestamp} · {transaction.transaction_type} via{' '}
              {transaction.transaction_mode}
            </div>
          </div>

          {/* Core Transaction Fields */}
          <div>
            <div className="ci-field-label" style={{ marginBottom: '8px' }}>
              Transaction Record
            </div>
            <div className="ci-kv-grid">
              <div>
                <div className="ci-field-label">UPI Reference ID</div>
                <div className="ci-field-val ci-mono" style={{ fontSize: '12px' }}>
                  {transaction.upi_reference_id || '—'}
                </div>
              </div>
              <div>
                <div className="ci-field-label">UPI App</div>
                <div className="ci-field-val">{transaction.customer_upi_app || '—'}</div>
              </div>
              <div>
                <div className="ci-field-label">Response Latency</div>
                <div className="ci-field-val ci-mono">
                  {transaction.response_latency_ms != null
                    ? `${transaction.response_latency_ms} ms`
                    : '—'}
                </div>
              </div>
              <div>
                <div className="ci-field-label">Failure Reason</div>
                <div className="ci-field-val">{transaction.failure_reason || 'None'}</div>
              </div>
            </div>
          </div>

          {/* Merchant Info */}
          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
            <div
              className="ci-field-label"
              style={{ marginBottom: '8px', display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <Store size={12} /> Merchant Details
            </div>
            <div className="ci-kv-grid">
              <div>
                <div className="ci-field-label">Merchant Name</div>
                <div className="ci-field-val">{transaction.merchant_name}</div>
              </div>
              <div>
                <div className="ci-field-label">Merchant ID</div>
                <div className="ci-field-val ci-mono">{transaction.merchant_uuid}</div>
              </div>
              <div>
                <div className="ci-field-label">Merchant VPA</div>
                <div className="ci-field-val ci-mono" style={{ fontSize: '12px' }}>
                  {transaction.merchant_vpa || '—'}
                </div>
              </div>
              <div>
                <div className="ci-field-label">Category</div>
                <div className="ci-field-val">{transaction.merchant_category || '—'}</div>
              </div>
            </div>
          </div>

          {/* Device, Network & Location Telemetry */}
          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
            <div className="ci-field-label" style={{ marginBottom: '8px' }}>
              Observed Telemetry vs. Customer Baseline
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="ci-evidence-compare">
                <div>
                  <div className="ci-compare-label">
                    <Cpu size={10} style={{ display: 'inline', marginRight: 4 }} />
                    Registered Device
                  </div>
                  <div className="ci-compare-val">
                    {customer?.registered_device_id || '—'}
                  </div>
                </div>
                <div>
                  <div className="ci-compare-label">Observed Device</div>
                  <div className={`ci-compare-val ${deviceMismatch ? 'observed' : ''}`}>
                    {transaction.customer_device_id || '—'}
                    {transaction.customer_device_model ? ` (${transaction.customer_device_model})` : ''}
                  </div>
                </div>
              </div>

              <div className="ci-evidence-compare">
                <div>
                  <div className="ci-compare-label">
                    <Globe size={10} style={{ display: 'inline', marginRight: 4 }} />
                    Registered IP
                  </div>
                  <div className="ci-compare-val">{customer?.registered_ip_address || '—'}</div>
                </div>
                <div>
                  <div className="ci-compare-label">Observed IP</div>
                  <div className={`ci-compare-val ${ipMismatch ? 'observed' : ''}`}>
                    {transaction.customer_ip_address || '—'}
                  </div>
                </div>
              </div>

              <div className="ci-evidence-compare">
                <div>
                  <div className="ci-compare-label">
                    <MapPin size={10} style={{ display: 'inline', marginRight: 4 }} />
                    Home Branch / City
                  </div>
                  <div className="ci-compare-val">
                    {customer?.home_branch || customer?.city || '—'}
                  </div>
                </div>
                <div>
                  <div className="ci-compare-label">Transaction Location</div>
                  <div className="ci-compare-val">{transaction.transaction_location || '—'}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Anomaly Evidence List */}
          <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '12px' }}>
            <div
              className="ci-field-label"
              style={{ marginBottom: '8px', display: 'flex', alignItems: 'center', gap: 5 }}
            >
              <ShieldAlert size={13} color={rules.length > 0 ? '#B42318' : '#15803D'} />
              Triggered Anomaly Evidence ({rules.length})
            </div>

            {rules.length === 0 ? (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  color: '#166534',
                  fontSize: '12.5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <CheckCircle2 size={16} />
                No anomaly rules were triggered for this transaction.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {rules.map((r, idx) => (
                  <div
                    key={`${r.type}-${idx}`}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      border: '1px solid #fecaca',
                      background: '#fffafa',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <strong style={{ fontSize: '13px', color: '#0f172a' }}>
                        {r.label || r.type.replace(/_/g, ' ')}
                      </strong>
                      <span
                        className={`ci-badge ${
                          r.severity === 'CRITICAL'
                            ? 'ci-badge-critical'
                            : r.severity === 'HIGH'
                              ? 'ci-badge-high'
                              : 'ci-badge-medium'
                        }`}
                      >
                        {r.severity} (Weight {r.weight || 1})
                      </span>
                    </div>
                    <div className="ci-evidence-compare">
                      <div>
                        <div className="ci-compare-label">Expected</div>
                        <div className="ci-compare-val">{r.expected_value || '—'}</div>
                      </div>
                      <div>
                        <div className="ci-compare-label">Observed</div>
                        <div className="ci-compare-val observed">{r.observed_value || '—'}</div>
                      </div>
                    </div>
                    <div style={{ fontSize: '12px', color: '#334155' }}>
                      {r.explanation || r.detail}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
    </>
  );

  if (isMobile) {
    return (
      <BottomSheet
        open={Boolean(transaction)}
        onClose={onClose}
        title={transaction.transaction_uuid}
        subtitle={`${transaction.is_flagged ? `${transaction.severity} RISK` : 'NORMAL'} · ${transaction.transaction_status}`}
        fullHeight
      >
        {bodyContent}
      </BottomSheet>
    );
  }

  return (
    <div
      className="ci-drawer-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Transaction details for ${transaction.transaction_uuid}`}
    >
      <div className="ci-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="ci-drawer-header">
          <div>
            <div
              className="ci-mono"
              style={{ fontSize: '11px', color: '#2563A6', fontWeight: 600, letterSpacing: '0.04em' }}
            >
              TRANSACTION EVIDENCE INSPECTOR
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a', margin: '3px 0 4px' }}>
              {transaction.transaction_uuid}
            </h3>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
              <span
                className={`ci-badge ${
                  transaction.severity === 'CRITICAL'
                    ? 'ci-badge-critical'
                    : transaction.severity === 'HIGH'
                      ? 'ci-badge-high'
                      : transaction.severity === 'MEDIUM'
                        ? 'ci-badge-medium'
                        : 'ci-badge-normal'
                }`}
              >
                {transaction.is_flagged ? `${transaction.severity} RISK` : 'NORMAL'}
              </span>
              <span className="ci-badge ci-badge-neutral">
                {transaction.transaction_status}
              </span>
              {transaction.is_international && (
                <span className="ci-badge ci-badge-medium">INTERNATIONAL</span>
              )}
            </div>
          </div>
          <button
            type="button"
            className="ci-btn ci-btn-secondary ci-btn-sm"
            onClick={onClose}
            aria-label="Close transaction details"
          >
            <X size={16} />
          </button>
        </div>
        <div className="ci-drawer-body">{bodyContent}</div>
      </div>
    </div>
  );
}
