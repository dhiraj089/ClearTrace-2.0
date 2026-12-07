import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Network,
  Lock,
  Unlock,
  Zap,
  CheckCircle2,
  RotateCcw,
  ShieldAlert,
  Info,
  List,
  Clock,
  BarChart3,
  FileText,
  Layers,
  X,
} from 'lucide-react';
import { getCustomerInvestigation, getDashboardOverview } from '../services/investigationService';
import { buildCustomerInvestigationSummary } from '../services/fraudDetection';
import {
  setCardBlockStatus,
  setAccountFreezeStatus,
  setCustomerReviewStatus,
  getCustomerNotes,
  addCustomerNote,
  deleteCustomerNote,
  getCustomerActionHistory,
} from '../services/storageService';
import CustomerDirectory from '../components/investigate/CustomerDirectory';
import RiskEvidencePanel from '../components/investigate/RiskEvidencePanel';
import CustomerTransactionsTable from '../components/investigate/CustomerTransactionsTable';
import TransactionDetailsDrawer from '../components/investigate/TransactionDetailsDrawer';
import InvestigationTimeline from '../components/investigate/InvestigationTimeline';
import CustomerAnalytics from '../components/investigate/CustomerAnalytics';
import ActionConfirmModal from '../components/investigate/ActionConfirmModal';
import InvestigationSummaryCard from '../components/investigate/InvestigationSummaryCard';
import useViewport from '../hooks/useViewport';
import '../styles/customerInvestigation.css';

function formatInr(val) {
  return (
    '₹' +
    Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

function RiskBadge({ level }) {
  const cls =
    level === 'CRITICAL'
      ? 'ci-badge-critical'
      : level === 'HIGH'
        ? 'ci-badge-high'
        : level === 'MEDIUM'
          ? 'ci-badge-medium'
          : 'ci-badge-low';
  return <span className={`ci-badge ${cls}`}>{level || 'LOW'} RISK</span>;
}

export default function Investigate() {
  const { isMobile } = useViewport();
  const [searchParams, setSearchParams] = useSearchParams();
  const custId = searchParams.get('cust_id');
  const navigate = useNavigate();

  const [profiles, setProfiles] = useState([]);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [controls, setControls] = useState(null);
  const [notes, setNotes] = useState([]);
  const [actionHistory, setActionHistory] = useState([]);
  const [noteInput, setNoteInput] = useState('');
  const [toast, setToast] = useState(null);

  const [activeTab, setActiveTab] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'overview' : 'all'
  );
  const [selectedTxn, setSelectedTxn] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [showFormula, setShowFormula] = useState(false);

  const refreshDirectory = useCallback(() => {
    getDashboardOverview()
      .then((ov) => {
        setProfiles(ov.customer_profiles || []);
        setDirectoryLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load customer directory:', err);
        setLoadError('Unable to load synthetic customer dataset.');
        setDirectoryLoading(false);
      });
  }, []);

  useEffect(() => {
    refreshDirectory();
  }, [refreshDirectory]);

  useEffect(() => {
    let active = true;
    setSelectedTxn(null);
    setShowFormula(false);
    setActiveTab(isMobile ? 'overview' : 'all');

    if (!custId) {
      setData(null);
      setControls(null);
      setNotes([]);
      setActionHistory([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError('');
    getCustomerInvestigation(custId)
      .then((res) => {
        if (!active) return;
        setData(res);
        setControls(res.controls || null);
        if (res.customer) {
          setNotes(getCustomerNotes(res.customer.customer_uuid));
          setActionHistory(getCustomerActionHistory(res.customer.customer_uuid));
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load customer investigation:', err);
        if (active) {
          setLoadError('Failed to load customer investigation details.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [custId, isMobile]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 4500);
  };

  // Recompute deterministic summary live whenever local controls/notes/actions change
  const liveSummary =
    data && data.customer
      ? buildCustomerInvestigationSummary({
          customer: data.customer,
          transactions: data.all_customer_txns,
          anomalies: data.anomalies,
          riskLevel: data.risk_level,
          heuristicBreakdown: data.heuristic_score_breakdown,
          controls,
          notes,
          customerActions: actionHistory,
        })
      : null;

  const syncLocalState = (customerUuid, updatedControls) => {
    if (updatedControls) setControls(updatedControls);
    setActionHistory(getCustomerActionHistory(customerUuid));
    refreshDirectory();
  };

  // Trigger confirmation modal for consequential simulated actions
  const requestCardToggle = (cardType) => {
    if (!data?.customer) return;
    const isBlocked =
      cardType === 'CREDIT'
        ? controls?.credit_card_status === 'BLOCKED'
        : controls?.debit_card_status === 'BLOCKED';
    const cardLabel = cardType === 'CREDIT' ? 'Credit Card' : 'Debit Card';

    setPendingAction({
      kind: 'CARD',
      cardType,
      nextStatus: isBlocked ? 'ACTIVE' : 'BLOCKED',
      presetKey: isBlocked ? 'UNBLOCK_CARD' : 'BLOCK_CARD',
      title: isBlocked ? `Simulate ${cardLabel} Unblock` : `Simulate ${cardLabel} Block`,
      description: isBlocked
        ? `Restore simulated ${cardLabel.toLowerCase()} status to ACTIVE for ${data.customer.full_name} (${data.customer.customer_uuid}).`
        : `Simulate blocking the ${cardLabel.toLowerCase()} for ${data.customer.full_name} (${data.customer.customer_uuid}). This is a local demonstration action saved only in browser storage.`,
      confirmLabel: isBlocked ? `Confirm Unblock (${cardLabel})` : `Confirm Block (${cardLabel})`,
      confirmClass: isBlocked ? 'ci-btn-dark' : 'ci-btn-danger',
    });
  };

  const requestAccountFreezeToggle = () => {
    if (!data?.customer) return;
    const isFrozen = controls?.account_status === 'FROZEN';
    setPendingAction({
      kind: 'FREEZE',
      nextStatus: isFrozen ? 'ACTIVE' : 'FROZEN',
      presetKey: isFrozen ? 'UNFREEZE_ACCOUNT' : 'FREEZE_ACCOUNT',
      title: isFrozen ? 'Simulate Account Unfreeze' : 'Simulate Account Freeze',
      description: isFrozen
        ? `Restore simulated account status to ACTIVE for ${data.customer.full_name} (${data.customer.customer_uuid}).`
        : `Simulate freezing account ${data.customer.account_number} for ${data.customer.full_name}. This is a local simulation and does not affect any real bank account.`,
      confirmLabel: isFrozen ? 'Confirm Unfreeze (Sim)' : 'Confirm Freeze (Sim)',
      confirmClass: isFrozen ? 'ci-btn-dark' : 'ci-btn-purple',
    });
  };

  const requestReviewToggle = () => {
    if (!data?.customer) return;
    const isReviewed = Boolean(controls?.reviewed);
    setPendingAction({
      kind: 'REVIEW',
      nextReviewed: !isReviewed,
      presetKey: isReviewed ? 'REOPEN_REVIEW' : 'MARK_REVIEWED',
      title: isReviewed ? 'Reopen Customer Review' : 'Mark Customer as Reviewed',
      description: isReviewed
        ? `Reopen the investigation review for ${data.customer.full_name} (${data.customer.customer_uuid}) and record the reason in the local timeline.`
        : `Mark ${data.customer.full_name} (${data.customer.customer_uuid}) as reviewed. Status and timestamp will be stored locally in browser storage.`,
      confirmLabel: isReviewed ? 'Reopen Review' : 'Mark as Reviewed',
      confirmClass: isReviewed ? 'ci-btn-orange' : 'ci-btn-green',
    });
  };

  const handleConfirmAction = (reason) => {
    if (!pendingAction || !data?.customer) return;
    const { customer_uuid, full_name } = data.customer;

    if (pendingAction.kind === 'CARD') {
      const updated = setCardBlockStatus(
        customer_uuid,
        full_name,
        pendingAction.cardType,
        pendingAction.nextStatus,
        reason
      );
      syncLocalState(customer_uuid, updated);
      showToast(
        `Local Simulation: ${pendingAction.cardType === 'CREDIT' ? 'Credit' : 'Debit'} card set to ${pendingAction.nextStatus} (saved in browser storage).`
      );
    } else if (pendingAction.kind === 'FREEZE') {
      const updated = setAccountFreezeStatus(
        customer_uuid,
        full_name,
        pendingAction.nextStatus,
        reason
      );
      syncLocalState(customer_uuid, updated);
      showToast(
        `Local Simulation: Account status set to ${pendingAction.nextStatus} (saved in browser storage).`
      );
    } else if (pendingAction.kind === 'REVIEW') {
      const updated = setCustomerReviewStatus(
        customer_uuid,
        full_name,
        pendingAction.nextReviewed,
        reason
      );
      syncLocalState(customer_uuid, updated);
      showToast(
        pendingAction.nextReviewed
          ? `Customer ${customer_uuid} marked as REVIEWED (saved in browser storage).`
          : `Customer ${customer_uuid} review REOPENED (saved in browser storage).`
      );
    }

    setPendingAction(null);
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    if (!data?.customer || !noteInput.trim()) return;
    const updatedNotes = addCustomerNote(
      data.customer.customer_uuid,
      data.customer.full_name,
      noteInput
    );
    setNotes(updatedNotes);
    setNoteInput('');
    setActionHistory(getCustomerActionHistory(data.customer.customer_uuid));
    showToast('Investigation note saved to browser storage.');
  };

  const handleDeleteNote = (noteId) => {
    if (!data?.customer) return;
    const updatedNotes = deleteCustomerNote(data.customer.customer_uuid, noteId);
    setNotes(updatedNotes);
    showToast('Investigation note removed from browser storage.');
  };

  // Loading state
  if ((custId && loading) || (!custId && directoryLoading)) {
    return (
      <div className="ci-workspace">
        <div
          className="ci-card"
          style={{ maxWidth: '520px', margin: '60px auto', padding: '36px', textAlign: 'center' }}
        >
          <div style={{ fontWeight: 700, fontSize: '15px', color: '#0f172a', marginBottom: '6px' }}>
            {custId ? 'Compiling Customer Investigation Workspace...' : 'Loading Customer Directory...'}
          </div>
          <div style={{ fontSize: '12.5px', color: '#64748b' }}>
            Evaluating deterministic fraud detection rules across local synthetic dataset.
          </div>
        </div>
      </div>
    );
  }

  // Directory View (when no customer selected or customer not found)
  if (!custId || !data || data.error) {
    return (
      <CustomerDirectory
        profiles={profiles}
        errorBanner={
          data?.error
            ? `Customer "${custId}" was not found in the local synthetic dataset.`
            : loadError
        }
        onSelectCustomer={(id) => setSearchParams({ cust_id: id })}
      />
    );
  }

  const c = data.customer;
  const ccBlocked = controls?.credit_card_status === 'BLOCKED';
  const dcBlocked = controls?.debit_card_status === 'BLOCKED';
  const accFrozen = controls?.account_status === 'FROZEN';
  const isReviewed = Boolean(controls?.reviewed);
  const hb = data.heuristic_score_breakdown || {};

  const initials = String(c.full_name || '?')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const cardStatusLabel =
    ccBlocked && dcBlocked
      ? 'Credit & Debit Blocked (Sim)'
      : ccBlocked
        ? 'Credit Blocked / Debit Active (Sim)'
        : dcBlocked
          ? 'Credit Active / Debit Blocked (Sim)'
          : 'Credit & Debit Active (Sim)';

  return (
    <div className="ci-workspace">
      <div className="ci-container">
        {/* Top Navigation & Transaction Network Integration */}
        <div className="ci-topbar-actions">
          <div className="ci-topbar-left">
            <button
              type="button"
              className="ci-btn ci-btn-secondary"
              onClick={() => setSearchParams({})}
            >
              <ArrowLeft size={15} /> Customer Directory
            </button>

            <select
              className="ci-select"
              value={c.customer_uuid}
              onChange={(e) => setSearchParams({ cust_id: e.target.value })}
              aria-label="Switch customer"
            >
              {profiles.map((p) => (
                <option key={p.customer_uuid} value={p.customer_uuid}>
                  {p.customer_uuid} — {p.full_name} [{p.risk_level} · {p.anomaly_count} flagged]
                </option>
              ))}
            </select>
          </div>

          <div className="ci-topbar-right">
            <button
              type="button"
              className="ci-btn ci-btn-primary"
              onClick={() =>
                navigate(`/upi-graph?focus=${encodeURIComponent(c.customer_uuid)}`)
              }
            >
              <Network size={15} /> View Transaction Network
            </button>
          </div>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div
            className={`ci-toast ${toast.type === 'error' ? 'ci-toast-error' : 'ci-toast-success'}`}
            role="status"
          >
            <span>{toast.msg}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Customer Profile Header */}
        <section className="ci-card ci-card-accent ci-profile-card">
          <div className="ci-profile-top">
            <div className="ci-profile-identity">
              <div className="ci-avatar">{initials}</div>
              <div>
                <div className="ci-profile-name">
                  <span>{c.full_name}</span>
                  <RiskBadge level={data.risk_level} />
                  {isReviewed && (
                    <span className="ci-badge ci-badge-low">
                      <CheckCircle2 size={11} /> REVIEWED
                    </span>
                  )}
                </div>
                <div className="ci-profile-sub">
                  {c.customer_uuid} · {c.upi_id} · {c.bank_name}
                </div>
                <div className="ci-status-pills">
                  <span
                    className={`ci-badge ${accFrozen ? 'ci-badge-purple' : 'ci-badge-low'}`}
                  >
                    Account: {accFrozen ? 'FROZEN (SIM)' : 'ACTIVE (SIM)'}
                  </span>
                  <span
                    className={`ci-badge ${ccBlocked ? 'ci-badge-critical' : 'ci-badge-neutral'}`}
                  >
                    Credit Card: {ccBlocked ? 'BLOCKED (SIM)' : 'ACTIVE (SIM)'}
                  </span>
                  <span
                    className={`ci-badge ${dcBlocked ? 'ci-badge-high' : 'ci-badge-neutral'}`}
                  >
                    Debit Card: {dcBlocked ? 'BLOCKED (SIM)' : 'ACTIVE (SIM)'}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div className="ci-field-label">Account Balance</div>
              <div className="ci-mono" style={{ fontSize: '21px', fontWeight: 800, color: '#0f172a' }}>
                {formatInr(c.account_balance)}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                KYC: <strong>{c.kyc_status}</strong> · Tier: <strong>{c.risk_tier}</strong>
              </div>
            </div>
          </div>

          <div className="ci-profile-grid">
            <div>
              <div className="ci-field-label">Bank &amp; Account</div>
              <div className="ci-field-val">{c.bank_name}</div>
              <div className="ci-mono" style={{ fontSize: '11.5px', color: '#64748b' }}>
                {c.account_number} · {c.ifsc_code}
              </div>
            </div>
            <div>
              <div className="ci-field-label">Registered Device</div>
              <div className="ci-field-val ci-mono" style={{ fontSize: '12.5px' }}>
                {c.registered_device_id}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                {c.registered_device_model}
              </div>
            </div>
            <div>
              <div className="ci-field-label">Registered Location</div>
              <div className="ci-field-val">
                {c.city}
                {c.state ? `, ${c.state}` : ''}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>{c.home_branch}</div>
            </div>
            <div>
              <div className="ci-field-label">Registered IP Address</div>
              <div className="ci-field-val ci-mono" style={{ fontSize: '12.5px' }}>
                {c.registered_ip_address}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>Baseline network IP</div>
            </div>
            <div>
              <div className="ci-field-label">Simulated Card Status</div>
              <div className="ci-field-val" style={{ fontSize: '12.5px' }}>
                {cardStatusLabel}
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                Account: {accFrozen ? 'Frozen (Local Sim)' : 'Active (Local Sim)'}
              </div>
            </div>
          </div>
        </section>

        {/* 6 Compact Investigation Summary KPI Cards */}
        <section className="ci-kpi-grid" aria-label="Investigation summary metrics">
          <div className="ci-kpi-card">
            <div className="ci-kpi-label">Total Transactions</div>
            <div className="ci-kpi-val ci-mono">{data.total_txns_analyzed}</div>
            <div className="ci-kpi-foot">Analyzed from dataset</div>
          </div>

          <div className={`ci-kpi-card ${data.all_anomalies_count > 0 ? 'is-alert' : ''}`}>
            <div className="ci-kpi-label">Flagged Transactions</div>
            <div
              className="ci-kpi-val ci-mono"
              style={{ color: data.all_anomalies_count > 0 ? '#B42318' : '#15803D' }}
            >
              {data.all_anomalies_count}
            </div>
            <div className="ci-kpi-foot">
              {data.critical_anomalies.length} critical · {data.evidence_items.length} rule hits
            </div>
          </div>

          <div className="ci-kpi-card">
            <div className="ci-kpi-label">Total Txn Amount</div>
            <div className="ci-kpi-val ci-mono" style={{ fontSize: '17px' }}>
              {formatInr(data.total_amount)}
            </div>
            <div className="ci-kpi-foot">All customer txns</div>
          </div>

          <div className={`ci-kpi-card ${data.suspicious_amount > 0 ? 'is-alert' : ''}`}>
            <div className="ci-kpi-label">Suspicious Amount</div>
            <div
              className="ci-kpi-val ci-mono"
              style={{
                fontSize: '17px',
                color: data.suspicious_amount > 0 ? '#B42318' : '#15803D',
              }}
            >
              {formatInr(data.suspicious_amount)}
            </div>
            <div className="ci-kpi-foot">Sum of flagged txns</div>
          </div>

          <div className={`ci-kpi-card ${data.risk_level === 'CRITICAL' ? 'is-alert' : ''}`}>
            <div className="ci-kpi-label">Risk Level</div>
            <div style={{ marginTop: '2px' }}>
              <RiskBadge level={data.risk_level} />
            </div>
            <div className="ci-kpi-foot">Peak txn weight: {data.overall_risk_score}</div>
          </div>

          <div className={`ci-kpi-card ${data.heuristic_score >= 60 ? 'is-alert' : ''}`}>
            <div className="ci-kpi-label">
              <span>Heuristic Score</span>
              <button
                type="button"
                onClick={() => setShowFormula((v) => !v)}
                title="View transparent heuristic scoring formula"
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#142B45',
                  padding: 0,
                  display: 'inline-flex',
                }}
              >
                <Info size={14} />
              </button>
            </div>
            <div
              className="ci-kpi-val ci-mono"
              style={{ color: data.heuristic_score >= 60 ? '#B42318' : '#0F172A' }}
            >
              {data.heuristic_score}
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}> / 100</span>
            </div>
            <div className="ci-kpi-foot">Rule-based (Not ML)</div>
          </div>
        </section>

        {/* Transparent Heuristic Risk Score Formula Disclosure */}
        {showFormula && (
          <div
            className="ci-card"
            style={{
              padding: '14px 18px',
              background: '#F8FAFC',
              borderColor: '#D9E2EC',
              fontSize: '12.5px',
              color: '#334155',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '8px',
              }}
            >
              <strong style={{ color: '#142B45' }}>
                Transparent Deterministic Heuristic Risk Score Formula (Not an ML Probability)
              </strong>
              <button
                type="button"
                className="ci-btn ci-btn-secondary ci-btn-sm"
                onClick={() => setShowFormula(false)}
              >
                Hide
              </button>
            </div>
            <p style={{ margin: '0 0 8px', lineHeight: 1.5 }}>{hb.formula_summary}</p>
            <div className="ci-mono" style={{ fontSize: '12px', display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              <span>
                Peak Severity: <strong>{hb.severity_component}/60</strong> (max txn weight{' '}
                {hb.max_txn_score})
              </span>
              <span>
                Flagged Frequency: <strong>{hb.frequency_component}/25</strong> ({hb.flagged_count}/
                {hb.total_txns} = {hb.flagged_ratio}%)
              </span>
              <span>
                Rule Breadth: <strong>{hb.breadth_component}/15</strong> ({hb.unique_rule_count}/6
                rules)
              </span>
              <span>
                Total: <strong style={{ color: '#142B45' }}>{hb.score}/100</strong>
              </span>
            </div>
          </div>
        )}

        {/* Sticky Investigation Actions Ribbon & Section Tabs */}
        <div className="ci-sticky-ribbon">
          <div className="ci-ribbon-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>
                Simulated Controls:
              </span>
              <span className="ci-badge-demo">LOCAL SIMULATION — BROWSER STORAGE ONLY</span>
            </div>

            <div className="ci-ribbon-actions">
              <button
                type="button"
                className={`ci-btn ci-btn-sm ${ccBlocked ? 'ci-btn-dark' : 'ci-btn-danger'}`}
                onClick={() => requestCardToggle('CREDIT')}
              >
                {ccBlocked ? <Unlock size={13} /> : <Lock size={13} />}
                {ccBlocked ? 'Unblock Credit Card (Sim)' : 'Block Credit Card (Sim)'}
              </button>

              <button
                type="button"
                className={`ci-btn ci-btn-sm ${dcBlocked ? 'ci-btn-dark' : 'ci-btn-outline-red'}`}
                onClick={() => requestCardToggle('DEBIT')}
              >
                {dcBlocked ? <Unlock size={13} /> : <Lock size={13} />}
                {dcBlocked ? 'Unblock Debit Card (Sim)' : 'Block Debit Card (Sim)'}
              </button>

              <button
                type="button"
                className={`ci-btn ci-btn-sm ${accFrozen ? 'ci-btn-dark' : 'ci-btn-purple'}`}
                onClick={requestAccountFreezeToggle}
              >
                <Zap size={13} />
                {accFrozen ? 'Unfreeze Account (Sim)' : 'Freeze Account (Sim)'}
              </button>

              <button
                type="button"
                className={`ci-btn ci-btn-sm ${isReviewed ? 'ci-btn-secondary' : 'ci-btn-green'}`}
                onClick={requestReviewToggle}
              >
                {isReviewed ? <RotateCcw size={13} /> : <CheckCircle2 size={13} />}
                {isReviewed ? 'Reopen Review' : 'Mark Reviewed'}
              </button>
            </div>
          </div>

          <div className="ci-nav-tabs ct-tabs-scrollable" role="tablist" aria-label="Investigation sections">
            {(isMobile
              ? [
                  { id: 'overview', label: 'Overview', icon: Layers, count: null },
                  {
                    id: 'transactions',
                    label: 'Transactions',
                    icon: List,
                    count: data.all_customer_txns.length,
                  },
                  {
                    id: 'evidence',
                    label: 'Evidence',
                    icon: ShieldAlert,
                    count: data.evidence_items.length,
                  },
                  {
                    id: 'timeline',
                    label: 'Timeline',
                    icon: Clock,
                    count: data.all_customer_txns.length + notes.length + actionHistory.filter((a) => a.type !== 'INVESTIGATION_NOTE').length,
                  },
                  { id: 'analytics', label: 'Analytics', icon: BarChart3, count: null },
                  { id: 'summary', label: 'Notes', icon: FileText, count: notes.length },
                ]
              : [
                  { id: 'all', label: 'Full Workspace', icon: Layers, count: null },
                  {
                    id: 'evidence',
                    label: 'Risk Evidence',
                    icon: ShieldAlert,
                    count: data.evidence_items.length,
                  },
                  {
                    id: 'transactions',
                    label: 'Transactions',
                    icon: List,
                    count: data.all_customer_txns.length,
                  },
                  {
                    id: 'timeline',
                    label: 'Timeline',
                    icon: Clock,
                    count: data.all_customer_txns.length + notes.length + actionHistory.filter((a) => a.type !== 'INVESTIGATION_NOTE').length,
                  },
                  { id: 'analytics', label: 'Analytics', icon: BarChart3, count: null },
                  { id: 'summary', label: 'Summary & Notes', icon: FileText, count: notes.length },
                ]
            ).map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`ci-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <Icon size={14} />
                  {tab.label}
                  {tab.count !== null && <span className="ci-tab-count">{tab.count}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Overview Tab: Compact summary + top triggered evidence + quick jump */}
        {isMobile && activeTab === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <RiskEvidencePanel
              evidenceItems={data.evidence_items.slice(0, 4)}
              ruleCounts={data.rule_counts}
              onInspectTransaction={(txn) => setSelectedTxn(txn)}
            />
            {data.evidence_items.length > 4 && (
              <button
                type="button"
                className="ci-btn ci-btn-secondary"
                style={{ width: '100%' }}
                onClick={() => setActiveTab('evidence')}
              >
                View All {data.evidence_items.length} Evidence Items
              </button>
            )}
          </div>
        )}

        {/* Workspace Sections */}
        {(activeTab === 'all' || activeTab === 'evidence') && (
          <RiskEvidencePanel
            evidenceItems={data.evidence_items}
            ruleCounts={data.rule_counts}
            onInspectTransaction={(txn) => setSelectedTxn(txn)}
          />
        )}

        {(activeTab === 'all' || activeTab === 'transactions') && (
          <CustomerTransactionsTable
            transactions={data.all_customer_txns}
            onInspectTransaction={(txn) => setSelectedTxn(txn)}
          />
        )}

        {(activeTab === 'all' || activeTab === 'timeline') && (
          <InvestigationTimeline
            transactions={data.all_customer_txns}
            actionHistory={actionHistory}
            notes={notes}
            onInspectTransaction={(txn) => setSelectedTxn(txn)}
          />
        )}

        {(activeTab === 'all' || activeTab === 'analytics') && (
          <CustomerAnalytics
            transactions={data.all_customer_txns}
            ruleCounts={data.rule_counts}
            merchantDistribution={data.merchant_distribution}
          />
        )}

        {(activeTab === 'all' || activeTab === 'summary') && (
          <InvestigationSummaryCard
            summary={liveSummary}
            notes={notes}
            noteInput={noteInput}
            onNoteInputChange={setNoteInput}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
          />
        )}
      </div>

      {/* Transaction Details Slide-Over Drawer */}
      <TransactionDetailsDrawer
        transaction={selectedTxn}
        customer={c}
        onClose={() => setSelectedTxn(null)}
      />

      {/* Simulated Action Confirmation Modal */}
      <ActionConfirmModal
        pendingAction={pendingAction}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
