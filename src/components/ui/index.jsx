import ClearTraceLogo from '../branding/ClearTraceLogo';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="ct-page-header">
      <div>
        <h1 className="ct-page-title">{title}</h1>
        {subtitle && <p className="ct-page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="ct-page-actions">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, meta, icon: Icon, tone = 'info', alertValue = false }) {
  return (
    <div className="ct-stat-card">
      {Icon && (
        <div className={`ct-stat-icon tone-${tone}`} aria-hidden="true">
          <Icon size={20} strokeWidth={1.9} />
        </div>
      )}
      <div className="ct-stat-content">
        <div className="ct-stat-label">{label}</div>
        <div className={`ct-stat-value ${alertValue ? 'is-alert' : ''}`}>{value}</div>
        {meta && <div className="ct-stat-meta">{meta}</div>}
      </div>
    </div>
  );
}

export function SectionCard({ title, subtitle, headerRight, children, noPadding = false, style }) {
  return (
    <section className="ct-card" style={style}>
      {(title || headerRight) && (
        <div className="ct-card-header">
          <div>
            {title && <h2 className="ct-card-title">{title}</h2>}
            {subtitle && <p className="ct-card-subtitle">{subtitle}</p>}
          </div>
          {headerRight && <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>{headerRight}</div>}
        </div>
      )}
      <div className={noPadding ? undefined : 'ct-card-body'}>{children}</div>
    </section>
  );
}

export function StatusBadge({ variant = 'neutral', children, style }) {
  const map = {
    critical: 'ct-badge-critical',
    'critical-soft': 'ct-badge-critical-soft',
    high: 'ct-badge-high',
    medium: 'ct-badge-medium',
    success: 'ct-badge-success',
    low: 'ct-badge-success',
    normal: 'ct-badge-success',
    info: 'ct-badge-info',
    neutral: 'ct-badge-neutral',
  };
  const cls = map[String(variant).toLowerCase()] || 'ct-badge-neutral';
  return (
    <span className={`ct-badge ${cls}`} style={style}>
      {children}
    </span>
  );
}

export function RiskBadge({ level, score, soft = false }) {
  const norm = String(level || 'LOW').toUpperCase();
  const variant =
    norm === 'CRITICAL'
      ? soft
        ? 'critical-soft'
        : 'critical'
      : norm === 'HIGH'
        ? 'high'
        : norm === 'MEDIUM'
          ? 'medium'
          : 'success';
  const label =
    norm === 'CRITICAL'
      ? 'Critical'
      : norm === 'HIGH'
        ? 'High'
        : norm === 'MEDIUM'
          ? 'Medium'
          : norm === 'NORMAL'
            ? 'Normal'
            : 'Low';

  return (
    <StatusBadge variant={variant}>
      {score !== undefined && score !== null ? `${label} (${score})` : label}
    </StatusBadge>
  );
}

export function TxnStatusBadge({ status }) {
  const norm = String(status || '').toUpperCase();
  const variant =
    norm === 'SUCCESS'
      ? 'success'
      : norm === 'FAILED' || norm === 'DECLINED'
        ? 'critical-soft'
        : norm === 'PENDING'
          ? 'neutral'
          : 'info';
  return <StatusBadge variant={variant}>{norm || 'UNKNOWN'}</StatusBadge>;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="ct-empty-state">
      {Icon && (
        <div className="ct-empty-icon" aria-hidden="true">
          <Icon size={20} />
        </div>
      )}
      <div style={{ fontSize: '14.5px', fontWeight: 600, color: 'var(--color-navy-primary)' }}>{title}</div>
      {description && (
        <div style={{ fontSize: '13px', maxWidth: '380px', color: 'var(--color-text-secondary)' }}>
          {description}
        </div>
      )}
      {action && <div style={{ marginTop: '8px' }}>{action}</div>}
    </div>
  );
}

export function LoadingState({ message = 'Loading local dataset...' }) {
  return (
    <main className="ct-page-scroll">
      <div className="ct-page-container">
        <div className="ct-card">
          <div className="ct-loading-state">
            <ClearTraceLogo variant="symbol" height={38} decorative />
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--color-navy-primary)' }}>
              {message}
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
              Evaluating deterministic rule-based analytics on local synthetic records.
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
