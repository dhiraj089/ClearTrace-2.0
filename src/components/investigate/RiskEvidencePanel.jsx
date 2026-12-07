import { useMemo, useState } from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import { FRAUD_RULES_CATALOG } from '../../services/fraudDetection';

function SeverityBadge({ severity }) {
  const cls =
    severity === 'CRITICAL'
      ? 'ci-badge-critical'
      : severity === 'HIGH'
        ? 'ci-badge-high'
        : severity === 'MEDIUM'
          ? 'ci-badge-medium'
          : 'ci-badge-low';
  return <span className={`ci-badge ${cls}`}>{severity}</span>;
}

export default function RiskEvidencePanel({
  evidenceItems = [],
  ruleCounts = {},
  onInspectTransaction,
}) {
  const [selectedRule, setSelectedRule] = useState('ALL');

  const filteredEvidence = useMemo(() => {
    if (selectedRule === 'ALL') return evidenceItems;
    return evidenceItems.filter((item) => item.type === selectedRule);
  }, [evidenceItems, selectedRule]);

  return (
    <section className="ci-card ci-card-accent" id="section-evidence">
      <div className="ci-section-header">
        <div>
          <h2 className="ci-section-title">
            <ShieldAlert size={17} color="#B42318" />
            Risk Evidence Breakdown ({evidenceItems.length} Triggered Rule Instance
            {evidenceItems.length === 1 ? '' : 's'})
          </h2>
          <p className="ci-section-subtitle">
            Deterministic evaluation across all six ClearTrace fraud detection rules. Click any
            evidence card to inspect the underlying transaction.
          </p>
        </div>
        {selectedRule !== 'ALL' && (
          <button
            type="button"
            className="ci-btn ci-btn-secondary ci-btn-sm"
            onClick={() => setSelectedRule('ALL')}
          >
            Show All Rules ({evidenceItems.length})
          </button>
        )}
      </div>

      <div className="ci-section-body">
        {/* Suspicious Indicators vs Confirmed Fraud Clarification */}
        <div className="ci-disclaimer">
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>Suspicious Indicators vs. Confirmed Fraud:</strong> Triggered rules below are{' '}
            <em>deterministic suspicious indicators</em> computed from dataset fields (device, IP,
            amount, balance, location, and timing). They highlight anomalies for investigator review
            and do <strong>not</strong> by themselves confirm fraud.
          </div>
        </div>

        {/* Six-Rule Coverage Strip */}
        <div className="ci-rules-strip">
          {FRAUD_RULES_CATALOG.map((rule) => {
            const count = ruleCounts[rule.code] || 0;
            const isSelected = selectedRule === rule.code;
            return (
              <button
                key={rule.code}
                type="button"
                className={`ci-rule-pill ${count > 0 ? 'triggered' : ''} ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedRule((prev) => (prev === rule.code ? 'ALL' : rule.code))}
                title={rule.description}
              >
                <div className="ci-rule-pill-name">{rule.label}</div>
                <div className="ci-rule-pill-meta">
                  <span style={{ fontWeight: 700, color: count > 0 ? '#B42318' : '#15803D' }}>
                    {count > 0 ? `${count} hit${count > 1 ? 's' : ''}` : '0 hits'}
                  </span>
                  <span className="ci-mono" style={{ fontSize: 10 }}>
                    {rule.severity}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Evidence Cards */}
        {evidenceItems.length === 0 ? (
          <div
            style={{
              padding: '24px',
              borderRadius: '10px',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              color: '#166534',
            }}
          >
            <CheckCircle2 size={22} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                No Anomaly Rules Triggered
              </div>
              <div style={{ fontSize: '12.5px', opacity: 0.9 }}>
                All analyzed transactions for this customer satisfied the six deterministic fraud
                detection rules.
              </div>
            </div>
          </div>
        ) : filteredEvidence.length === 0 ? (
          <div
            style={{
              padding: '20px',
              borderRadius: '10px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              textAlign: 'center',
              color: '#64748b',
              fontSize: '13px',
            }}
          >
            No triggered anomalies for the selected rule filter.
          </div>
        ) : (
          <div className="ci-evidence-grid">
            {filteredEvidence.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`ci-evidence-card sev-${item.severity}`}
                onClick={() => onInspectTransaction(item.transaction)}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    width: '100%',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>
                      {item.label}
                    </span>
                    <SeverityBadge severity={item.severity} />
                  </div>
                  <span
                    className="ci-mono"
                    style={{ fontSize: '11.5px', fontWeight: 700, color: '#142B45' }}
                  >
                    {item.transaction_uuid}
                  </span>
                </div>

                <div className="ci-evidence-compare">
                  <div>
                    <div className="ci-compare-label">Expected Baseline</div>
                    <div className="ci-compare-val">{item.expected_value}</div>
                  </div>
                  <div>
                    <div className="ci-compare-label">Observed Value</div>
                    <div className="ci-compare-val observed">{item.observed_value}</div>
                  </div>
                </div>

                <div style={{ fontSize: '12px', color: '#334155', lineHeight: 1.45 }}>
                  {item.explanation}
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    paddingTop: '6px',
                    borderTop: '1px solid #f1f5f9',
                    fontSize: '11.5px',
                    color: '#64748b',
                    width: '100%',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }} className="ci-mono">
                    <Clock size={12} /> {item.transaction_timestamp}
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      color: '#142B45',
                      fontWeight: 600,
                    }}
                  >
                    Inspect Txn <ArrowRight size={12} />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
