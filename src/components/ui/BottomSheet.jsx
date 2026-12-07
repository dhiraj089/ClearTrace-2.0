import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  fullHeight = false,
  ariaLabel,
}) {
  const sheetRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    // Focus the sheet container for keyboard/screen reader accessibility
    sheetRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ct-sheet-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || title || 'Details sheet'}
    >
      <div
        ref={sheetRef}
        tabIndex={-1}
        className={`ct-sheet ${fullHeight ? 'is-full-height' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ct-sheet-handle-wrap" aria-hidden="true">
          <div className="ct-sheet-handle" />
        </div>

        {(title || subtitle) && (
          <div className="ct-sheet-header">
            <div style={{ minWidth: 0, flex: 1 }}>
              {title && <h2 className="ct-sheet-title">{title}</h2>}
              {subtitle && <div className="ct-sheet-subtitle ct-mono">{subtitle}</div>}
            </div>
            <button
              type="button"
              className="ct-sheet-close-btn"
              onClick={onClose}
              aria-label="Close panel"
            >
              <X size={20} />
            </button>
          </div>
        )}

        <div className="ct-sheet-body">{children}</div>

        {footer && <div className="ct-sheet-footer">{footer}</div>}
      </div>
    </div>
  );
}
