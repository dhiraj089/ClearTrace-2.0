import { X } from 'lucide-react';

export default function Toast({ message, type = 'success', onClose }) {
  if (!message) return null;
  const cls =
    type === 'error'
      ? 'ct-toast-error'
      : type === 'info'
        ? 'ct-toast-info'
        : 'ct-toast-success';

  return (
    <div className={`ct-toast ${cls}`} role="status">
      <span>{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          style={{
            background: 'none',
            border: 'none',
            color: 'inherit',
            cursor: 'pointer',
            display: 'inline-flex',
            padding: '2px',
          }}
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}
