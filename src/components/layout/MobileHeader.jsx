import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, Search } from 'lucide-react';

const MOBILE_PAGE_TITLES = {
  '/': 'Dashboard',
  '/history': 'History',
  '/customer_summary': 'Investigate',
  '/investigate': 'Investigate',
  '/upi-graph': 'Network',
  '/transaction-network': 'Network',
  '/cheques': 'Cheque OCR',
  '/chatbot': 'Assistant',
};

export default function MobileHeader({ onOpenSearch, onOpenMore }) {
  const location = useLocation();
  const pageTitle = MOBILE_PAGE_TITLES[location.pathname] || 'ClearTrace';
  const showPageSubtitle = location.pathname !== '/';

  return (
    <header className="ct-mobile-header">
      <Link to="/" className="ct-mobile-brand" aria-label="ClearTrace Home">
        <div className="ct-mobile-brand-logo" aria-hidden="true">
          <ShieldCheck size={18} strokeWidth={2.2} />
        </div>
        <div className="ct-mobile-brand-text">
          <span className="ct-mobile-wordmark">CLEARTRACE</span>
          {showPageSubtitle && <span className="ct-mobile-page-label">{pageTitle}</span>}
        </div>
      </Link>

      <div className="ct-mobile-header-actions">
        <button
          type="button"
          className="ct-mobile-icon-btn"
          onClick={onOpenSearch}
          aria-label="Global search"
          title="Search customers, transactions, UPI IDs, merchants"
        >
          <Search size={19} />
        </button>

        <button
          type="button"
          className="ct-mobile-avatar-btn"
          onClick={onOpenMore}
          aria-label="Officer D. Jadhav — Open menu"
          title="Officer D. Jadhav"
        >
          D
        </button>
      </div>
    </header>
  );
}
