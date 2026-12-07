import { FileText, StickyNote, Trash2, CheckSquare, ShieldAlert } from 'lucide-react';

export default function InvestigationSummaryCard({
  summary,
  notes = [],
  noteInput,
  onNoteInputChange,
  onAddNote,
  onDeleteNote,
}) {
  return (
    <div className="ci-two-col" id="section-summary">
      {/* Deterministic Rule-Based Investigation Summary */}
      <section className="ci-card">
        <div className="ci-section-header">
          <div>
            <h2 className="ci-section-title">
              <FileText size={17} color="#142B45" />
              Deterministic Investigation Summary
            </h2>
            <p className="ci-section-subtitle">
              Rule-based report generated from dataset records &amp; recorded local actions (not AI
              or LLM output).
            </p>
          </div>
          <span className="ci-badge ci-badge-neutral">RULE-BASED</span>
        </div>

        <div className="ci-section-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {summary && (
            <>
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '9px',
                  padding: '12px 14px',
                  fontSize: '13px',
                  lineHeight: 1.6,
                  color: '#1e293b',
                }}
              >
                {summary.overview}
              </div>

              {summary.triggered_rules && summary.triggered_rules.length > 0 && (
                <div>
                  <div className="ci-field-label" style={{ marginBottom: '6px' }}>
                    Triggered Anomaly Rules
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {summary.triggered_rules.map((r) => (
                      <span
                        key={r.code}
                        className={`ci-badge ${
                          r.severity === 'CRITICAL'
                            ? 'ci-badge-critical'
                            : r.severity === 'HIGH'
                              ? 'ci-badge-high'
                              : 'ci-badge-medium'
                        }`}
                      >
                        <ShieldAlert size={11} />
                        {r.label}: {r.count}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="ci-field-label" style={{ marginBottom: '4px' }}>
                  Recorded Local Actions &amp; Review State
                </div>
                <div style={{ fontSize: '12.5px', color: '#334155', lineHeight: 1.5 }}>
                  {summary.actions_summary}
                </div>
              </div>

              <div>
                <div className="ci-field-label" style={{ marginBottom: '6px' }}>
                  Suggested Investigator Review Steps
                </div>
                <ul
                  style={{
                    margin: 0,
                    paddingLeft: 0,
                    listStyle: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                  }}
                >
                  {(summary.suggested_steps || []).map((step, i) => (
                    <li
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '8px',
                        fontSize: '12.5px',
                        color: '#1e293b',
                        lineHeight: 1.45,
                      }}
                    >
                      <CheckSquare
                        size={14}
                        style={{ color: '#142B45', flexShrink: 0, marginTop: '2px' }}
                      />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div
                style={{
                  fontSize: '11.5px',
                  color: '#64748b',
                  borderTop: '1px solid #f1f5f9',
                  paddingTop: '10px',
                  lineHeight: 1.45,
                }}
              >
                {summary.disclaimer}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Officer Investigation Notes */}
      <section className="ci-card" id="section-notes">
        <div className="ci-section-header">
          <div>
            <h2 className="ci-section-title">
              <StickyNote size={17} color="#142B45" />
              Officer Investigation Notes ({notes.length})
            </h2>
            <p className="ci-section-subtitle">
              Persisted locally in browser storage with officer timestamp.
            </p>
          </div>
        </div>

        <div className="ci-section-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <form onSubmit={onAddNote} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <textarea
              rows={3}
              value={noteInput}
              onChange={(e) => onNoteInputChange(e.target.value)}
              placeholder="Document verification findings, customer contact outcomes, or escalation rationale..."
              className="ci-input ci-input-plain"
              style={{ resize: 'vertical', fontFamily: 'inherit' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="submit"
                className="ci-btn ci-btn-primary ci-btn-sm"
                disabled={!noteInput.trim()}
              >
                Save Investigation Note
              </button>
            </div>
          </form>

          {notes.length === 0 ? (
            <div
              style={{
                padding: '20px',
                borderRadius: '8px',
                background: '#f8fafc',
                border: '1px dashed #cbd5e1',
                textAlign: 'center',
                fontSize: '12.5px',
                color: '#64748b',
              }}
            >
              No investigation notes recorded for this customer yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '290px', overflowY: 'auto' }}>
              {notes.map((n) => (
                <div
                  key={n.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '8px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '10px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', color: '#0f172a', lineHeight: 1.45 }}>
                      {n.text}
                    </div>
                    <div
                      className="ci-mono"
                      style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}
                    >
                      {n.author} · {n.created_at}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteNote(n.id)}
                    title="Delete note"
                    aria-label="Delete note"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      padding: '4px',
                      flexShrink: 0,
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
