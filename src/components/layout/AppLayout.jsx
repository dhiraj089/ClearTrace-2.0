import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileHeader from './MobileHeader';
import MobileBottomNav from './MobileBottomNav';
import MobileMoreMenu from './MobileMoreMenu';
import MobileSearchSheet from './MobileSearchSheet';
import DeveloperCredit from '../branding/DeveloperCredit';
import useViewport from '../../hooks/useViewport';
import { getDashboardOverview } from '../../services/investigationService';

const SIDEBAR_STORAGE_KEY = 'cleartrace_sidebar_collapsed';

export default function AppLayout({ children }) {
  const { isMobile, isTablet } = useViewport();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [navCounts, setNavCounts] = useState({});

  useEffect(() => {
    let active = true;
    getDashboardOverview()
      .then((overview) => {
        if (!active || !overview?.kpis) return;
        setNavCounts({
          flaggedTxns: overview.kpis.flagged_transactions_count || 0,
          criticalCustomers: overview.kpis.critical_count || 0,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Close transient sheets on route change
  useEffect(() => {
    setMoreOpen(false);
    setMobileSearchOpen(false);
    setTabletDrawerOpen(false);
  }, [location.pathname, location.search]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  if (isMobile) {
    return (
      <div className="ct-app-shell is-mobile-shell">
        <MobileHeader
          onOpenSearch={() => setMobileSearchOpen(true)}
          onOpenMore={() => setMoreOpen(true)}
        />
        <div className="ct-mobile-main">
          {children}
          <footer className="ct-app-footer is-mobile" aria-label="Developer attribution">
            <DeveloperCredit />
          </footer>
        </div>
        <MobileBottomNav
          onOpenMore={() => setMoreOpen(true)}
          moreOpen={moreOpen}
          navCounts={navCounts}
        />
        <MobileMoreMenu open={moreOpen} onClose={() => setMoreOpen(false)} />
        <MobileSearchSheet open={mobileSearchOpen} onClose={() => setMobileSearchOpen(false)} />
      </div>
    );
  }

  return (
    <div className="ct-app-shell">
      <Sidebar
        collapsed={isTablet ? false : collapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={tabletDrawerOpen}
        onCloseMobile={() => setTabletDrawerOpen(false)}
        navCounts={navCounts}
      />
      <div className="ct-main-area">
        <Header onOpenMobileNav={() => setTabletDrawerOpen(true)} />
        {children}
        <footer className="ct-app-footer" aria-label="Developer attribution">
          <DeveloperCredit />
        </footer>
      </div>
    </div>
  );
}
