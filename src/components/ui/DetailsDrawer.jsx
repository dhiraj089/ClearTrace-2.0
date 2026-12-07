import { useEffect } from 'react';
import { X } from 'lucide-react';
import useViewport from '../../hooks/useViewport';
import BottomSheet from './BottomSheet';

export default function DetailsDrawer({ open, onClose, title, subtitle, children, footer }) {
  const { isMobile } = useViewport();

  useEffect(() => {
    if (!open || isMobile) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, isMobile]);

  if (!open) return null;

  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onClose={onClose}
        title={title}
        subtitle={subtitle}
        footer={footer}
        fullHeight
      >
        {children}
      </BottomSheet>
    );
  }

  return (
    <div
      className="ct-drawer-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Details drawer'}
    >
      <aside className="ct-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="ct-drawer-header">
          <div style={{ minWidth: 0 }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-navy-primary)', lineHeight: 1.3 }}>
              {title}
            </h2>
            {subtitle && (
              <div className="ct-mono" style={{ fontSize: '12px', color: 'var(--color-text-secondary)', marginTop: '2px' }}>
                {subtitle}
              </div>
            )}
          </div>
          <button
            type="button"
            className="ct-btn ct-btn-ghost ct-btn-sm"
            onClick={onClose}
            aria-label="Close details drawer"
            style={{ width: '30px', padding: 0 }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="ct-drawer-body">{children}</div>

        {footer && <div className="ct-drawer-footer">{footer}</div>}
      </aside>
    </div>
  );
}
