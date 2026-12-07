import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import AppLayout from './components/layout/AppLayout';
import Dashboard from './pages/Dashboard';
import { LoadingState } from './components/ui';
import ClearTraceIntro from './components/intro/ClearTraceIntro';

// Lazy-load secondary & heavy workspaces for fast mobile startup
const History = lazy(() => import('./pages/History'));
const Investigate = lazy(() => import('./pages/Investigate'));
const Chatbot = lazy(() => import('./pages/Chatbot'));
const Cheques = lazy(() => import('./pages/Cheques'));
const UpiGraph = lazy(() => import('./pages/UpiGraph'));

function NotFoundPage() {
  return (
    <main className="ct-page-scroll" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div
        className="ct-card"
        style={{
          padding: '36px 28px',
          maxWidth: '440px',
          width: '100%',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            width: '48px',
            height: '48px',
            borderRadius: '8px',
            background: 'var(--color-critical-bg)',
            color: 'var(--color-fraud-red)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 14px',
          }}
        >
          <ShieldAlert size={24} />
        </div>
        <div
          className="ct-mono"
          style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '4px' }}
        >
          ERROR 404
        </div>
        <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--color-navy-primary)', marginBottom: '8px' }}>
          Page Not Found
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '13.5px', marginBottom: '20px' }}>
          The requested ClearTrace route does not exist in this workspace.
        </p>
        <Link to="/" className="ct-btn ct-btn-primary">
          <ArrowLeft size={15} /> Return to Dashboard
        </Link>
      </div>
    </main>
  );
}

const INTRO_SEEN_KEY = 'cleartrace_intro_seen';

function shouldShowIntro() {
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) !== 'true';
  } catch {
    return true;
  }
}

function App() {
  const [showIntro, setShowIntro] = useState(shouldShowIntro);

  const handleIntroComplete = () => {
    try {
      window.sessionStorage.setItem(INTRO_SEEN_KEY, 'true');
    } catch {
      // Ignore storage errors in restricted browser contexts
    }
    setShowIntro(false);
  };

  return (
    <>
      {showIntro && <ClearTraceIntro onComplete={handleIntroComplete} />}
      <BrowserRouter>
        <AppLayout>
          <Suspense fallback={<LoadingState message="Loading workspace..." />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/chatbot" element={<Chatbot />} />
              <Route path="/history" element={<History />} />
              <Route path="/cheques" element={<Cheques />} />
              <Route path="/upi-graph" element={<UpiGraph />} />
              <Route path="/transaction-network" element={<UpiGraph />} />
              <Route path="/customer_summary" element={<Investigate />} />
              <Route path="/investigate" element={<Investigate />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </AppLayout>
      </BrowserRouter>
    </>
  );
}

export default App;
