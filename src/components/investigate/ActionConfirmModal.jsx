import { useState, useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

const PRESET_REASONS = {
  BLOCK_CARD: [
    'Unrecognized device & IP mismatch on high-value transaction',
    'Suspected card compromise pending customer callback',
    'Balance-exceeding debit anomaly detected',
  ],
  UNBLOCK_CARD: [
    'Customer identity and transactions verified',
    'False positive confirmed after review',
  ],
  FREEZE_ACCOUNT: [
    'Multiple critical anomaly rules triggered — precautionary freeze',
    'Suspected account takeover (device/IP/location mismatch)',
  ],
  UNFREEZE_ACCOUNT: [
    'Investigation resolved — legitimate customer activity confirmed',
    'Account cleared after officer verification',
  ],
  MARK_REVIEWED: [
    'All flagged transactions inspected and documented',
    'Routine review complete — no further action required',
  ],
  REOPEN_REVIEW: [
    'Reopening for secondary anomaly verification',
    'Additional evidence requires follow-up review',
  ],
};

export default function ActionConfirmModal({ pendingAction, onCancel, onConfirm }) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    setReason('');
  }, [pendingAction]);

  if (!pendingAction) return null;

  const presets = PRESET_REASONS[pendingAction.presetKey] || [];
  const trimmed = reason.trim();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!trimmed) return;
    onConfirm(trimmed);
  };

  return (
    <div
      className="ci-modal-backdrop"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-label={pendingAction.title}
    >
      <div className="ci-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ci-modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={18} color="#B42318" />
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', margin: 0 }}>
              {pendingAction.title}
            </h3>
          </div>
          <button
            type="button"
            className="ci-btn ci-btn-secondary ci-btn-sm"
            onClick={onCancel}
            aria-label="Close modal"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="ci-modal-body">
            <div className="ci-badge-demo" style={{ alignSelf: 'flex-start' }}>
              LOCAL SIMULATION — SAVED IN BROWSER STORAGE ONLY
            </div>

            <p style={{ fontSize: '13px', color: '#334155', lineHeight: 1.5, margin: 0 }}>
              {pendingAction.description}
            </p>

            {presets.length > 0 && (
              <div>
                <div className="ci-field-label" style={{ marginBottom: '6px' }}>
                  Quick Reason Templates
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  {presets.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setReason(p)}
                      style={{
                        textAlign: 'left',
                        padding: '7px 10px',
                        borderRadius: '7px',
                        border: `1px solid ${reason === p ? '#142B45' : '#D9E2EC'}`,
                        background: reason === p ? '#DCE8F5' : '#F8FAFC',
                        color: '#1e293b',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="ci-action-reason"
                className="ci-field-label"
                style={{ display: 'block', marginBottom: '5px' }}
              >
                Action Reason (Required) *
              </label>
              <textarea
                id="ci-action-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Enter investigation rationale for audit log..."
                className="ci-input ci-input-plain"
                style={{ resize: 'vertical', fontFamily: 'inherit' }}
                required
              />
            </div>
          </div>

          <div className="ci-modal-footer">
            <button type="button" className="ci-btn ci-btn-secondary" onClick={onCancel}>
              Cancel
            </button>
            <button
              type="submit"
              className={`ci-btn ${pendingAction.confirmClass || 'ci-btn-primary'}`}
              disabled={!trimmed}
            >
              {pendingAction.confirmLabel || 'Confirm Simulated Action'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
