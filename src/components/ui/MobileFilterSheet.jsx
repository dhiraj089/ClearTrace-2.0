import { RotateCcw } from 'lucide-react';
import BottomSheet from './BottomSheet';

export default function MobileFilterSheet({
  open,
  onClose,
  title = 'Filter & Sort',
  subtitle,
  onReset,
  hasActiveFilters = false,
  applyLabel = 'Apply Filters',
  children,
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      footer={
        <div className="ct-sheet-footer-row">
          {onReset && (
            <button
              type="button"
              className="ct-btn ct-btn-secondary ct-touch-btn"
              onClick={onReset}
              disabled={!hasActiveFilters}
              style={{ flex: 1 }}
            >
              <RotateCcw size={15} /> Reset
            </button>
          )}
          <button
            type="button"
            className="ct-btn ct-btn-primary ct-touch-btn"
            onClick={onClose}
            style={{ flex: 1.4 }}
          >
            {applyLabel}
          </button>
        </div>
      }
    >
      <div className="ct-filter-sheet-fields">{children}</div>
    </BottomSheet>
  );
}
