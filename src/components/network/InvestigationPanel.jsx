import { useState, useEffect } from 'react';
import {
  X,
  ExternalLink,
  ShieldAlert,
  User,
  Store,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Flag,
  Zap,
  PlusCircle,
  Focus,
  FileText,
  CheckCircle2,
} from 'lucide-react';
import { formatInrExact, formatInr } from '../../utils/networkLayout';

function RiskBadge({ level }) {
  const cls =
    level === 'CRITICAL'
      ? 'tn-badge-critical'
      : level === 'HIGH'
        ? 'tn-badge-high'
        : level === 'MEDIUM'
          ? 'tn-badge-medium'
          : level === 'FLAGGED'
            ? 'tn-badge-high'
            : 'tn-badge-normal';

  return <span className={`tn-badge ${cls}`}>{level || 'LOW'}</span>;
}

export default function InvestigationPanel({
  isOpen,
  onClose,
  selectedNode,
  selectedEdge,
  nodes,
  edges,
  viewMode,
  actionBanner,
  onSelectNodeById,
  onSelectEdgeById,
  onFocusCustomer,
  onExpandNode,
  onInvestigateCustomer,
  onViewTransactionDetails,
  onFreezeToggle,
  onReviewToggle,
}) {
  const [expandedTxnId, setExpandedTxnId] = useState(null);

  useEffect(() => {
    if (selectedEdge?.data?.transactions?.length === 1) {
      setExpandedTxnId(selectedEdge.data.transactions[0].transaction_uuid);
    } else {
      setExpandedTxnId(null);
    }
  }, [selectedEdge]);

  if (!isOpen) return null;

  // Render Edge Details (Single or Aggregated)
  if (selectedEdge) {
    const ed = selectedEdge.data || {};
    const txns = ed.transactions || [];
    const isAggregated = txns.length > 1;
    const primaryTxn = txns[0] || null;

    return (
      <aside className="tn-details-panel" aria-label="Transaction details panel">
        <div className="tn-panel-header">
          <div>
            <div className="tn-panel-eyebrow">
              {isAggregated ? `AGGREGATED CONNECTION (${txns.length} TXNS)` : 'TRANSACTION CONNECTION'}
            </div>
            <h3 className="tn-panel-title">
              {isAggregated ? formatInrExact(ed.totalAmount) : primaryTxn?.transaction_uuid || 'Transaction'}
            </h3>
          </div>
          <button type="button" className="tn-icon-btn" onClick={onClose} title="Collapse panel">
            <X size={17} />
          </button>
        </div>

        <div className="tn-panel-body">
          {/* Flow Direction Card */}
          <div className="tn-flow-box">
            <div
              className="tn-flow-endpoint"
              onClick={() => onSelectNodeById(selectedEdge.source)}
              title="Inspect sender node"
            >
              <span className="tn-field-label">Sender</span>
              <strong>{ed.senderName}</strong>
              <span className="tn-mono-xs">{ed.senderUpi}</span>
            </div>
            <ArrowRight
              size={18}
              style={{ color: ed.isSuspicious ? '#B42318' : '#64748B', flexShrink: 0 }}
            />
            <div
              className="tn-flow-endpoint"
              style={{ textAlign: 'right' }}
              onClick={() => onSelectNodeById(selectedEdge.target)}
              title="Inspect receiver node"
            >
              <span className="tn-field-label">Receiver</span>
              <strong>{ed.receiverName}</strong>
              <span className="tn-mono-xs">{ed.receiverUpi}</span>
            </div>
          </div>

          {/* Connection Summary Metrics */}
          <div className="tn-stat-grid">
            <div className="tn-stat-box">
              <div className="tn-field-label">Total Amount</div>
              <div className="tn-stat-val" style={{ color: ed.isSuspicious ? '#B42318' : '#0F172A' }}>
                {formatInrExact(ed.totalAmount)}
              </div>
            </div>
            <div className="tn-stat-box">
              <div className="tn-field-label">Risk Severity</div>
              <div style={{ marginTop: 4 }}>
                <RiskBadge level={ed.isSuspicious ? ed.maxSeverity : 'NORMAL'} />
              </div>
            </div>
            <div className="tn-stat-box">
              <div className="tn-field-label">Direction</div>
              <div className="tn-stat-val-sm">
                {ed.direction === 'CREDIT' ? 'Incoming (CREDIT)' : 'Outgoing (DEBIT)'}
              </div>
            </div>
            <div className="tn-stat-box">
              <div className="tn-field-label">Flagged Count</div>
              <div className="tn-stat-val-sm" style={{ color: ed.flaggedCount > 0 ? '#B42318' : '#15803D' }}>
                {ed.flaggedCount} of {txns.length}
              </div>
            </div>
          </div>

          {/* Individual / Grouped Transaction List */}
          <div>
            <div className="tn-section-label">
              {isAggregated
                ? `Grouped Transactions (${txns.length}) — Click to Expand`
                : 'Transaction Breakdown'}
            </div>

            <div className="tn-txn-list">
              {txns.map((t) => {
                const isExpanded = expandedTxnId === t.transaction_uuid || !isAggregated;
                return (
                  <div
                    key={t.transaction_uuid}
                    className={`tn-txn-card ${t.is_flagged ? 'tn-txn-card-flagged' : ''}`}
                  >
                    <button
                      type="button"
                      className="tn-txn-card-head"
                      onClick={() =>
                        isAggregated &&
                        setExpandedTxnId((prev) =>
                          prev === t.transaction_uuid ? null : t.transaction_uuid
                        )
                      }
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        {isAggregated &&
                          (isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
                        <span className="tn-mono" style={{ fontWeight: 700, fontSize: 12 }}>
                          {t.transaction_uuid}
                        </span>
                      </div>
                      <span
                        className="tn-mono"
                        style={{
                          fontWeight: 700,
                          fontSize: 12.5,
                          color: t.is_flagged ? '#B42318' : '#0F172A',
                        }}
                      >
                        {formatInrExact(t.transaction_amount)}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="tn-txn-card-body">
                        <div className="tn-kv-row">
                          <span>Timestamp</span>
                          <span className="tn-mono">{t.transaction_timestamp}</span>
                        </div>
                        <div className="tn-kv-row">
                          <span>Status</span>
                          <span style={{ fontWeight: 600 }}>{t.transaction_status}</span>
                        </div>
                        <div className="tn-kv-row">
                          <span>Mode / Location</span>
                          <span>
                            {t.transaction_mode} · {t.transaction_location}
                          </span>
                        </div>
                        <div className="tn-kv-row">
                          <span>Risk Severity</span>
                          <RiskBadge level={t.is_flagged ? t.severity : 'NORMAL'} />
                        </div>

                        {/* Triggered Anomaly Rules */}
                        <div style={{ marginTop: 8 }}>
                          <div className="tn-field-label" style={{ marginBottom: 4 }}>
                            Triggered Anomaly Rules ({t.triggered_rules?.length || 0})
                          </div>
                          {t.triggered_rules && t.triggered_rules.length > 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                              {t.triggered_rules.map((r, i) => (
                                <div key={`${r.type}-${i}`} className="tn-mini-rule">
                                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                                    <strong>{r.type.replace(/_/g, ' ')}</strong>
                                    <span style={{ fontSize: 10, fontWeight: 700, color: '#B42318' }}>
                                      {r.severity}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                                    {r.detail}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div style={{ fontSize: 11.5, color: '#15803D', display: 'flex', alignItems: 'center', gap: 5 }}>
                              <CheckCircle2 size={13} /> No anomaly rules triggered
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          className="tn-btn-outline-sm"
                          style={{ marginTop: 10, width: '100%' }}
                          onClick={() => onViewTransactionDetails(t)}
                        >
                          <FileText size={13} /> View Transaction Details
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Edge Actions */}
          <div className="tn-panel-actions">
            {primaryTxn && (
              <button
                type="button"
                className="tn-btn-secondary"
                onClick={() => onViewTransactionDetails(primaryTxn)}
              >
                <FileText size={14} /> View Transaction Details
              </button>
            )}
            <button
              type="button"
              className="tn-btn-primary"
              onClick={() => onInvestigateCustomer(ed.customerUuid)}
            >
              <ExternalLink size={14} /> Investigate Customer
            </button>
          </div>
        </div>
      </aside>
    );
  }

  // Render Customer or Merchant Node Details
  if (selectedNode) {
    const d = selectedNode.data || {};
    const isCustomer = d.entityType === 'customer';
    const connectedEdges = edges.filter(
      (e) => e.source === selectedNode.id || e.target === selectedNode.id
    );

    return (
      <aside className="tn-details-panel" aria-label="Entity investigation panel">
        <div className="tn-panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div
              className={`tn-panel-avatar ${isCustomer ? 'is-customer' : 'is-merchant'} ${
                d.flagged ? 'is-flagged' : ''
              }`}
            >
              {isCustomer ? <User size={18} /> : <Store size={18} />}
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="tn-panel-eyebrow">
                {isCustomer ? 'CUSTOMER ENTITY' : `MERCHANT · ${d.category || 'GENERAL'}`}
              </div>
              <h3 className="tn-panel-title" title={d.name}>
                {d.name}
              </h3>
            </div>
          </div>
          <button type="button" className="tn-icon-btn" onClick={onClose} title="Collapse panel">
            <X size={17} />
          </button>
        </div>

        <div className="tn-panel-body">
          {/* Badges */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <RiskBadge level={d.riskLevel} />
            <span className="tn-mono-pill">{d.entityId}</span>
            {d.controls?.account_status === 'FROZEN' && (
              <span className="tn-badge tn-badge-purple">DEMO: FROZEN</span>
            )}
            {d.controls?.flagged_for_review && (
              <span className="tn-badge tn-badge-medium">REVIEW FLAG</span>
            )}
          </div>

          {actionBanner && <div className="tn-action-banner">{actionBanner}</div>}

          {/* Key Identity Fields */}
          <div className="tn-info-list">
            <div className="tn-kv-row">
              <span>UPI ID</span>
              <span className="tn-mono" style={{ fontWeight: 600 }}>
                {d.upi || '—'}
              </span>
            </div>
            <div className="tn-kv-row">
              <span>Bank</span>
              <span style={{ fontWeight: 600 }}>{d.bank || '—'}</span>
            </div>
            {isCustomer && d.city && (
              <div className="tn-kv-row">
                <span>City / Branch</span>
                <span>{d.city}</span>
              </div>
            )}
            {!isCustomer && d.city && (
              <div className="tn-kv-row">
                <span>Location</span>
                <span>{d.city}</span>
              </div>
            )}
          </div>

          {/* Numeric KPI Grid */}
          <div className="tn-stat-grid">
            <div className="tn-stat-box">
              <div className="tn-field-label">Total Transactions</div>
              <div className="tn-stat-val">{d.txCount}</div>
            </div>
            <div className="tn-stat-box">
              <div className="tn-field-label">Flagged Txns</div>
              <div className="tn-stat-val" style={{ color: d.flaggedCount > 0 ? '#B42318' : '#15803D' }}>
                {d.flaggedCount}
              </div>
            </div>
            <div className="tn-stat-box">
              <div className="tn-field-label">
                {isCustomer ? 'Total Txn Amount' : 'Total Txn Value'}
              </div>
              <div className="tn-stat-val">{formatInrExact(d.totalVolume)}</div>
            </div>
            <div className="tn-stat-box">
              <div className="tn-field-label">
                {isCustomer ? 'Risk Level' : 'Connected Customers'}
              </div>
              <div className="tn-stat-val-sm" style={{ marginTop: 2 }}>
                {isCustomer ? `${d.riskLevel} (Score ${d.riskScore})` : `${d.connectedCount}`}
              </div>
            </div>
          </div>

          {/* Expand / Focus Quick Controls */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {d.hasMoreConnections && (
              <button
                type="button"
                className="tn-btn-outline-sm"
                style={{ flex: 1 }}
                onClick={() => onExpandNode(selectedNode.id)}
              >
                <PlusCircle size={14} /> Expand Connected Nodes
              </button>
            )}
            {isCustomer && viewMode !== 'customer' && (
              <button
                type="button"
                className="tn-btn-outline-sm"
                style={{ flex: 1 }}
                onClick={() => onFocusCustomer(d.entityId)}
              >
                <Focus size={14} /> Focus Customer Network
              </button>
            )}
          </div>

          {/* Merchant Connected Customers */}
          {!isCustomer && d.connectedCustomers && d.connectedCustomers.length > 0 && (
            <div>
              <div className="tn-section-label">
                Connected Customers ({d.connectedCustomers.length})
              </div>
              <div className="tn-conn-list">
                {d.connectedCustomers.map((c) => (
                  <button
                    type="button"
                    key={c.customer_uuid}
                    className="tn-conn-item"
                    onClick={() => onSelectNodeById(`c_${c.customer_uuid}`)}
                  >
                    <div style={{ textAlign: 'left', minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 12.5, color: '#0F172A' }}>
                        {c.full_name}
                      </div>
                      <div className="tn-mono-xs">{c.upi_id}</div>
                    </div>
                    <RiskBadge level={c.risk_level} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Connected Edges / Transactions */}
          <div>
            <div className="tn-section-label">
              Connected Flows ({connectedEdges.length})
            </div>
            <div className="tn-conn-list">
              {connectedEdges.map((edge) => {
                const isOutgoing = edge.source === selectedNode.id;
                const otherId = isOutgoing ? edge.target : edge.source;
                const otherNode = nodes.find((n) => n.id === otherId);
                return (
                  <button
                    type="button"
                    key={edge.id}
                    className={`tn-conn-item ${edge.data?.isSuspicious ? 'is-flagged' : ''}`}
                    onClick={() => onSelectEdgeById(edge.id)}
                  >
                    <div style={{ textAlign: 'left', minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 12.5, color: '#0F172A' }}>
                        {otherNode?.data?.name || otherId}
                      </div>
                      <div className="tn-mono-xs">
                        {isOutgoing ? 'Sent →' : '← Received'} · {edge.data?.txCount}{' '}
                        {edge.data?.txCount === 1 ? 'txn' : 'txns'}
                      </div>
                    </div>
                    <span
                      className="tn-mono"
                      style={{
                        fontWeight: 700,
                        fontSize: 12,
                        color: edge.data?.isSuspicious ? '#B42318' : '#142B45',
                      }}
                    >
                      {formatInr(edge.data?.totalAmount)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Customer Investigation Actions */}
          {isCustomer && (
            <div className="tn-panel-actions">
              <button
                type="button"
                className="tn-btn-primary"
                onClick={() => onInvestigateCustomer(d.entityId)}
              >
                <ExternalLink size={14} /> Open Customer Investigation
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="tn-btn-secondary"
                  onClick={() => onFreezeToggle(selectedNode)}
                >
                  <Zap size={13} />
                  {d.controls?.account_status === 'FROZEN' ? 'Unfreeze' : 'Freeze (Demo)'}
                </button>
                <button
                  type="button"
                  className="tn-btn-secondary"
                  onClick={() => onReviewToggle(selectedNode)}
                >
                  <Flag size={13} />
                  {d.controls?.flagged_for_review ? 'Clear Flag' : 'Flag Review'}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  }

  // Default Overview when panel is open but no node/edge selected
  const suspiciousEdges = edges.filter((e) => e.data?.isSuspicious);

  return (
    <aside className="tn-details-panel" aria-label="Investigation overview panel">
      <div className="tn-panel-header">
        <div>
          <div className="tn-panel-eyebrow">INVESTIGATION INSPECTOR</div>
          <h3 className="tn-panel-title">Select a Node or Edge</h3>
        </div>
        <button type="button" className="tn-icon-btn" onClick={onClose} title="Collapse panel">
          <X size={17} />
        </button>
      </div>

      <div className="tn-panel-body">
        <p style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.55 }}>
          Click any <strong>customer</strong>, <strong>merchant</strong>, or{' '}
          <strong>transaction arrow</strong> on the canvas to inspect account metadata, triggered
          anomaly rules, and money movement.
        </p>

        <div>
          <div className="tn-section-label">
            Flagged Flows in Current View ({suspiciousEdges.length})
          </div>
          {suspiciousEdges.length === 0 ? (
            <div className="tn-clean-box">No suspicious flows in the current view.</div>
          ) : (
            <div className="tn-conn-list">
              {suspiciousEdges.slice(0, 8).map((edge) => (
                <button
                  type="button"
                  key={edge.id}
                  className="tn-conn-item is-flagged"
                  onClick={() => onSelectEdgeById(edge.id)}
                >
                  <div style={{ textAlign: 'left', minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 12, color: '#0F172A' }}>
                      {edge.data?.senderName} → {edge.data?.receiverName}
                    </div>
                    <div className="tn-mono-xs">
                      <ShieldAlert
                        size={11}
                        style={{ display: 'inline', verticalAlign: '-1px', color: '#B42318', marginRight: 3 }}
                      />
                      {edge.data?.maxSeverity} · {edge.data?.txCount}{' '}
                      {edge.data?.txCount === 1 ? 'txn' : 'txns'}
                    </div>
                  </div>
                  <span className="tn-mono" style={{ fontWeight: 700, fontSize: 12, color: '#B42318' }}>
                    {formatInr(edge.data?.totalAmount)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
