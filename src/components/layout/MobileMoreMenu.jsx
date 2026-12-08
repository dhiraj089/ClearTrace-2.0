import { useNavigate, useLocation } from 'react-router-dom';
import {
  Landmark,
  MessageSquare,
  ChevronRight,
  Database,
} from 'lucide-react';
import BottomSheet from '../ui/BottomSheet';
import ClearTraceLogo from '../branding/ClearTraceLogo';
import DeveloperCredit from '../branding/DeveloperCredit';

const MORE_ITEMS = [
  {
    to: '/cheques',
    label: 'Cheque Intelligence',
    description: 'Browser-side Tesseract OCR extraction & synthetic dataset verification',
    icon: Landmark,
  },
  {
    to: '/chatbot',
    label: 'Investigation Assistant',
    description: 'Local rule-based query assistant for transactions and risk anomalies',
    icon: MessageSquare,
  },
];

export default function MobileMoreMenu({ open, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleGo = (to) => {
    onClose();
    navigate(to);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="More Tools"
      subtitle="ClearTrace Fraud Investigation Platform"
      ariaLabel="Additional investigation tools"
    >
      <div className="ct-more-menu-list">
        {MORE_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.to;
          return (
            <button
              key={item.to}
              type="button"
              className={`ct-more-menu-item ${isActive ? 'active' : ''}`}
              onClick={() => handleGo(item.to)}
            >
              <div className="ct-more-menu-icon">
                <Icon size={20} strokeWidth={1.9} />
              </div>
              <div className="ct-more-menu-text">
                <div className="ct-more-menu-title">{item.label}</div>
                <div className="ct-more-menu-desc">{item.description}</div>
              </div>
              <ChevronRight size={18} className="ct-more-menu-chevron" />
            </button>
          );
        })}
      </div>

      {/* Officer & Local Demo Context */}
      <div className="ct-more-menu-meta">
        <div className="ct-more-officer-row">
          <div className="ct-officer-avatar" aria-hidden="true">
            D
          </div>
          <div>
            <div style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--color-navy-primary)' }}>
              Officer D. JADHAV
            </div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
              Fraud Investigation Unit
            </div>
          </div>
        </div>

        <div className="ct-more-demo-box">
          <Database size={15} style={{ color: 'var(--color-info-text)', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-navy-primary)' }}>
              Local Demo (Synthetic Data) · v2.0.0
            </div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
              All analytics, OCR, and simulated actions run locally in your browser with no external backend.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', fontSize: '11.5px', color: 'var(--color-text-muted)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <ClearTraceLogo variant="symbol" height={16} decorative />
            <span>Deterministic rule-based investigation workspace</span>
          </span>
          <DeveloperCredit className="ct-more-dev-credit" />
        </div>
      </div>
    </BottomSheet>
  );
}
