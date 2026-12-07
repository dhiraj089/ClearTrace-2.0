import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Clock,
  UserSearch,
  Network,
  MoreHorizontal,
} from 'lucide-react';

const MORE_ROUTES = ['/cheques', '/chatbot'];

export default function MobileBottomNav({ onOpenMore, moreOpen = false, navCounts = {} }) {
  const location = useLocation();
  const path = location.pathname;

  const isMoreRoute = MORE_ROUTES.includes(path);

  const items = [
    {
      to: '/',
      label: 'Home',
      icon: LayoutDashboard,
      active: !moreOpen && path === '/',
    },
    {
      to: '/history',
      label: 'History',
      icon: Clock,
      active: !moreOpen && path === '/history',
    },
    {
      to: '/customer_summary',
      label: 'Investigate',
      icon: UserSearch,
      active: !moreOpen && (path === '/customer_summary' || path === '/investigate'),
      badge: navCounts.criticalCustomers > 0 ? navCounts.criticalCustomers : null,
    },
    {
      to: '/upi-graph',
      label: 'Network',
      icon: Network,
      active: !moreOpen && (path === '/upi-graph' || path === '/transaction-network'),
    },
  ];

  return (
    <nav className="ct-mobile-bottom-nav" aria-label="Mobile primary navigation">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`ct-bottom-nav-item ${item.active ? 'active' : ''}`}
            aria-current={item.active ? 'page' : undefined}
          >
            <span className="ct-bottom-nav-icon-wrap">
              <Icon size={20} strokeWidth={item.active ? 2.2 : 1.85} />
              {item.badge && (
                <span className="ct-bottom-nav-badge" aria-label={`${item.badge} critical accounts`}>
                  {item.badge}
                </span>
              )}
            </span>
            <span className="ct-bottom-nav-label">{item.label}</span>
          </Link>
        );
      })}

      <button
        type="button"
        className={`ct-bottom-nav-item ${moreOpen || isMoreRoute ? 'active' : ''}`}
        onClick={onOpenMore}
        aria-expanded={moreOpen}
        aria-label="More navigation sections"
      >
        <span className="ct-bottom-nav-icon-wrap">
          <MoreHorizontal size={20} strokeWidth={moreOpen || isMoreRoute ? 2.2 : 1.85} />
        </span>
        <span className="ct-bottom-nav-label">More</span>
      </button>
    </nav>
  );
}
