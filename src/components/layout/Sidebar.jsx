import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Clock,
  UserSearch,
  Network,
  Landmark,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Database,
} from 'lucide-react';
import ClearTraceLogo from '../branding/ClearTraceLogo';

const NAV_GROUPS = [
  {
    label: 'MONITOR',
    items: [
      {
        to: '/',
        label: 'Dashboard',
        icon: LayoutDashboard,
        match: (path) => path === '/',
      },
      {
        to: '/history',
        label: 'Transaction History',
        icon: Clock,
        match: (path) => path === '/history',
        countKey: 'flaggedTxns',
      },
    ],
  },
  {
    label: 'INVESTIGATE',
    items: [
      {
        to: '/customer_summary',
        label: 'Customer Investigation',
        icon: UserSearch,
        match: (path) => path === '/customer_summary' || path === '/investigate',
        countKey: 'criticalCustomers',
      },
    ],
  },
  {
    label: 'ANALYZE',
    items: [
      {
        to: '/upi-graph',
        label: 'Transaction Network',
        icon: Network,
        match: (path) => path === '/upi-graph' || path === '/transaction-network',
      },
      {
        to: '/cheques',
        label: 'Cheque Intelligence',
        icon: Landmark,
        match: (path) => path === '/cheques',
      },
    ],
  },
  {
    label: 'ASSIST',
    items: [
      {
        to: '/chatbot',
        label: 'Investigation Assistant',
        icon: MessageSquare,
        match: (path) => path === '/chatbot',
      },
    ],
  },
];

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  navCounts = {},
}) {
  const location = useLocation();
  const path = location.pathname;

  return (
    <>
      <div
        className={`ct-sidebar-backdrop ${mobileOpen ? 'is-open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        className={`ct-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}
        aria-label="Primary navigation"
      >
        {/* Brand Header */}
        <div className="ct-sidebar-brand">
          <Link
            to="/"
            className="ct-brand-link"
            title="ClearTrace — Fraud Investigation Platform"
            onClick={onCloseMobile}
          >
            {collapsed ? (
              <ClearTraceLogo variant="symbol" height={34} alt="ClearTrace" />
            ) : (
              <div className="ct-brand-lockup">
                <ClearTraceLogo variant="full" height={28} alt="ClearTrace" />
                <span className="ct-brand-sub">Fraud Investigation Platform</span>
              </div>
            )}
          </Link>

          {!collapsed && (
            <button
              type="button"
              className="ct-sidebar-collapse-btn"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose size={15} />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="ct-sidebar-nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="ct-nav-group">
              <div className="ct-nav-group-label">{group.label}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.match(path);
                const countVal = item.countKey ? navCounts[item.countKey] : null;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`ct-nav-item ${isActive ? 'active' : ''}`}
                    title={collapsed ? item.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={onCloseMobile}
                  >
                    <Icon size={18} strokeWidth={1.9} style={{ flexShrink: 0 }} />
                    {!collapsed && <span className="ct-nav-label">{item.label}</span>}
                    {!collapsed && countVal > 0 && (
                      <span
                        className={`ct-nav-count ${item.countKey === 'criticalCustomers' ? 'is-alert' : ''}`}
                        title={
                          item.countKey === 'criticalCustomers'
                            ? `${countVal} critical-risk customers`
                            : `${countVal} flagged transactions`
                        }
                      >
                        {countVal}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer Metadata + Expand Control */}
        <div className="ct-sidebar-footer">
          {collapsed && (
            <button
              type="button"
              className="ct-sidebar-collapse-btn"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen size={15} />
            </button>
          )}

          <div
            className="ct-sidebar-meta"
            title={collapsed ? 'Local Demo (Synthetic Data) · v2.0.0' : undefined}
          >
            <Database size={16} style={{ color: 'var(--color-text-muted)', flexShrink: 0 }} />
            {!collapsed && (
              <div>
                <div className="ct-sidebar-meta-title">Local Demo (Synthetic Data)</div>
                <div className="ct-sidebar-meta-sub">v2.0.0</div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
